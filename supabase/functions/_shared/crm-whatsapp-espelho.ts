// Leitura dos avisos (webhooks) do WhatsApp oficial para o espelho de conversas do CRM.
// Sem dependências do Deno: testado no Vitest.

export type WaMensagem = {
  wamid: string;
  phone_number_id: string;
  business_phone: string | null;
  contact_phone: string;
  contact_key: string | null;
  contact_name: string | null;
  direction: "in" | "out";
  origem: "cliente" | "celular";
  type: string;
  body: string | null;
  media_id: string | null;
  media_mime: string | null;
  media_name: string | null;
  reply_to: string | null;
  status: string | null;
  sent_at: string;
};
export type WaStatus = { wamid: string; phone_number_id: string; status: string; error: string | null; contact_phone: string | null; at: string };

/** Mesma chave de telefone do banco (crm_phone_key): DDD + últimos 8 dígitos. */
export function phoneKey(raw: string | null | undefined): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  d = d.replace(/^0+/, "");
  if (d.length < 10) return null;
  return d.slice(0, 2) + d.slice(-8);
}

type Obj = Record<string, unknown>;
const o = (v: unknown): Obj => (v && typeof v === "object" ? (v as Obj) : {});
const s = (v: unknown): string | null => (typeof v === "string" && v ? v : typeof v === "number" ? String(v) : null);
const quando = (ts: unknown) => {
  const n = Number(ts);
  return Number.isFinite(n) && n > 0 ? new Date(n * 1000).toISOString() : new Date().toISOString();
};

const MIDIAS = ["image", "audio", "video", "document", "sticker"];

/** Texto legível e mídia de uma mensagem do WhatsApp, de qualquer tipo. */
export function conteudo(m: Obj): { type: string; body: string | null; media_id: string | null; media_mime: string | null; media_name: string | null } {
  const type = s(m.type) ?? "text";
  const v = o(m[type]);
  let body: string | null = null;
  if (type === "text") body = s(v.body);
  else if (MIDIAS.includes(type)) body = s(v.caption);
  else if (type === "button") body = s(v.text);
  else if (type === "interactive") body = s(o(v.button_reply).title) ?? s(o(v.list_reply).title) ?? s(o(v.nfm_reply).body);
  else if (type === "reaction") body = s(v.emoji);
  else if (type === "location") body = [s(v.name), s(v.address), v.latitude != null ? `${v.latitude}, ${v.longitude}` : null].filter(Boolean).join(" · ") || null;
  else if (type === "contacts") body = (Array.isArray(m.contacts) ? m.contacts : []).map((c) => s(o(o(c).name).formatted_name)).filter(Boolean).join(", ") || null;
  else if (type === "template") body = s(o(v).name) ? `Modelo: ${s(o(v).name)}` : null;
  else if (type === "unsupported") body = "Mensagem não suportada pela API do WhatsApp";
  return {
    type,
    body,
    media_id: MIDIAS.includes(type) ? s(v.id) : null,
    media_mime: MIDIAS.includes(type) ? s(v.mime_type) : null,
    media_name: type === "document" ? s(v.filename) : null,
  };
}

/** Separa mensagens e status dos números permitidos. Os demais números são ignorados por completo. */
export function lerWebhook(payload: unknown, permitidos: string[]): { mensagens: WaMensagem[]; status: WaStatus[] } {
  const mensagens: WaMensagem[] = [];
  const status: WaStatus[] = [];
  const ok = new Set(permitidos.map(String));
  for (const entry of Array.isArray(o(payload).entry) ? (o(payload).entry as unknown[]) : []) {
    for (const ch of Array.isArray(o(entry).changes) ? (o(entry).changes as unknown[]) : []) {
      const field = s(o(ch).field);
      const value = o(o(ch).value);
      const meta = o(value.metadata);
      const phoneId = s(meta.phone_number_id);
      if (!phoneId || !ok.has(phoneId)) continue;
      const business = s(meta.display_phone_number);
      if (field === "messages") {
        const nomes = new Map<string, string>();
        for (const c of Array.isArray(value.contacts) ? value.contacts : []) {
          const wa = s(o(c).wa_id);
          const nome = s(o(o(c).profile).name);
          if (wa && nome) nomes.set(wa, nome);
        }
        for (const raw of Array.isArray(value.messages) ? value.messages : []) {
          const m = o(raw);
          const wamid = s(m.id);
          const from = s(m.from);
          if (!wamid || !from) continue;
          mensagens.push({
            wamid, phone_number_id: phoneId, business_phone: business, contact_phone: from, contact_key: phoneKey(from),
            contact_name: nomes.get(from) ?? null, direction: "in", origem: "cliente", ...conteudo(m),
            reply_to: s(o(m.context).id), status: null, sent_at: quando(m.timestamp),
          });
        }
        for (const raw of Array.isArray(value.statuses) ? value.statuses : []) {
          const st = o(raw);
          const wamid = s(st.id);
          const estado = s(st.status);
          if (!wamid || !estado) continue;
          const err = Array.isArray(st.errors) && st.errors.length ? o(st.errors[0]) : null;
          status.push({
            wamid, phone_number_id: phoneId, status: estado, contact_phone: s(st.recipient_id),
            error: err ? [s(err.title), s(o(err.error_data).details)].filter(Boolean).join(": ") || null : null, at: quando(st.timestamp),
          });
        }
      } else if (field === "smb_message_echoes") {
        // Mensagens que o vendedor mandou pelo app do WhatsApp Business no celular (coexistência).
        for (const raw of Array.isArray(value.message_echoes) ? value.message_echoes : []) {
          const m = o(raw);
          const wamid = s(m.id);
          const to = s(m.to);
          if (!wamid || !to) continue;
          mensagens.push({
            wamid, phone_number_id: phoneId, business_phone: business, contact_phone: to, contact_key: phoneKey(to),
            contact_name: null, direction: "out", origem: "celular", ...conteudo(m),
            reply_to: s(o(m.context).id), status: "sent", sent_at: quando(m.timestamp),
          });
        }
      }
    }
  }
  return { mensagens, status };
}

/** Confere a assinatura X-Hub-Signature-256 da Meta (HMAC SHA-256 do corpo com o App Secret). */
export async function assinaturaValida(corpo: string, cabecalho: string | null, appSecret: string): Promise<boolean> {
  if (!cabecalho?.startsWith("sha256=") || !appSecret) return false;
  const chave = await crypto.subtle.importKey("raw", new TextEncoder().encode(appSecret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", chave, new TextEncoder().encode(corpo)));
  const hex = Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("");
  const recebido = cabecalho.slice(7).toLowerCase();
  if (recebido.length !== hex.length) return false;
  let r = 0;
  for (let i = 0; i < hex.length; i++) r |= hex.charCodeAt(i) ^ recebido.charCodeAt(i);
  return r === 0;
}

/** Texto do modelo como o lead recebe, com as variáveis preenchidas na mesma ordem do envio. */
export function textoModelo(tpl: { name: string; components?: { type: string; text?: string }[] }, variables: string[]): string {
  const corpo = tpl.components?.find((c) => c.type === "BODY")?.text ?? "";
  if (!corpo) return `Modelo: ${tpl.name}`;
  const nomes = [...new Set((corpo.match(/\{\{\s*([\w.]+)\s*\}\}/g) ?? []).map((m) => m.replace(/[{}\s]/g, "")))];
  const nomeadas = nomes.some((n) => !/^\d+$/.test(n));
  const ordem = nomeadas ? nomes : [...nomes].sort((x, y) => Number(x) - Number(y));
  return corpo.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, n: string) => String(variables[ordem.indexOf(n)] ?? "").trim() || "-");
}
