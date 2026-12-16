import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { crm } from "@/hooks/useCrm";
import { useAuth } from "@/contexts/AuthContext";
import type { CrmScheduler } from "@/lib/crm";

const fail = (e: unknown) => toast.error(e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e));

/** Lê a mensagem de erro devolvida pela Edge Function (o supabase-js esconde o corpo em FunctionsHttpError). */
export async function invokeFn<T = Record<string, unknown>>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let msg = error.message;
    try {
      const ctx = (error as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) msg = j.error;
    } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  if (data && typeof data === "object" && "error" in data && data.error) throw new Error(String(data.error));
  return data as T;
}

/** Ramal da API4com do usuário logado. */
export function useMyCrmUserSettings() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ["crm", "user-settings", user?.id],
    enabled: !!user?.id,
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await crm.from("crm_user_settings").select("*").eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return (data ?? null) as { user_id: string; api4com_extension: string | null } | null;
    },
  });
}

export function useSaveExtension() {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (ext: string) => {
      const { error } = await crm.from("crm_user_settings").upsert({ user_id: user!.id, api4com_extension: ext.trim() || null, updated_at: new Date().toISOString() });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Ramal salvo"); qc.invalidateQueries({ queryKey: ["crm", "user-settings"] }); },
    onError: fail,
  });
}

/** Agendas Google conectadas (sem tokens). */
export function useGoogleStatus() {
  return useQuery({
    queryKey: ["crm", "google-status"],
    queryFn: async () => {
      const { data, error } = await crm.rpc("crm_google_status");
      if (error) throw error;
      return (data ?? []) as { user_id: string; email: string | null; connected_at: string; last_error: string | null }[];
    },
  });
}

export async function connectGoogle() {
  const r = await invokeFn<{ url: string }>("crm-google", { action: "start", return_to: `${window.location.origin}/vendas/configuracoes` });
  window.location.href = r.url;
}

export function useDisconnectGoogle() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => invokeFn("crm-google", { action: "disconnect" }),
    onSuccess: () => { toast.success("Agenda desconectada"); qc.invalidateQueries({ queryKey: ["crm", "google-status"] }); },
    onError: fail,
  });
}

/** Processa a fila (Google Agenda) na hora, sem esperar o cron de 1 minuto. */
export async function kickCrmWorker() {
  try { await invokeFn("crm-worker", {}); } catch { /* o cron tenta de novo */ }
}

/** Liga para o lead pelo ramal da API4com do usuário. */
export async function callViaApi4com(phone: string, dealId?: number | null) {
  const t = toast.loading("Chamando seu ramal da API4com...");
  try {
    await invokeFn("crm-api4com", { action: "call", phone, deal_id: dealId ?? null });
    toast.success("Ligação iniciada. Ela entra no histórico do negócio quando terminar.", { id: t });
  } catch (e) {
    toast.error((e as Error).message, { id: t });
  }
}

export function useSchedulers() {
  return useQuery({
    queryKey: ["crm", "schedulers"],
    queryFn: async () => {
      const { data, error } = await crm.from("crm_schedulers").select("*").order("created_at");
      if (error) throw error;
      return (data ?? []) as CrmScheduler[];
    },
  });
}

export function useSaveScheduler() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (s: Partial<CrmScheduler>) => {
      const { id, created_at: _c, ...rest } = s;
      const row = { ...rest, updated_at: new Date().toISOString() };
      const r = id ? await crm.from("crm_schedulers").update(row).eq("id", id) : await crm.from("crm_schedulers").insert(row);
      if (r.error) throw r.error;
    },
    onSuccess: () => { toast.success("Agenda salva"); qc.invalidateQueries({ queryKey: ["crm", "schedulers"] }); },
    onError: fail,
  });
}
