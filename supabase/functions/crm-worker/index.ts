// Processa a fila de saída do CRM de vendas (crm_outbox):
// - google_event: cria, altera ou apaga a reunião no Google Agenda do dono (com link do Meet);
// - whatsapp_template: envia os modelos oficiais pela API do WhatsApp (só com whatsapp_envio_ativo = true).
// Chamado pelo cron do banco (cabeçalho x-crm-worker-secret) ou por um usuário do time de vendas logado.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { googleToken } from "../_shared/crm-google.ts";
import { googleEventBody, guestList, meetLinkFromEvent, safeEqual, waPhone, whatsappTemplateBody, type WaTemplate } from "../_shared/crm-integracoes.ts";
import { phoneKey, textoModelo } from "../_shared/crm-whatsapp-espelho.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

async function setting(db: SupabaseClient, key: string) {
  const { data } = await db.from("crm_settings").select("value").eq("key", key).maybeSingle();
  return data?.value ?? null;
}

// ===== Google =====
async function gcal(token: string, method: string, path: string, body?: unknown) {
  const res = await fetch(`https://www.googleapis.com/calendar/v3${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data: Row = {};
  try { data = text ? JSON.parse(text) : {}; } catch { /* resposta vazia */ }
  return { ok: res.ok, status: res.status, data, error: data?.error?.message ?? text.slice(0, 200) };
}

async function syncGoogle(db: SupabaseClient, item: Row, appUrl: string) {
  const { data: a } = await db.from("crm_activities").select("*").eq("id", item.activity_id ?? item.payload?.activity_id).maybeSingle();
  if (!a) return { ok: true, info: "atividade não existe mais" };
  const remove = !!a.deleted_at || a.type !== "meeting" || !a.due_date;
  const cal = (c: string) => encodeURIComponent(c);

  // Evento no calendário de outra pessoa (dono mudou) ou reunião removida: apaga o antigo.
  if (a.google_event_id && (remove || a.google_calendar_user !== a.owner_id)) {
    const old = a.google_calendar_user ? await googleToken(db, a.google_calendar_user).catch(() => null) : null;
    if (old) {
      const r = await gcal(old.token, "DELETE", `/calendars/${cal(old.calendar)}/events/${encodeURIComponent(a.google_event_id)}?sendUpdates=all`);
      if (!r.ok && r.status !== 404 && r.status !== 410) throw new Error(`Google (apagar): ${r.error}`);
    }
    await db.from("crm_activities").update({ google_event_id: null, google_calendar_user: null, sync_error: null }).eq("id", a.id);
    a.google_event_id = null;
  }
  if (remove) return { ok: true, info: "removida" };
  // Evento vinculado em que o dono é só convidado (organizado por outra pessoa): o CRM não mexe nele.
  if (String(a.google_event_id ?? "").startsWith("ext:")) return { ok: true, info: "evento de outra pessoa" };
  if (!a.owner_id) return { ok: true, info: "sem dono" };
  const acc = await googleToken(db, a.owner_id);
  if (!acc) return { ok: true, info: "dono sem agenda conectada" };

  const { data: p } = a.person_id ? await db.from("crm_people").select("name, email, phone").eq("id", a.person_id).maybeSingle() : { data: null };
  const withMeet = !a.meet_url && !a.location;
  const extraGuests = guestList(await setting(db, "google_convidados"));
  const body = googleEventBody(a, p, { appUrl, withMeet, extraGuests });
  // Evento que já existe (ex.: criado pelo Pipedrive): mantém os convidados que ele já tinha.
  if (a.google_event_id) {
    const cur = await gcal(acc.token, "GET", `/calendars/${cal(acc.calendar)}/events/${encodeURIComponent(a.google_event_id)}`);
    if (cur.ok && Array.isArray(cur.data?.attendees)) {
      const novos = (body.attendees ?? []) as { email: string }[];
      const todos = [...cur.data.attendees] as { email: string }[];
      for (const n of novos) if (!todos.some((x) => x.email?.toLowerCase() === n.email.toLowerCase())) todos.push(n);
      body.attendees = todos;
    }
  }
  let r = a.google_event_id
    ? await gcal(acc.token, "PATCH", `/calendars/${cal(acc.calendar)}/events/${encodeURIComponent(a.google_event_id)}?conferenceDataVersion=1&sendUpdates=all`, body)
    : null;
  if (!r || r.status === 404 || r.status === 410) {
    r = await gcal(acc.token, "POST", `/calendars/${cal(acc.calendar)}/events?conferenceDataVersion=1&sendUpdates=all`, body);
  }
  if (!r.ok) {
    await db.from("crm_activities").update({ sync_error: `Google: ${r.error}` }).eq("id", a.id);
    throw new Error(`Google: ${r.error}`);
  }
  const meet = a.meet_url || meetLinkFromEvent(r.data);
  await db.from("crm_activities").update({
    google_event_id: r.data.id,
    google_calendar_user: a.owner_id,
    meet_url: meet,
    sync_error: null,
  }).eq("id", a.id);
  return { ok: true, info: "sincronizada", payload: { event_id: r.data.id, meet_url: meet } };
}

/** Reuniões futuras que vieram do Pipedrive já estão no Google (o Pipedrive criou o evento).
 * Acha o evento pelo mesmo título e horário e guarda o id, para uma remarcação no CRM alterar esse evento
 * em vez de criar outro. Evento organizado por outra pessoa fica marcado com "ext:" e o CRM não mexe nele. */
async function vincularGoogle(db: SupabaseClient) {
  const hoje = new Date(Date.now() - 3 * 3_600_000).toISOString().slice(0, 10);
  const { data: lista } = await db.from("crm_activities")
    .select("id, subject, due_date, due_time, owner_id, meet_url")
    .eq("type", "meeting").eq("done", false).is("deleted_at", null).is("google_event_id", null)
    .not("pipedrive_id", "is", null).not("owner_id", "is", null).gte("due_date", hoje).limit(300);
  const norm = (t: unknown) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
  const cache = new Map<string, Row[]>();
  const out = { analisadas: 0, vinculadas: 0, de_outra_pessoa: 0, sem_evento: [] as string[] };
  for (const a of (lista ?? []) as Row[]) {
    out.analisadas++;
    const acc = await googleToken(db, a.owner_id).catch(() => null);
    if (!acc) continue;
    const key = `${a.owner_id}|${a.due_date}`;
    if (!cache.has(key)) {
      const next = new Date(Date.parse(`${a.due_date}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
      const q = new URLSearchParams({ timeMin: `${a.due_date}T00:00:00-03:00`, timeMax: `${next}T00:00:00-03:00`, singleEvents: "true", maxResults: "250" });
      const r = await gcal(acc.token, "GET", `/calendars/${encodeURIComponent(acc.calendar)}/events?${q}`);
      cache.set(key, r.ok ? (r.data?.items ?? []) : []);
    }
    const alvo = a.due_time ? Date.parse(`${a.due_date}T${String(a.due_time).slice(0, 8)}-03:00`) : null;
    const ev = cache.get(key)!.find((e) => {
      if (e.status === "cancelled") return false;
      const t1 = norm(e.summary);
      const t2 = norm(a.subject);
      if (!t1 || !(t1 === t2 || t1.startsWith(t2) || t2.startsWith(t1))) return false;
      if (alvo == null) return true;
      return e.start?.dateTime ? Date.parse(e.start.dateTime) === alvo : false;
    });
    if (!ev) {
      out.sem_evento.push(`${a.due_date} ${a.subject}`);
      continue;
    }
    const proprio = ev.organizer?.self === true;
    await db.from("crm_activities").update({
      google_event_id: proprio ? ev.id : `ext:${ev.id}`,
      google_calendar_user: a.owner_id,
      meet_url: a.meet_url || meetLinkFromEvent(ev),
    }).eq("id", a.id);
    if (proprio) out.vinculadas++;
    else out.de_outra_pessoa++;
  }
  return out;
}

// ===== WhatsApp oficial =====
const templateCache = new Map<string, WaTemplate>();

async function graph(path: string, token: string, init?: RequestInit) {
  const version = Deno.env.get("WHATSAPP_GRAPH_VERSION") ?? "v23.0";
  const res = await fetch(`https://graph.facebook.com/${version}/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`WhatsApp: ${data?.error?.message ?? res.status}`);
  return data;
}

/** Guarda no espelho do WhatsApp a mensagem que o CRM mandou, se o número estiver no espelho. */
async function espelhar(db: SupabaseClient, phoneId: string, to: string, wamid: string | null, texto: string, origem: "automacao" | "crm", type = "template", sentBy: string | null = null) {
  if (!wamid) return;
  const permitidos = ((await setting(db, "whatsapp_espelho")) ?? []) as string[];
  if (!Array.isArray(permitidos) || !permitidos.map(String).includes(phoneId)) return;
  const { data: pid } = await db.rpc("crm_find_person", { _phone: to, _email: null });
  const { error } = await db.from("crm_whatsapp_messages").upsert({
    wamid, phone_number_id: phoneId, contact_phone: to, contact_key: phoneKey(to), person_id: pid ?? null,
    direction: "out", origem, type, body: texto, status: "sent", sent_at: new Date().toISOString(), ...(sentBy ? { sent_by: sentBy } : {}),
  }, { onConflict: "wamid", ignoreDuplicates: true });
  if (error) console.error("espelhar", error.message);
}

async function sendWhatsapp(db: SupabaseClient, item: Row) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) throw new Error("Segredo WHATSAPP_CLOUD_TOKEN não configurado.");
  const pl = item.payload ?? {};
  const numeros = ((await setting(db, "whatsapp_numeros")) ?? {}) as Record<string, string>;
  const phoneId = numeros[pl.phone_number_id] || (/^\d+$/.test(String(pl.phone_number_id ?? "")) ? String(pl.phone_number_id) : "");
  if (!phoneId) throw new Error(`Número ${pl.phone_number_id} sem o ID da Meta (Configurações > Integrações > WhatsApp).`);
  const to = waPhone(pl.to);
  if (!to) throw new Error("Telefone inválido.");
  if (!pl.template_id) throw new Error("Automação sem o ID do modelo.");
  let tpl = templateCache.get(pl.template_id);
  if (!tpl) {
    tpl = (await graph(`${encodeURIComponent(pl.template_id)}?fields=name,language,components,status`, token)) as WaTemplate;
    templateCache.set(pl.template_id, tpl);
  }
  const midias = ((await setting(db, "whatsapp_midias")) ?? {}) as Record<string, string>;
  const msg = whatsappTemplateBody(to, tpl, Array.isArray(pl.variables) ? pl.variables : [], midias[pl.template_id]);
  const sent = await graph(`${phoneId}/messages`, token, { method: "POST", body: JSON.stringify(msg) });
  await espelhar(db, phoneId, to, sent?.messages?.[0]?.id ?? null, textoModelo(tpl, Array.isArray(pl.variables) ? pl.variables : []), "automacao");
  if (item.deal_id) {
    await db.from("crm_notes").insert({ deal_id: item.deal_id, content: `WhatsApp oficial enviado: modelo ${pl.template ?? tpl.name}.` });
  }
  return { ok: true, payload: { wamid: sent?.messages?.[0]?.id ?? null, meta_template: tpl.name } };
}

/** Só leitura: confere o token, os números e os modelos usados nas automações. Não envia nada. */
async function testarWhatsapp(db: SupabaseClient) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return { ok: false, erro: "Segredo WHATSAPP_CLOUD_TOKEN não configurado." };
  const numeros = ((await setting(db, "whatsapp_numeros")) ?? {}) as Record<string, string>;
  const { data: autos } = await db.from("crm_automations").select("name, actions");
  const usos = new Map<string, { template_id: string; automacoes: string[]; canal: string }>();
  for (const a of (autos ?? []) as Row[]) {
    for (const ac of (Array.isArray(a.actions) ? a.actions : []) as Row[]) {
      if (ac.type !== "whatsapp_template" || !ac.template_id) continue;
      const u = usos.get(ac.template_id) ?? { template_id: String(ac.template_id), automacoes: [] as string[], canal: String(ac.phone_number_id ?? "") };
      u.automacoes.push(String(a.name));
      usos.set(ac.template_id, u);
    }
  }
  const resultadoNumeros = [];
  for (const [canal, id] of Object.entries(numeros)) {
    if (!id) { resultadoNumeros.push({ canal, ok: false, erro: "Sem Phone number ID" }); continue; }
    try {
      const n = await graph(`${encodeURIComponent(id)}?fields=display_phone_number,verified_name,quality_rating,status`, token);
      resultadoNumeros.push({ canal, id, ok: true, numero: n.display_phone_number, nome: n.verified_name, qualidade: n.quality_rating, status: n.status });
    } catch (e) {
      resultadoNumeros.push({ canal, id, ok: false, erro: e instanceof Error ? e.message : String(e) });
    }
  }
  const modelos = [];
  for (const u of usos.values()) {
    try {
      const t = await graph(`${encodeURIComponent(u.template_id)}?fields=name,status,category,language`, token);
      modelos.push({ ...u, ok: t.status === "APPROVED", nome: t.name, status: t.status, categoria: t.category, idioma: t.language });
    } catch (e) {
      modelos.push({ ...u, ok: false, erro: e instanceof Error ? e.message : String(e) });
    }
  }
  return { ok: resultadoNumeros.every((n) => n.ok) && modelos.every((m) => m.ok), numeros: resultadoNumeros, modelos };
}

/** Envio de teste de um modelo para um número digitado pelo admin. Não passa pela fila nem por automação. */
async function enviarTeste(db: SupabaseClient, body: Row) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return { ok: false, erro: "Segredo WHATSAPP_CLOUD_TOKEN não configurado." };
  const templateId = String(body.template_id ?? "");
  const to = waPhone(String(body.to ?? ""));
  if (!templateId || !to) return { ok: false, erro: "Escolha o modelo e informe um telefone válido." };
  const { data: autos } = await db.from("crm_automations").select("actions");
  let canal = "";
  for (const a of (autos ?? []) as Row[]) {
    for (const ac of (Array.isArray(a.actions) ? a.actions : []) as Row[]) {
      if (ac.type === "whatsapp_template" && String(ac.template_id) === templateId) canal = String(ac.phone_number_id ?? "");
    }
  }
  const numeros = ((await setting(db, "whatsapp_numeros")) ?? {}) as Record<string, string>;
  const phoneId = numeros[canal] || "";
  if (!phoneId) return { ok: false, erro: "O número desse modelo está sem o Phone number ID." };
  try {
    const tpl = (await graph(`${encodeURIComponent(templateId)}?fields=name,language,components,status`, token)) as WaTemplate;
    const midias = ((await setting(db, "whatsapp_midias")) ?? {}) as Record<string, string>;
    const msg = whatsappTemplateBody(to, tpl, [String(body.nome ?? "Teste")], midias[templateId]);
    const sent = await graph(`${phoneId}/messages`, token, { method: "POST", body: JSON.stringify(msg) });
    await espelhar(db, phoneId, to, sent?.messages?.[0]?.id ?? null, textoModelo(tpl, [String(body.nome ?? "Teste")]), "crm");
    return { ok: true, modelo: tpl.name, wamid: sent?.messages?.[0]?.id ?? null };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

/** Espelho do WhatsApp: mostra (verificar) ou liga (ativar) o aviso da Meta só para a conta do número espelhado.
 * Ligar faz três passos, sem mexer no Pipedrive:
 * 1. no nosso app, garante os campos messages e smb_message_echoes (mantém o endereço que já existir, se houver);
 * 2. conecta o nosso app à conta do WhatsApp do número oficial;
 * 3. aponta os avisos dessa conta, só para o nosso app, para a função crm-whatsapp-webhook. */
const CAMPOS_ESPELHO = ["messages", "smb_message_echoes"];
async function espelhoWhatsapp(db: SupabaseClient, ativar: boolean) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return { ok: false, erro: "Segredo WHATSAPP_CLOUD_TOKEN não configurado." };
  const waba = String((await setting(db, "whatsapp_espelho_waba")) ?? "");
  if (!/^\d+$/.test(waba)) return { ok: false, erro: "Conta do WhatsApp do espelho não configurada." };
  const appId = String((await setting(db, "whatsapp_app_id")) ?? "1579545810416915");
  const appSecret = Deno.env.get("WHATSAPP_APP_SECRET") ?? "";
  const verify = Deno.env.get("WHATSAPP_VERIFY_TOKEN") ?? "";
  const nossaUrl = `${Deno.env.get("SUPABASE_URL")}/functions/v1/crm-whatsapp-webhook`;
  const appToken = `${appId}|${appSecret}`;
  let passo = "";
  try {
    // Situação do nosso app (nível do app): endereço e campos assinados para WhatsApp.
    const lerApp = async () => {
      if (!appSecret) return null;
      const subs = await graph(`${appId}/subscriptions`, appToken);
      const wa = (Array.isArray(subs?.data) ? subs.data : []).find((x: Row) => x?.object === "whatsapp_business_account") as Row | undefined;
      return wa ? { callback: String(wa.callback_url ?? ""), campos: (Array.isArray(wa.fields) ? wa.fields : []).map((f: Row) => String(f?.name ?? f)) } : null;
    };
    if (ativar) {
      if (verify.length < 16) return { ok: false, erro: "Configure o segredo WHATSAPP_VERIFY_TOKEN (16 caracteres ou mais)." };
      if (!appSecret) return { ok: false, erro: "Configure o segredo WHATSAPP_APP_SECRET (App Secret do app da Meta)." };
      passo = "campos do app";
      const atual = await lerApp();
      const faltam = CAMPOS_ESPELHO.filter((c) => !atual?.campos.includes(c));
      if (!atual || faltam.length) {
        // Se o app já tem um endereço, mantém o mesmo e só acrescenta os campos. Se não tem, usa o do CRM.
        const usarNosso = !atual?.callback || atual.callback === nossaUrl;
        await graph(`${appId}/subscriptions`, appToken, {
          method: "POST",
          body: JSON.stringify({
            object: "whatsapp_business_account",
            callback_url: usarNosso ? nossaUrl : atual!.callback,
            ...(usarNosso ? { verify_token: verify } : {}),
            fields: [...new Set([...(atual?.campos ?? []), ...CAMPOS_ESPELHO])].join(","),
            include_values: true,
          }),
        });
      }
      passo = "conectar o app à conta do WhatsApp";
      await graph(`${waba}/subscribed_apps`, token, { method: "POST" });
      passo = "apontar os avisos para o CRM";
      await graph(`${waba}/subscribed_apps`, token, {
        method: "POST",
        body: JSON.stringify({ override_callback_uri: nossaUrl, verify_token: verify }),
      });
    }
    passo = "";
    const apps = await graph(`${waba}/subscribed_apps`, token);
    const lista = (Array.isArray(apps?.data) ? apps.data : []).map((a: Row) => ({
      app: a?.whatsapp_business_api_data?.name ?? a?.whatsapp_business_api_data?.id ?? "?",
      id: a?.whatsapp_business_api_data?.id ?? null,
      // Só mostra se o aviso vai para o CRM, sem expor outros endereços.
      aviso_no_crm: String(a?.override_callback_uri ?? "").includes("/functions/v1/crm-whatsapp-webhook"),
      endereco_proprio: !!a?.override_callback_uri,
    }));
    let app: Row | null = null;
    try {
      const atual = await lerApp();
      app = { campos: CAMPOS_ESPELHO.filter((c) => atual?.campos.includes(c)), endereco_crm: atual?.callback === nossaUrl, tem_endereco: !!atual?.callback };
    } catch (e) {
      app = { erro: e instanceof Error ? e.message : String(e) };
    }
    return { ok: true, waba, apps: lista, app };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    return { ok: false, erro: passo ? `Passo "${passo}": ${msg}` : msg };
  }
}

/** Número do espelho: é por ele que o CRM responde. */
async function numeroEspelho(db: SupabaseClient) {
  const lista = ((await setting(db, "whatsapp_espelho")) ?? []) as string[];
  return Array.isArray(lista) && lista.length ? String(lista[0]) : "";
}

/** Modelos aprovados da conta do espelho, para o botão "Enviar modelo". */
async function modelosEspelho(db: SupabaseClient) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return { ok: false, erro: "Segredo WHATSAPP_CLOUD_TOKEN não configurado." };
  const waba = String((await setting(db, "whatsapp_espelho_waba")) ?? "");
  try {
    const r = await graph(`${waba}/message_templates?fields=id,name,status,category,language,components&limit=200`, token);
    const modelos = (Array.isArray(r?.data) ? r.data : []).filter((t: Row) => t.status === "APPROVED").map((t: Row) => ({
      id: String(t.id), nome: String(t.name), categoria: String(t.category ?? ""), idioma: String(t.language ?? ""),
      texto: textoModelo(t as WaTemplate, ["{nome}"]),
    }));
    return { ok: true, modelos };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

/** Resposta pelo CRM, pelo número do espelho: texto livre (só na janela de 24 horas) ou modelo aprovado. */
async function responderWhatsapp(db: SupabaseClient, body: Row, userId: string | null) {
  const token = Deno.env.get("WHATSAPP_CLOUD_TOKEN");
  if (!token) return { ok: false, erro: "Segredo WHATSAPP_CLOUD_TOKEN não configurado." };
  const phoneId = await numeroEspelho(db);
  if (!phoneId) return { ok: false, erro: "Nenhum número no espelho." };
  const to = waPhone(String(body.to ?? ""));
  if (!to) return { ok: false, erro: "Telefone inválido." };
  try {
    if (body.template_id) {
      const tpl = (await graph(`${encodeURIComponent(String(body.template_id))}?fields=name,language,components,status`, token)) as WaTemplate & { status?: string };
      if (tpl.status && tpl.status !== "APPROVED") return { ok: false, erro: `O modelo ${tpl.name} não está aprovado.` };
      const midias = ((await setting(db, "whatsapp_midias")) ?? {}) as Record<string, string>;
      const vars = [String(body.nome ?? "").trim().split(/\s+/)[0] || "tudo bem"];
      const msg = whatsappTemplateBody(to, tpl, vars, midias[String(body.template_id)]);
      const sent = await graph(`${phoneId}/messages`, token, { method: "POST", body: JSON.stringify(msg) });
      await espelhar(db, phoneId, to, sent?.messages?.[0]?.id ?? null, textoModelo(tpl, vars), "crm", "template", userId);
      return { ok: true };
    }
    const texto = String(body.texto ?? "").trim();
    if (!texto) return { ok: false, erro: "Escreva a mensagem." };
    if (texto.length > 4096) return { ok: false, erro: "Mensagem longa demais (máximo de 4.096 caracteres)." };
    // Regra da Meta: texto livre só até 24 horas depois da última mensagem do lead.
    const { data: ult } = await db.from("crm_whatsapp_messages").select("sent_at").eq("phone_number_id", phoneId)
      .eq("contact_key", phoneKey(to)).eq("direction", "in").order("sent_at", { ascending: false }).limit(1).maybeSingle();
    if (!ult || Date.now() - new Date(ult.sent_at).getTime() > 24 * 3600 * 1000) {
      return { ok: false, erro: "Fora da janela de 24 horas: use Enviar modelo." };
    }
    const sent = await graph(`${phoneId}/messages`, token, {
      method: "POST",
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: true, body: texto } }),
    });
    await espelhar(db, phoneId, to, sent?.messages?.[0]?.id ?? null, texto, "crm", "text", userId);
    return { ok: true };
  } catch (e) {
    return { ok: false, erro: e instanceof Error ? e.message : String(e) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const url = Deno.env.get("SUPABASE_URL")!;
  const db = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

  // Acesso: cron do banco (segredo interno) ou alguém do time de vendas logado.
  const provided = req.headers.get("x-crm-worker-secret") ?? "";
  let allowed = false;
  let admin = false;
  let userId: string | null = null;
  if (provided) {
    const { data } = await db.from("crm_secrets").select("value").eq("key", "worker_secret").maybeSingle();
    allowed = !!data?.value && safeEqual(provided, data.value);
  } else if (req.headers.get("Authorization")) {
    const user = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, { global: { headers: { Authorization: req.headers.get("Authorization")! } } });
    const { data: u } = await user.auth.getUser();
    if (u?.user) {
      userId = u.user.id;
      const { data: ok } = await user.rpc("has_dashboard_access", { _user_id: u.user.id, _dashboard: "vendas" });
      allowed = ok === true;
      const { data: adm } = await user.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
      admin = adm === true;
    }
  }
  if (!allowed) return json({ error: "Não autorizado" }, 401);

  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  if (body?.acao === "whatsapp_modelos") return userId ? json(await modelosEspelho(db)) : json({ ok: false, erro: "Entre com seu usuário." }, 403);
  if (body?.acao === "whatsapp_responder") return userId ? json(await responderWhatsapp(db, body, userId)) : json({ ok: false, erro: "Entre com seu usuário." }, 403);
  if (body?.acao === "testar_whatsapp") return json(await testarWhatsapp(db));
  if (body?.acao === "espelho_verificar") return admin ? json(await espelhoWhatsapp(db, false)) : json({ ok: false, erro: "Só o administrador." }, 403);
  if (body?.acao === "espelho_ativar") return admin ? json(await espelhoWhatsapp(db, true)) : json({ ok: false, erro: "Só o administrador." }, 403);
  if (body?.acao === "google_vincular") return admin ? json(await vincularGoogle(db)) : json({ ok: false, erro: "Só o administrador." }, 403);
  if (body?.acao === "enviar_teste") return admin ? json(await enviarTeste(db, body)) : json({ ok: false, erro: "Só o administrador envia teste." }, 403);

  const appUrl = String((await setting(db, "app_url")) ?? "");
  const out = { google: 0, whatsapp: 0, erros: [] as string[] };

  const { data: gItems } = await db.rpc("crm_outbox_claim", { _channel: "google_event", _limit: 25 });
  for (const item of (gItems ?? []) as Row[]) {
    try {
      const r = await syncGoogle(db, item, appUrl);
      await db.rpc("crm_outbox_finish", { _id: item.id, _ok: true, _error: null, _payload: { resultado: r.info, ...(r.payload ?? {}) } });
      out.google++;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      out.erros.push(msg);
      await db.rpc("crm_outbox_finish", { _id: item.id, _ok: false, _error: msg, _payload: null });
    }
  }

  if ((await setting(db, "whatsapp_envio_ativo")) === true) {
    const { data: wItems } = await db.rpc("crm_outbox_claim", { _channel: "whatsapp_template", _limit: 20 });
    for (const item of (wItems ?? []) as Row[]) {
      try {
        const r = await sendWhatsapp(db, item);
        await db.rpc("crm_outbox_finish", { _id: item.id, _ok: true, _error: null, _payload: r.payload });
        out.whatsapp++;
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        out.erros.push(msg);
        await db.rpc("crm_outbox_finish", { _id: item.id, _ok: false, _error: msg, _payload: null });
      }
    }
  }
  return json(out);
});
