// Regras puras das integrações do CRM de vendas (Agendador, Google Agenda, WhatsApp oficial e API4com).
// Sem acesso a rede ou banco, para poder testar com Vitest.

/** Brasília não tem horário de verão desde 2019: o fuso é sempre -03:00. */
export const SP_OFFSET = "-03:00";
const DAY = 86_400_000;

export interface SchedulerConfig {
  duration_min: number;
  slot_step_min: number;
  buffer_min: number;
  min_notice_hours: number;
  days_ahead: number;
  /** Dia da semana (0 domingo ... 6 sábado) -> faixas ["09:00","12:00"]. */
  weekly_hours: Record<string, [string, string][]>;
}

export interface Busy {
  start: string | number | Date;
  end: string | number | Date;
}

export interface DaySlots {
  date: string;
  slots: string[];
}

const ms = (v: string | number | Date) => (v instanceof Date ? v.getTime() : typeof v === "number" ? v : Date.parse(v));

/** Data "YYYY-MM-DD" de São Paulo para um instante. */
export function spDate(t: number): string {
  return new Date(t - 3 * 3_600_000).toISOString().slice(0, 10);
}

/** Instante de uma data + hora de São Paulo. */
export function spInstant(date: string, time: string): number {
  return Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}${SP_OFFSET}`);
}

/**
 * Horários livres por dia, respeitando antecedência mínima, janela de dias, intervalo entre reuniões
 * e os compromissos já marcados (Google Agenda e reuniões do CRM).
 */
export function buildSlots(cfg: SchedulerConfig, busy: Busy[], now: number): DaySlots[] {
  const dur = cfg.duration_min * 60_000;
  const step = Math.max(5, cfg.slot_step_min) * 60_000;
  const buf = cfg.buffer_min * 60_000;
  const earliest = now + cfg.min_notice_hours * 3_600_000;
  const blocks = busy.map((b) => [ms(b.start) - buf, ms(b.end) + buf] as const).filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
  const out: DaySlots[] = [];
  const first = spDate(now);
  for (let i = 0; i <= cfg.days_ahead; i++) {
    const date = spDate(spInstant(first, "12:00") + i * DAY);
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const ranges = cfg.weekly_hours[String(weekday)] ?? [];
    const slots: string[] = [];
    for (const [from, to] of ranges) {
      const end = spInstant(date, to);
      for (let t = spInstant(date, from); t + dur <= end; t += step) {
        if (t < earliest) continue;
        if (blocks.some(([a, b]) => t < b && t + dur > a)) continue;
        slots.push(new Date(t).toISOString());
      }
    }
    if (slots.length) out.push({ date, slots: [...new Set(slots)].sort() });
  }
  return out;
}

/** Confere se um horário escolhido ainda está entre os livres. */
export function isSlotFree(cfg: SchedulerConfig, busy: Busy[], now: number, start: string): boolean {
  const t = Date.parse(start);
  if (!Number.isFinite(t)) return false;
  return buildSlots(cfg, busy, now).some((d) => d.slots.some((s) => Date.parse(s) === t));
}

export interface ActivityForEvent {
  id: number;
  subject: string;
  note?: string | null;
  due_date: string | null;
  due_time?: string | null;
  duration_min?: number | null;
  location?: string | null;
  meet_url?: string | null;
  deal_id?: number | null;
}

export interface PersonForEvent {
  name?: string | null;
  email?: string | null;
  phone?: string | null;
}

/** Texto simples a partir do HTML das anotações. */
export function plainText(html: string | null | undefined): string {
  return String(html ?? "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function addMinutes(date: string, time: string, min: number): { date: string; time: string } {
  const t = spInstant(date, time) + min * 60_000;
  const local = new Date(t - 3 * 3_600_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 19) };
}

/** Corpo do evento do Google Agenda para uma reunião do CRM. */
export function googleEventBody(a: ActivityForEvent, p: PersonForEvent | null, opts: { appUrl?: string; withMeet: boolean; extraGuests?: string[] }) {
  if (!a.due_date) throw new Error("Reunião sem data");
  const lines: string[] = [];
  if (p?.name) lines.push(`Lead: ${p.name}`);
  if (p?.phone) lines.push(`WhatsApp: ${p.phone}`);
  if (a.deal_id && opts.appUrl) lines.push(`Negócio: ${opts.appUrl.replace(/\/$/, "")}/vendas/negocio/${a.deal_id}`);
  const nota = plainText(a.note);
  if (nota) lines.push("", nota);
  const body: Record<string, unknown> = {
    summary: p?.name && !a.subject.includes(p.name) ? `${a.subject} | ${p.name}` : a.subject,
    description: lines.join("\n"),
    extendedProperties: { private: { crm_activity_id: String(a.id) } },
  };
  if (a.location) body.location = a.location;
  if (a.due_time) {
    const time = a.due_time.length === 5 ? `${a.due_time}:00` : a.due_time.slice(0, 8);
    const end = addMinutes(a.due_date, time, a.duration_min || 30);
    body.start = { dateTime: `${a.due_date}T${time}`, timeZone: "America/Sao_Paulo" };
    body.end = { dateTime: `${end.date}T${end.time}`, timeZone: "America/Sao_Paulo" };
  } else {
    const next = new Date(Date.parse(`${a.due_date}T12:00:00Z`) + DAY).toISOString().slice(0, 10);
    body.start = { date: a.due_date };
    body.end = { date: next };
  }
  const emailOk = (e: string) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  const attendees: { email: string; displayName?: string }[] = [];
  if (p?.email && emailOk(p.email.trim())) attendees.push({ email: p.email.trim(), displayName: p.name ?? undefined });
  // Convidados fixos (ex.: a agenda geral da empresa), para a reunião aparecer para a equipe.
  for (const e of opts.extraGuests ?? []) {
    const em = e.trim().toLowerCase();
    if (emailOk(em) && !attendees.some((x) => x.email.toLowerCase() === em)) attendees.push({ email: em });
  }
  if (attendees.length) body.attendees = attendees;
  if (opts.withMeet) {
    body.conferenceData = { createRequest: { requestId: `crm-${a.id}-${Date.now()}`, conferenceSolutionKey: { type: "hangoutsMeet" } } };
  }
  return body;
}

/** Lista de e-mails digitada em Configurações (separados por vírgula, ponto e vírgula ou espaço). */
export function guestList(v: unknown): string[] {
  const raw = Array.isArray(v) ? v.join(",") : String(v ?? "");
  return raw.split(/[\s,;]+/).map((e) => e.trim()).filter((e) => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e));
}

/** Link do Meet devolvido pelo Google. */
export function meetLinkFromEvent(ev: { hangoutLink?: string; conferenceData?: { entryPoints?: { entryPointType?: string; uri?: string }[] } }): string | null {
  if (ev.hangoutLink) return ev.hangoutLink;
  return ev.conferenceData?.entryPoints?.find((e) => e.entryPointType === "video")?.uri ?? null;
}

/** Número no formato da API oficial do WhatsApp (55 + DDD + número). */
export function waPhone(raw: string | null | undefined): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.length >= 12 && d.startsWith("55")) return d;
  d = d.replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) return `55${d}`;
  return null;
}

export interface WaTemplate {
  name: string;
  language: string;
  components?: { type: string; format?: string; text?: string }[];
}

/** Monta a mensagem de modelo (template) com as variáveis do corpo e a mídia do cabeçalho, se houver. */
export function whatsappTemplateBody(to: string, tpl: WaTemplate, variables: string[], mediaUrl?: string | null) {
  const comps: Record<string, unknown>[] = [];
  const header = tpl.components?.find((c) => c.type === "HEADER");
  if (header && header.format && header.format !== "TEXT") {
    if (!mediaUrl) throw new Error(`O modelo ${tpl.name} tem ${header.format.toLowerCase()} no cabeçalho: informe o link da mídia em Configurações.`);
    const kind = header.format.toLowerCase();
    comps.push({ type: "header", parameters: [{ type: kind, [kind]: { link: mediaUrl } }] });
  }
  // Variáveis do corpo: posicionais ({{1}}, {{2}}) ou nomeadas ({{var_1}}, {{nome}}), na ordem em que aparecem.
  const bodyText = tpl.components?.find((c) => c.type === "BODY")?.text ?? "";
  const nomes = [...new Set((bodyText.match(/\{\{\s*([\w.]+)\s*\}\}/g) ?? []).map((m) => m.replace(/[{}\s]/g, "")))];
  if (nomes.length > 0) {
    const nomeadas = nomes.some((n) => !/^\d+$/.test(n));
    const ordem = nomeadas ? nomes : nomes.sort((x, y) => Number(x) - Number(y));
    const params = ordem.map((n, i) => ({
      type: "text",
      ...(nomeadas ? { parameter_name: n } : {}),
      text: String(variables[i] ?? "").trim() || "-",
    }));
    comps.push({ type: "body", parameters: params });
  }
  return {
    messaging_product: "whatsapp",
    to,
    type: "template",
    template: { name: tpl.name, language: { code: tpl.language }, ...(comps.length ? { components: comps } : {}) },
  };
}

/** Número para a API4com discar (+55...). */
export function api4comNumber(raw: string | null | undefined): string | null {
  const w = waPhone(raw);
  return w ? `+${w}` : null;
}

/** Compara textos em tempo constante (segredos de webhook). */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length || !a.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
