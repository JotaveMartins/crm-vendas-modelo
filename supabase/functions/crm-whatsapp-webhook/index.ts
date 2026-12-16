// Espelho do WhatsApp oficial: recebe os avisos da Meta e grava as conversas dos números permitidos
// (crm_settings.whatsapp_espelho). Não envia nada.
// GET  ?hub.mode=subscribe&hub.verify_token=...&hub.challenge=...  -> confirmação do webhook pela Meta
// POST (assinado com o App Secret)                                   -> mensagens recebidas, enviadas pelo celular e status
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { assinaturaValida, lerWebhook, type WaMensagem } from "../_shared/crm-whatsapp-espelho.ts";
import { safeEqual } from "../_shared/crm-integracoes.ts";

const BUCKET = "crm-whatsapp";
const ORDEM: Record<string, number> = { sent: 1, delivered: 2, read: 3, failed: 4 };
const EXT: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "audio/ogg": "ogg", "audio/mpeg": "mp3", "audio/mp4": "m4a",
  "audio/aac": "aac", "video/mp4": "mp4", "video/3gpp": "3gp", "application/pdf": "pdf",
};

async function baixarMidias(db: SupabaseClient, msgs: WaMensagem[]) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return;
  const version = Deno.env.get("WHATSAPP_GRAPH_VERSION") ?? "v23.0";
  for (const m of msgs) {
    if (!m.media_id) continue;
    try {
      const info = await fetch(`https://graph.facebook.com/${version}/${m.media_id}`, { headers: { Authorization: `Bearer ${token}` } }).then((r) => r.json());
      if (!info?.url) throw new Error(info?.error?.message ?? "sem url");
      const arq = await fetch(info.url, { headers: { Authorization: `Bearer ${token}` } });
      if (!arq.ok) throw new Error(`download ${arq.status}`);
      const mime = String(info.mime_type ?? m.media_mime ?? "application/octet-stream").split(";")[0].trim();
      const path = `${m.phone_number_id}/${m.wamid.replace(/[^\w.-]/g, "_")}.${EXT[mime] ?? mime.split("/")[1] ?? "bin"}`;
      const up = await db.storage.from(BUCKET).upload(path, await arq.arrayBuffer(), { contentType: mime, upsert: true });
      if (up.error) throw up.error;
      await db.from("crm_whatsapp_messages").update({ media_path: path, media_mime: mime }).eq("wamid", m.wamid);
    } catch (e) {
      console.error("midia", m.wamid, e instanceof Error ? e.message : String(e));
    }
  }
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  if (req.method === "GET") {
    const esperado = Deno.env.get("WHATSAPP_VERIFY_TOKEN") ?? "";
    const recebido = url.searchParams.get("hub.verify_token") ?? "";
    if (url.searchParams.get("hub.mode") === "subscribe" && esperado.length >= 16 && safeEqual(recebido, esperado)) {
      return new Response(url.searchParams.get("hub.challenge") ?? "", { status: 200 });
    }
    return new Response("Não autorizado", { status: 403 });
  }
  if (req.method !== "POST") return new Response("Método não permitido", { status: 405 });

  const corpo = await req.text();
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET") ?? "";
  if (!appSecret) {
    console.error("WHATSAPP_APP_SECRET não configurado");
    return new Response("Não configurado", { status: 503 });
  }
  if (!(await assinaturaValida(corpo, req.headers.get("x-hub-signature-256"), appSecret))) return new Response("Assinatura inválida", { status: 401 });
  let payload: unknown;
  try { payload = JSON.parse(corpo); } catch { return new Response("JSON inválido", { status: 400 }); }

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: cfg } = await db.from("crm_settings").select("value").eq("key", "whatsapp_espelho").maybeSingle();
  const permitidos = Array.isArray(cfg?.value) ? (cfg!.value as unknown[]).map(String) : [];
  const { mensagens, status } = lerWebhook(payload, permitidos);

  try {
    if (mensagens.length) {
      const linhas = [];
      for (const m of mensagens) {
        const { data: pid } = await db.rpc("crm_find_person", { _phone: m.contact_phone, _email: null });
        linhas.push({ ...m, person_id: pid ?? null });
      }
      const { error } = await db.from("crm_whatsapp_messages").upsert(linhas, { onConflict: "wamid", ignoreDuplicates: true });
      if (error) throw error;
    }
    for (const st of status) {
      // Não volta o status para trás (lida não vira entregue quando os avisos chegam fora de ordem).
      const abaixo = Object.keys(ORDEM).filter((k) => ORDEM[k] < (ORDEM[st.status] ?? 0));
      let q = db.from("crm_whatsapp_messages").update({ status: st.status, error: st.error }).eq("wamid", st.wamid);
      if (st.status !== "failed") q = q.or(`status.is.null,status.in.(${abaixo.join(",") || "x"})`);
      const { error } = await q;
      if (error) throw error;
    }
  } catch (e) {
    console.error("espelho", e instanceof Error ? e.message : JSON.stringify(e));
    return new Response("erro", { status: 500 }); // a Meta tenta de novo
  }

  const comMidia = mensagens.filter((m) => m.media_id);
  // @ts-ignore EdgeRuntime global do runtime do Supabase
  if (comMidia.length) EdgeRuntime.waitUntil(baixarMidias(db, comMidia));
  return new Response("ok", { status: 200 });
});
