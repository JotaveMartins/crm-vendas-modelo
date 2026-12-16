// Agendador público do CRM de vendas (substitui o Agendador do Pipedrive). Não exige login.
// POST {action:"info",  slug}                                   -> título, duração e perguntas
// POST {action:"slots", slug}                                   -> horários livres (agenda Google + reuniões do CRM)
// POST {action:"book",  slug, start, name, email, phone, answers, tracking} -> marca a reunião, cria ou avança o negócio
//   tracking (opcional): origem do lead (UTMs, canal, meio, página). Só preenche campos que o negócio ainda não tem.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { googleToken } from "../_shared/crm-google.ts";
import { buildSlots, isSlotFree, type Busy, type SchedulerConfig } from "../_shared/crm-integracoes.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

// Campos de origem que a página pode mandar junto com o agendamento.
const TRACKING_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "canal", "sub_canal", "meio", "meio_final"];
function trackingFields(raw: unknown): Record<string, string> {
  const t = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const out: Record<string, string> = {};
  for (const k of TRACKING_KEYS) {
    const v = String(t[k] ?? "").trim().slice(0, 200);
    if (v) out[k] = v;
  }
  return out;
}

// Proteção simples contra abuso: poucas reservas por IP a cada 10 minutos nesta instância.
const hits = new Map<string, number[]>();
function tooMany(ip: string) {
  const now = Date.now();
  const list = (hits.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  list.push(now);
  hits.set(ip, list);
  return list.length > 5;
}

async function busyFor(db: SupabaseClient, s: SchedulerConfig & { slug: string; owner_id: string | null }): Promise<Busy[]> {
  const from = new Date();
  const to = new Date(Date.now() + (s.days_ahead + 1) * 86_400_000);
  const { data: crm } = await db.rpc("crm_agendador_busy", { _slug: s.slug, _from: from.toISOString(), _to: to.toISOString() });
  const busy: Busy[] = ((crm ?? []) as { starts_at: string; ends_at: string }[]).map((b) => ({ start: b.starts_at, end: b.ends_at }));
  if (s.owner_id) {
    try {
      const acc = await googleToken(db, s.owner_id);
      if (acc) {
        const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
          method: "POST",
          headers: { Authorization: `Bearer ${acc.token}`, "Content-Type": "application/json" },
          body: JSON.stringify({ timeMin: from.toISOString(), timeMax: to.toISOString(), timeZone: "America/Sao_Paulo", items: [{ id: acc.calendar }] }),
        });
        const fb = await res.json();
        for (const b of fb?.calendars?.[acc.calendar]?.busy ?? []) busy.push({ start: b.start, end: b.end });
      }
    } catch (e) {
      console.error("freeBusy", e instanceof Error ? e.message : e);
    }
  }
  return busy;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }
  const slug = String(body.slug ?? "");
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) return json({ error: "Agenda não encontrada" }, 404);
  const { data: s } = await db.from("crm_schedulers").select("*").eq("slug", slug).eq("active", true).maybeSingle();
  if (!s) return json({ error: "Agenda não encontrada" }, 404);

  if (body.action === "info") {
    // Perguntas ligadas a campos de lista (ex.: faturamento) mostram as mesmas opções do CRM.
    const qs = (s.questions ?? []) as { key: string; label: string; required?: boolean }[];
    const { data: fields } = qs.length
      ? await db.from("crm_fields").select("key, type, options").in("key", qs.map((q) => q.key))
      : { data: [] };
    const questions = qs.map((q) => {
      const f = (fields ?? []).find((x) => x.key === q.key);
      return f && (f.type === "select" || f.type === "multiselect") && f.options?.length ? { ...q, options: f.options } : q;
    });
    return json({ title: s.title, description: s.description, duration_min: s.duration_min, questions });
  }

  if (body.action === "slots") {
    const busy = await busyFor(db, s);
    return json({ days: buildSlots(s, busy, Date.now()), timezone: "America/Sao_Paulo" });
  }

  if (body.action === "book") {
    if (body.website) return json({ ok: true }); // campo invisível preenchido: robô
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "?";
    if (tooMany(ip)) return json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, 429);
    const name = String(body.name ?? "").trim().slice(0, 120);
    const phone = String(body.phone ?? "").trim().slice(0, 40);
    const email = String(body.email ?? "").trim().slice(0, 160);
    const start = String(body.start ?? "");
    if (!name || !phone) return json({ error: "Informe nome e WhatsApp." }, 400);
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "E-mail inválido." }, 400);
    const answers: Record<string, string> = {};
    for (const q of (s.questions ?? []) as { key: string; required?: boolean }[]) {
      const v = String((body.answers as Record<string, unknown> | undefined)?.[q.key] ?? "").trim().slice(0, 500);
      if (q.required && !v) return json({ error: "Responda todas as perguntas obrigatórias." }, 400);
      if (v) answers[q.key] = v;
    }
    const busy = await busyFor(db, s);
    if (!isSlotFree(s, busy, Date.now(), start)) return json({ error: "Esse horário acabou de ser ocupado. Escolha outro." }, 409);
    const { data: r, error } = await db.rpc("crm_agendador_book", {
      _slug: slug, _start: new Date(start).toISOString(), _name: name, _email: email || null, _phone: phone, _answers: answers,
    });
    if (error) {
      const msg = /indispon|Já existe|janela|Informe/.test(error.message) ? error.message : "Não foi possível agendar agora.";
      return json({ error: msg }, 409);
    }
    const dealId = (r as { deal_id?: number } | null)?.deal_id ?? null;
    // Origem do lead: completa só o que o negócio ainda não tem, para não apagar a primeira origem.
    const tracking = trackingFields(body.tracking);
    if (dealId && Object.keys(tracking).length) {
      try {
        const { data: d } = await db.from("crm_deals").select("fields").eq("id", dealId).maybeSingle();
        const atual = (d?.fields ?? {}) as Record<string, unknown>;
        const novos = Object.fromEntries(Object.entries(tracking).filter(([k]) => atual[k] == null || atual[k] === ""));
        if (Object.keys(novos).length) await db.from("crm_deals").update({ fields: { ...atual, ...novos } }).eq("id", dealId);
      } catch (e) {
        console.error("tracking", e instanceof Error ? e.message : e);
      }
    }
    // Tenta criar o evento no Google na hora, para já devolver o link do Meet.
    let meet: string | null = null;
    try {
      const { data: sec } = await db.from("crm_secrets").select("value").eq("key", "worker_secret").maybeSingle();
      if (sec?.value) {
        await fetch(`${supabaseUrl}/functions/v1/crm-worker`, { method: "POST", headers: { "Content-Type": "application/json", "x-crm-worker-secret": sec.value }, body: "{}" });
        const { data: a } = await db.from("crm_activities").select("meet_url").eq("id", (r as { activity_id: number }).activity_id).maybeSingle();
        meet = a?.meet_url ?? null;
      }
    } catch { /* o cron tenta de novo em 1 minuto */ }
    return json({ ok: true, start, meet_url: meet, deal_id: dealId });
  }

  return json({ error: "Ação desconhecida" }, 400);
});
