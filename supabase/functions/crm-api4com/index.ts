// Ligações pela API4com no CRM de vendas.
// POST {action:"call", deal_id?, phone}     (logado) -> disca do ramal do usuário para o lead
// POST {action:"integracoes"}               (admin)  -> lista as integrações (webhooks) da conta API4com
// POST {action:"registrar_webhook"}         (admin)  -> cadastra o webhook de fim de ligação apontando para cá
// POST ?token=...                           (API4com) -> webhook channel-hangup: registra a ligação no negócio
//                                                       e avisa o n8n (avaliação do SDR) se a ligação for avaliável
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { api4comNumber, safeEqual } from "../_shared/crm-integracoes.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const API = "https://api.api4com.com/api/v1";
const GATEWAY = "crm-vendas";

async function api4com(path: string, init: RequestInit = {}, timeoutMs = 20_000) {
  const token = Deno.env.get("API4COM_TOKEN");
  if (!token) throw new Error("Segredo API4COM_TOKEN não configurado.");
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${API}${path}`, {
      ...init,
      signal: ctrl.signal,
      headers: { Authorization: token, "Content-Type": "application/json", ...(init.headers ?? {}) },
    });
    const text = await res.text();
    let data: unknown = text;
    try { data = JSON.parse(text); } catch { /* texto */ }
    if (!res.ok) throw new Error(`API4com ${res.status}: ${typeof data === "string" ? data.slice(0, 200) : JSON.stringify(data).slice(0, 200)}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Avisa o n8n na hora em que uma ligação avaliável termina (mais de 2 minutos, com gravação e negócio),
// para a avaliação do SDR não esperar a próxima rodada agendada. Sem N8N_AVALIACAO_WEBHOOK_URL não faz nada.
// deno-lint-ignore no-explicit-any
async function avisarAvaliacao(db: any, activityId: number) {
  const destino = Deno.env.get("N8N_AVALIACAO_WEBHOOK_URL") ?? "";
  const segredo = Deno.env.get("CALL_EVALUATIONS_INGEST_SECRET") ?? "";
  if (!destino.startsWith("https://") || !segredo || !activityId) return;
  try {
    const { data: a } = await db.from("crm_activities")
      .select("id, deal_id, duration_min, recording_url").eq("id", activityId).maybeSingle();
    if (!a?.deal_id || !a.recording_url || Number(a.duration_min ?? 0) < 3) return;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 10_000);
    try {
      const r = await fetch(destino, {
        method: "POST",
        signal: ctrl.signal,
        headers: { "Content-Type": "application/json", "x-ingest-secret": segredo },
        body: JSON.stringify({ activity_id: a.id, deal_id: a.deal_id }),
      });
      if (!r.ok) console.error("aviso n8n", r.status);
    } finally {
      clearTimeout(timer);
    }
  } catch (e) {
    console.error("aviso n8n", e instanceof Error ? e.message : String(e));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const url = new URL(req.url);

  // ===== Webhook da API4com =====
  if (url.searchParams.has("token")) {
    const secret = Deno.env.get("API4COM_WEBHOOK_SECRET") ?? "";
    if (secret.length < 24 || !safeEqual(url.searchParams.get("token") ?? "", secret)) return json({ error: "Não autorizado" }, 401);
    let payload: Record<string, unknown>;
    try { payload = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }
    const { data, error } = await db.rpc("crm_log_call", { _p: payload });
    if (error) {
      console.error("crm_log_call", error.message);
      return json({ ok: false }, 200); // não fazer a API4com reenviar sem parar
    }
    // @ts-ignore EdgeRuntime global do runtime do Supabase
    if (data) EdgeRuntime.waitUntil(avisarAvaliacao(db, Number(data)));
    return json({ ok: true, activity_id: data });
  }

  // ===== Ações de quem está logado =====
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Não autorizado" }, 401);
  const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "Não autorizado" }, 401);
  const { data: canSell } = await userClient.rpc("has_dashboard_access", { _user_id: u.user.id, _dashboard: "vendas" });
  if (canSell !== true) return json({ error: "Sem acesso ao CRM de vendas" }, 403);

  let body: { action?: string; deal_id?: number; phone?: string } = {};
  try { body = await req.json(); } catch { /* vazio */ }

  try {
    if (body.action === "call") {
      const { data: cfg } = await db.from("crm_user_settings").select("api4com_extension").eq("user_id", u.user.id).maybeSingle();
      const ext = cfg?.api4com_extension?.trim();
      if (!ext) return json({ error: "Cadastre seu ramal da API4com em Vendas > Configurações." }, 400);
      const called = api4comNumber(body.phone);
      if (!called) return json({ error: "Telefone inválido." }, 400);
      // A API4com só responde quando a ligação é estabelecida: espera até 60 segundos.
      const r = await api4com("/calls/", {
        method: "POST",
        body: JSON.stringify({
          extension: ext,
          caller: ext,
          called,
          // gateway igual ao da integração: só assim a API4com manda o aviso de fim da ligação para o nosso webhook.
          metadata: { gateway: GATEWAY, crm_deal_id: body.deal_id ? String(body.deal_id) : "", crm_user_id: u.user.id },
        }),
      }, 60_000);
      return json({ ok: true, call: r });
    }

    const { data: isAdmin } = await userClient.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
    if (isAdmin !== true) return json({ error: "Somente administradores" }, 403);

    if (body.action === "integracoes") {
      return json({ integracoes: await api4com("/integrations") });
    }
    if (body.action === "registrar_webhook") {
      const secret = Deno.env.get("API4COM_WEBHOOK_SECRET") ?? "";
      if (secret.length < 24) return json({ error: "Configure o segredo API4COM_WEBHOOK_SECRET (24 caracteres ou mais)." }, 400);
      // Reaproveita a integração existente (sem o id a API4com recusa com INTEGRATION_ALREADY_EXISTS).
      const lista = await api4com(`/integrations?filter=${encodeURIComponent(JSON.stringify({ where: { gateway: GATEWAY } }))}`);
      const existente = Array.isArray(lista) ? (lista as { id?: number | string; gateway?: string }[]).find((i) => i.gateway === GATEWAY) : undefined;
      const r = await api4com("/integrations", {
        method: "PATCH",
        body: JSON.stringify({
          ...(existente?.id ? { id: existente.id } : {}),
          gateway: GATEWAY,
          webhook: true,
          webhookConstraint: { metadata: { gateway: GATEWAY } },
          metadata: {
            webhookUrl: `${supabaseUrl}/functions/v1/crm-api4com?token=${secret}`,
            webhookVersion: "v1.8",
            webhookTypes: ["channel-hangup"],
          },
        }),
      });
      return json({ ok: true, integracao: r });
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 502);
  }
  return json({ error: "Ação desconhecida" }, 400);
});
