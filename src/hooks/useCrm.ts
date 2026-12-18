import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import type { CrmActivity, CrmCard, CrmDeal, CrmEvent, CrmField, CrmLabel, CrmNote, CrmPerson, CrmPipeline, CrmStage, CrmUser } from "@/lib/crm";
import { equipeVendas, webhooksEmUso } from "@/lib/crm";
import type { FiltroRegras, FiltroSalvo } from "@/lib/crmFiltros";

// As tabelas crm_* ainda não estão nos tipos gerados; o acesso segue protegido por RLS (permissão "vendas").
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const crm = supabase as any;

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

async function all<T>(build: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await build(from, from + 999);
    if (error) throw error;
    out.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return out;
}

export function useCrmMeta() {
  return useQuery({
    queryKey: ["crm", "meta"],
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const [p, s, f, l, r, prof, eq] = await Promise.all([
        crm.from("crm_pipelines").select("*").eq("active", true).order("position"),
        crm.from("crm_stages").select("*").eq("active", true).order("position"),
        crm.from("crm_fields").select("*").eq("active", true).order("position"),
        crm.from("crm_labels").select("*").order("position"),
        crm.from("crm_lost_reasons").select("*").eq("active", true).order("position"),
        crm.rpc("crm_users").then((r: { data: unknown; error: unknown }) => (r.error ? crm.from("profiles").select("id, full_name").order("full_name") : r)),
        crm.from("crm_settings").select("value").eq("key", "equipe_vendas").maybeSingle(),
      ]);
      for (const x of [p, s, f, l, r]) if (x.error) throw x.error;
      const users = (prof.data ?? []) as CrmUser[];
      return {
        pipelines: p.data as CrmPipeline[],
        stages: s.data as CrmStage[],
        fields: f.data as CrmField[],
        labels: l.data as CrmLabel[],
        lostReasons: (r.data as { name: string }[]).map((x) => x.name),
        users,
        team: equipeVendas(users, eq.data?.value),
      };
    },
  });
}

export function useCrmCards(pipelineId: number | null, status: "open" | "won" | "lost" | "all") {
  return useQuery({
    queryKey: ["crm", "cards", pipelineId, status],
    enabled: !!pipelineId,
    staleTime: 30 * 1000,
    queryFn: () => all<CrmCard>((a, b) => {
      let q = crm.from("crm_deal_cards").select("*").eq("pipeline_id", pipelineId).order("stage_changed_at", { ascending: false }).range(a, b);
      if (status !== "all") q = q.eq("status", status);
      return q;
    }),
  });
}

export function useCrmDeal(id: number) {
  return useQuery({
    queryKey: ["crm", "deal", id],
    queryFn: async () => {
      const { data, error } = await crm.from("crm_deals").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      let person: CrmPerson | null = null;
      if (data?.person_id) {
        const r = await crm.from("crm_people").select("*").eq("id", data.person_id).maybeSingle();
        person = r.data;
      }
      return { deal: data as CrmDeal | null, person };
    },
  });
}

export function useCrmTimeline(dealId: number) {
  return useQuery({
    queryKey: ["crm", "timeline", dealId],
    queryFn: async () => {
      const [a, n, e] = await Promise.all([
        crm.from("crm_activities").select("*").eq("deal_id", dealId).is("deleted_at", null).order("due_date", { ascending: true, nullsFirst: false }),
        crm.from("crm_notes").select("*").eq("deal_id", dealId).is("deleted_at", null).order("created_at", { ascending: false }),
        crm.from("crm_deal_events").select("*").eq("deal_id", dealId).order("created_at", { ascending: false }).limit(300),
      ]);
      for (const x of [a, n, e]) if (x.error) throw x.error;
      return { activities: a.data as CrmActivity[], notes: n.data as CrmNote[], events: e.data as CrmEvent[] };
    },
  });
}

export type ActivityRow = CrmActivity & { deal?: { id: number; title: string; stage_id: number; status: string } | null; person?: { id: number; name: string; phone: string | null } | null };

export function useCrmActivities(opts: { done: boolean; owner?: string | null; from?: string; to?: string }) {
  return useQuery({
    queryKey: ["crm", "activities", opts],
    staleTime: 15 * 1000,
    queryFn: () => all<ActivityRow>((a, b) => {
      let q = crm.from("crm_activities")
        .select("*, deal:crm_deals(id, title, stage_id, status), person:crm_people(id, name, phone)")
        .is("deleted_at", null).eq("done", opts.done)
        .order("due_date", { ascending: !opts.done, nullsFirst: false }).order("due_time", { ascending: true, nullsFirst: true })
        .range(a, b);
      if (opts.owner) q = q.eq("owner_id", opts.owner);
      if (opts.from) q = q.gte(opts.done ? "done_at" : "due_date", opts.from);
      if (opts.to) q = q.lte("due_date", opts.to);
      return q;
    }),
  });
}

export function useCrmPeople(busca: string) {
  return useQuery({
    queryKey: ["crm", "people", busca],
    queryFn: async () => {
      let q = crm.from("crm_people").select("*").is("deleted_at", null).order("created_at", { ascending: false }).limit(200);
      const t = busca.trim();
      if (t) {
        const d = t.replace(/\D/g, "");
        q = d.length >= 4 ? q.or(`name.ilike.%${t}%,phone.ilike.%${d}%,email.ilike.%${t}%`) : q.or(`name.ilike.%${t}%,email.ilike.%${t}%`);
      }
      const { data, error } = await q;
      if (error) throw error;
      return data as CrmPerson[];
    },
  });
}

/** Invalida tudo o que depende do negócio. */
export function useCrmInvalidate() {
  const qc = useQueryClient();
  return (dealId?: number | null) => {
    qc.invalidateQueries({ queryKey: ["crm", "cards"] });
    qc.invalidateQueries({ queryKey: ["crm", "activities"] });
    if (dealId) {
      qc.invalidateQueries({ queryKey: ["crm", "deal", dealId] });
      qc.invalidateQueries({ queryKey: ["crm", "timeline", dealId] });
    }
  };
}

export function useUpdateDeal() {
  const inv = useCrmInvalidate();
  return useMutation({
    mutationFn: async ({ id, patch }: { id: number; patch: Partial<CrmDeal> }) => {
      const { error } = await crm.from("crm_deals").update(patch).eq("id", id);
      if (error) throw error;
      return id;
    },
    // As automações podem mudar etapa, campos e criar tarefas: relê tudo.
    onSuccess: (id) => inv(id),
    onError: fail,
  });
}

/** Atualiza um campo personalizado sem perder os outros (relê o negócio antes, porque automações também gravam). */
export async function setDealField(id: number, key: string, value: unknown) {
  const { data, error } = await crm.from("crm_deals").select("fields").eq("id", id).single();
  if (error) throw error;
  const fields = { ...(data.fields ?? {}) };
  if (value === null || value === undefined || value === "" || (Array.isArray(value) && !value.length)) delete fields[key];
  else fields[key] = value;
  const r = await crm.from("crm_deals").update({ fields }).eq("id", id);
  if (r.error) throw r.error;
}

/**
 * Grava, numa única atualização, os campos pedidos pelo diálogo de obrigatórios junto com a mudança
 * (etapa, ganho ou perdido). Relê os campos antes, porque automações também gravam neles.
 * "value" é a coluna Valor do negócio; só preenche o que ainda está vazio quando soVazios = true.
 */
export async function salvarComObrigatorios(id: number, vals: Record<string, unknown>, patch: Record<string, unknown>, soVazios = false) {
  const { data, error } = await crm.from("crm_deals").select("fields, value").eq("id", id).single();
  if (error) throw error;
  const fields = { ...(data.fields ?? {}) } as Record<string, unknown>;
  const out: Record<string, unknown> = { ...patch };
  for (const [k, v] of Object.entries(vals)) {
    if (v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length)) continue;
    if (k === "value") { if (!soVazios || !Number(data.value)) out.value = Number(v) || 0; continue; }
    if (k === "person") continue;
    const atual = fields[k];
    if (soVazios && !(atual === null || atual === undefined || atual === "" || (Array.isArray(atual) && !atual.length))) continue;
    fields[k] = v;
  }
  out.fields = fields;
  const r = await crm.from("crm_deals").update(out).eq("id", id);
  if (r.error) throw r.error;
}

export function useSaveActivity() {
  const inv = useCrmInvalidate();
  return useMutation({
    mutationFn: async (a: Partial<CrmActivity> & { id?: number }) => {
      const { id, ...rest } = a;
      const user = (await supabase.auth.getUser()).data.user;
      const r = id
        ? await crm.from("crm_activities").update(rest).eq("id", id)
        : await crm.from("crm_activities").insert({ ...rest, owner_id: rest.owner_id ?? user?.id ?? null, created_by: user?.id ?? null });
      if (r.error) throw r.error;
      // Reunião: manda para o Google Agenda na hora (se a sincronização estiver ligada) e atualiza o link do Meet.
      if (a.type === "meeting") {
        void supabase.functions.invoke("crm-worker", { body: {} }).then(() => inv(a.deal_id ?? null)).catch(() => null);
      }
      return a.deal_id ?? null;
    },
    onSuccess: (dealId) => inv(dealId),
    onError: fail,
  });
}

/** Apaga a atividade (vai para a lixeira com deleted_at). Se for reunião no Google Agenda, o evento sai da agenda também. */
export function useDeleteActivity() {
  const inv = useCrmInvalidate();
  return useMutation({
    mutationFn: async (a: Pick<CrmActivity, "id" | "deal_id" | "type" | "google_event_id">) => {
      const { error } = await crm.from("crm_activities").update({ deleted_at: new Date().toISOString() }).eq("id", a.id);
      if (error) throw error;
      if (a.type === "meeting" || a.google_event_id) {
        void supabase.functions.invoke("crm-worker", { body: {} }).catch(() => null);
      }
      return a.deal_id ?? null;
    },
    onSuccess: (dealId) => inv(dealId),
    onError: fail,
  });
}

export function useToggleActivity() {
  const inv = useCrmInvalidate();
  return useMutation({
    mutationFn: async ({ id, done, dealId, outcome }: { id: number; done: boolean; dealId: number | null; outcome?: string | null }) => {
      const patch: Record<string, unknown> = { done };
      if (outcome !== undefined) patch.outcome = outcome;
      const { error } = await crm.from("crm_activities").update(patch).eq("id", id);
      if (error) throw error;
      return dealId;
    },
    onSuccess: (dealId) => inv(dealId),
    onError: fail,
  });
}

export function useAddNote() {
  const inv = useCrmInvalidate();
  return useMutation({
    mutationFn: async (n: { deal_id: number; person_id: number | null; content: string }) => {
      const user = (await supabase.auth.getUser()).data.user;
      const { error } = await crm.from("crm_notes").insert({ ...n, created_by: user?.id ?? null });
      if (error) throw error;
      return n.deal_id;
    },
    onSuccess: (id) => inv(id),
    onError: fail,
  });
}

export function useCrmSettings() {
  return useQuery({
    queryKey: ["crm", "settings"],
    queryFn: async () => {
      const { data, error } = await crm.from("crm_settings").select("*");
      if (error) throw error;
      return Object.fromEntries((data ?? []).map((r: { key: string; value: unknown }) => [r.key, r.value])) as Record<string, unknown>;
    },
  });
}

/** Filtros salvos do funil: os meus e os compartilhados pelo admin. */
export function useCrmFiltros() {
  return useQuery({
    queryKey: ["crm", "filtros"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await crm.from("crm_filtros").select("*").order("position").order("nome");
      // Antes da migração aplicada a tabela não existe: o funil segue sem filtros salvos.
      if (error) return [] as FiltroSalvo[];
      return (data ?? []).map((r: { regras?: Partial<FiltroRegras> } & Omit<FiltroSalvo, "todas" | "qualquer">) => ({
        ...r, todas: r.regras?.todas ?? [], qualquer: r.regras?.qualquer ?? [],
      })) as FiltroSalvo[];
    },
  });
}

export function useSalvarFiltro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (f: Partial<FiltroSalvo> & { nome: string }) => {
      const row = { nome: f.nome, regras: { todas: f.todas ?? [], qualquer: f.qualquer ?? [] }, fixado: !!f.fixado, compartilhado: !!f.compartilhado, updated_at: new Date().toISOString() };
      if (f.id) {
        const { error } = await crm.from("crm_filtros").update(row).eq("id", f.id);
        if (error) throw error;
        return f.id;
      }
      const { data, error } = await crm.from("crm_filtros").insert(row).select("id").single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crm", "filtros"] }),
    onError: fail,
  });
}

export function useExcluirFiltro() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await crm.from("crm_filtros").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["crm", "filtros"] }),
    onError: fail,
  });
}

/** Webhooks que as automações ligadas usam (some quando nenhuma automação chama webhook). */
export function useCrmWebhooksEmUso() {
  return useQuery({
    queryKey: ["crm", "webhooks-em-uso"],
    queryFn: async () => {
      const { data, error } = await crm.from("crm_automations").select("name, enabled, actions");
      if (error) throw error;
      return webhooksEmUso((data ?? []) as { name: string; enabled: boolean; actions: unknown }[]);
    },
  });
}
