// Conecta a agenda Google de cada vendedor ao CRM de vendas.
// POST {action:"start", return_to} (logado)  -> devolve o link de autorização do Google.
// GET  ?code=...&state=...                    -> retorno do Google: guarda o acesso e volta para o CRM.
// POST {action:"disconnect"} (logado)         -> desconecta a agenda do usuário.
// Escopos: calendar.events.owned (criar e alterar as reuniões na agenda do próprio usuário) e calendar.freebusy
// (ver só os horários ocupados, para o Agendador).
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const SCOPES = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/calendar.events.owned",
  "https://www.googleapis.com/auth/calendar.freebusy",
].join(" ");

const b64url = (buf: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const fromB64url = (s: string) => atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4));

async function hmac(secret: string, data: string) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data)));
}

function safeReturn(raw: unknown): string | null {
  try {
    const u = new URL(String(raw));
    if (u.protocol === "https:" || u.hostname === "localhost") return u.toString();
  } catch { /* inválido */ }
  return null;
}

function back(returnTo: string, status: string) {
  const u = new URL(returnTo);
  u.searchParams.set("google", status);
  return new Response(null, { status: 302, headers: { Location: u.toString() } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(supabaseUrl, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const clientId = Deno.env.get("GOOGLE_CLIENT_ID");
  const clientSecret = Deno.env.get("GOOGLE_CLIENT_SECRET");
  const redirectUri = Deno.env.get("GOOGLE_REDIRECT_URI") ?? `${supabaseUrl}/functions/v1/crm-google`;
  const { data: sec } = await db.from("crm_secrets").select("value").eq("key", "worker_secret").maybeSingle();
  const stateKey = sec?.value as string | undefined;

  // ===== Retorno do Google =====
  if (req.method === "GET") {
    const q = new URL(req.url).searchParams;
    const state = q.get("state") ?? "";
    const [raw, sig] = state.split(".");
    if (!raw || !sig || !stateKey || sig !== (await hmac(stateKey, raw))) return new Response("Link inválido ou expirado.", { status: 400 });
    let st: { u: string; r: string; exp: number };
    try { st = JSON.parse(fromB64url(raw)); } catch { return new Response("Link inválido.", { status: 400 }); }
    if (!st.exp || st.exp < Date.now()) return back(st.r, "expirou");
    if (q.get("error") || !q.get("code")) return back(st.r, "cancelado");
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code: q.get("code")!,
        client_id: clientId ?? "",
        client_secret: clientSecret ?? "",
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    const tok = await res.json().catch(() => ({}));
    if (!res.ok || !tok.access_token) return back(st.r, "erro");
    let email: string | null = null;
    try { email = JSON.parse(fromB64url(String(tok.id_token).split(".")[1])).email ?? null; } catch { /* sem e-mail */ }
    const { data: atual } = await db.from("crm_google_accounts").select("refresh_token").eq("user_id", st.u).maybeSingle();
    const refresh = tok.refresh_token ?? atual?.refresh_token;
    if (!refresh) return back(st.r, "sem-permissao-offline");
    const { error } = await db.from("crm_google_accounts").upsert({
      user_id: st.u,
      email,
      refresh_token: refresh,
      access_token: tok.access_token,
      expires_at: new Date(Date.now() + (tok.expires_in ?? 3600) * 1000).toISOString(),
      scope: tok.scope ?? SCOPES,
      connected_at: new Date().toISOString(),
      last_error: null,
    });
    return back(st.r, error ? "erro" : "ok");
  }

  // ===== Ações do usuário logado =====
  const auth = req.headers.get("Authorization");
  if (!auth) return json({ error: "Não autorizado" }, 401);
  const userClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: auth } } });
  const { data: u } = await userClient.auth.getUser();
  if (!u?.user) return json({ error: "Não autorizado" }, 401);
  const { data: ok } = await userClient.rpc("has_dashboard_access", { _user_id: u.user.id, _dashboard: "vendas" });
  if (ok !== true) return json({ error: "Sem acesso ao CRM de vendas" }, 403);

  let body: { action?: string; return_to?: string } = {};
  try { body = await req.json(); } catch { /* vazio */ }

  if (body.action === "start") {
    if (!clientId || !clientSecret) return json({ error: "GOOGLE_CLIENT_ID e GOOGLE_CLIENT_SECRET não configurados." }, 500);
    if (!stateKey) return json({ error: "Migração do CRM (0074) não aplicada." }, 500);
    const returnTo = safeReturn(body.return_to);
    if (!returnTo) return json({ error: "Endereço de retorno inválido" }, 400);
    const raw = b64url(new TextEncoder().encode(JSON.stringify({ u: u.user.id, r: returnTo, exp: Date.now() + 15 * 60_000 })));
    const state = `${raw}.${await hmac(stateKey, raw)}`;
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES,
      access_type: "offline",
      prompt: "consent",
      include_granted_scopes: "true",
      login_hint: u.user.email ?? "",
      state,
    }).toString();
    return json({ url: url.toString() });
  }

  if (body.action === "disconnect") {
    const { data: acc } = await db.from("crm_google_accounts").select("refresh_token").eq("user_id", u.user.id).maybeSingle();
    if (acc?.refresh_token) {
      await fetch("https://oauth2.googleapis.com/revoke", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ token: acc.refresh_token }),
      }).catch(() => null);
    }
    await db.from("crm_google_accounts").delete().eq("user_id", u.user.id);
    return json({ ok: true });
  }

  return json({ error: "Ação desconhecida" }, 400);
});
