// Conversão dos registros do Pipedrive para o CRM (crm_*).
// Funções puras, testadas em src/test/crm-pipedrive.test.ts.

// Registros crus da API do Pipedrive.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Raw = Record<string, any>;

export type FieldDef = { key: string; type: string; pipedrive_key: string | null };
export type OptionMap = Record<string, Record<string, string>>; // hash -> id -> rótulo

export type ImportCtx = {
  fields: FieldDef[];
  options: OptionMap;
  labels: Record<string, string>; // id da etiqueta -> nome
  owners: Record<string, string>; // id do usuário no Pipedrive -> id do perfil
};

const asText = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
};

/** "14:00:00" ou {value: "14:00:00"} -> "14:00" */
export function toTime(v: unknown): string | null {
  const raw = v && typeof v === "object" ? (v as { value?: unknown }).value : v;
  const s = asText(raw);
  if (!s) return null;
  const m = s.match(/^(\d{1,2}):(\d{2})/);
  return m ? `${m[1].padStart(2, "0")}:${m[2]}` : null;
}

/**
 * O Pipedrive guarda data e hora das atividades em UTC; o CRM guarda no horário de Brasília (sem horário de verão desde 2019).
 * ("2026-12-16", "17:00") -> { due_date: "2026-12-16", due_time: "14:00" }. Sem hora, a data fica como está.
 */
export function horarioDeBrasilia(date: unknown, time: unknown): { due_date: string | null; due_time: string | null } {
  const d = asText(date);
  const t = toTime(time);
  if (!d || !t || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return { due_date: d, due_time: t };
  const ms = Date.parse(`${d}T${t}:00Z`) - 3 * 60 * 60 * 1000;
  if (!Number.isFinite(ms)) return { due_date: d, due_time: t };
  const iso = new Date(ms).toISOString();
  return { due_date: iso.slice(0, 10), due_time: iso.slice(11, 16) };
}

/** Converte os campos personalizados (por hash) para as chaves do CRM, já com o rótulo das opções. */
export function mapCustomFields(custom: Record<string, unknown> | null | undefined, ctx: Pick<ImportCtx, "fields" | "options">): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!custom) return out;
  for (const def of ctx.fields) {
    if (!def.pipedrive_key || def.pipedrive_key === "org_id") continue;
    const v = custom[def.pipedrive_key];
    if (v === null || v === undefined || v === "") continue;
    const opts = ctx.options[def.pipedrive_key] ?? {};
    switch (def.type) {
      case "select": {
        const id = typeof v === "object" && v !== null && "id" in (v as object) ? (v as { id: unknown }).id : v;
        const label = opts[String(id)] ?? asText(id);
        if (label) out[def.key] = label;
        break;
      }
      case "multiselect": {
        const ids = Array.isArray(v) ? v : String(v).split(",");
        const labels = ids
          .map((x) => (typeof x === "object" && x !== null && "id" in x ? (x as { id: unknown }).id : x))
          .map((x) => opts[String(x).trim()] ?? asText(x))
          .filter((x): x is string => !!x);
        if (labels.length) out[def.key] = labels;
        break;
      }
      case "money":
      case "number": {
        const raw = typeof v === "object" && v !== null ? (v as { value?: unknown }).value : v;
        const n = Number(raw);
        if (raw !== null && raw !== undefined && raw !== "" && Number.isFinite(n)) out[def.key] = n;
        break;
      }
      case "time": {
        const t = toTime(v);
        if (t) out[def.key] = t;
        break;
      }
      case "date": {
        const s = asText(v);
        if (s) out[def.key] = s.slice(0, 10);
        break;
      }
      default: {
        const s = typeof v === "object" ? asText((v as { value?: unknown }).value) : asText(v);
        if (s) out[def.key] = s;
      }
    }
  }
  return out;
}

const iso = (v: unknown): string | null => {
  const s = asText(v);
  if (!s) return null;
  // v1 usa "2026-12-15 10:00:00" em UTC.
  return /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? s.replace(" ", "T") + "Z" : s;
};

const idOf = (v: unknown): number | null => {
  if (v === null || v === undefined) return null;
  if (typeof v === "object") return idOf((v as { value?: unknown; id?: unknown }).value ?? (v as { id?: unknown }).id);
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

export function mapDeal(d: Raw, ctx: ImportCtx) {
  const status = d.status === "won" || d.status === "lost" ? d.status : "open";
  return {
    id: d.id,
    title: asText(d.title) ?? "Sem título",
    person_id: idOf(d.person_id),
    stage_pipedrive_id: d.stage_id,
    status,
    lost_reason: status === "lost" ? asText(d.lost_reason) : null,
    value: Number(d.value) || 0,
    currency: d.currency || "BRL",
    owner_id: ctx.owners[String(idOf(d.owner_id) ?? idOf(d.user_id))] ?? null,
    labels: (d.label_ids ?? (d.label ? String(d.label).split(",") : []))
      .map((x: unknown) => ctx.labels[String(x).trim()])
      .filter(Boolean),
    fields: mapCustomFields(d.custom_fields ?? d, ctx),
    stage_changed_at: iso(d.stage_change_time) ?? iso(d.add_time),
    won_at: status === "won" ? iso(d.won_time) : null,
    lost_at: status === "lost" ? iso(d.lost_time) : null,
    created_at: iso(d.add_time),
    deleted_at: d.is_deleted || d.status === "deleted" ? iso(d.update_time) ?? new Date().toISOString() : null,
  };
}

export function mapPerson(p: Raw) {
  const list = (p.phones ?? p.phone ?? []) as { value?: string; primary?: boolean }[];
  const phones = list.map((x) => asText(x?.value)).filter((x): x is string => !!x);
  const primary = asText(list.find((x) => x?.primary)?.value) ?? phones[0] ?? null;
  const emails = (p.emails ?? p.email ?? []) as { value?: string; primary?: boolean }[];
  const email = asText(emails.find((x) => x?.primary)?.value) ?? asText(emails[0]?.value);
  return {
    id: p.id,
    name: asText(p.name) ?? "Sem nome",
    phone: primary,
    phones,
    email,
    created_at: iso(p.add_time),
    deleted_at: p.is_deleted ? iso(p.update_time) ?? new Date().toISOString() : null,
  };
}

const TYPES = new Set(["call", "meeting", "task", "deadline", "email", "lunch", "whatsapp"]);

/** Link da gravação da API4com que vem na nota da ligação. */
export function recordingUrl(note: string | null | undefined): string | null {
  const m = (note ?? "").match(/https?:\/\/[^"'\s<>]*api4com[^"'\s<>]*\.mp3/i);
  return m ? m[0] : null;
}

/** "00:30" ou "01:15:00" -> minutos */
export function durationMinutes(v: unknown): number | null {
  const s = asText(v);
  if (!s) return null;
  const m = s.match(/^(\d+):(\d{2})/);
  if (!m) return null;
  const n = Number(m[1]) * 60 + Number(m[2]);
  return n > 0 ? n : null;
}

export function mapActivity(a: Raw, ctx: Pick<ImportCtx, "owners">) {
  const note = asText(a.note);
  const loc = typeof a.location === "object" && a.location ? asText(a.location.value) : asText(a.location);
  const rec = recordingUrl(note);
  const meet = asText(a.conference_meeting_url) ?? (loc && /^https?:\/\//.test(loc) ? loc : null);
  return {
    id: a.id,
    deal_id: idOf(a.deal_id),
    person_id: idOf(a.person_id),
    type: TYPES.has(a.type) ? a.type : "task",
    subject: asText(a.subject) ?? "(sem assunto)",
    note,
    ...horarioDeBrasilia(a.due_date, a.due_time),
    duration_min: durationMinutes(a.duration),
    done: !!a.done,
    done_at: a.done ? iso(a.marked_as_done_time) : null,
    owner_id: ctx.owners[String(idOf(a.owner_id) ?? idOf(a.user_id))] ?? null,
    location: loc,
    meet_url: meet,
    recording_url: rec,
    source: rec ? "api4com" : "pipedrive",
    created_at: iso(a.add_time),
    deleted_at: a.is_deleted ? iso(a.update_time) ?? new Date().toISOString() : null,
  };
}

export function mapNote(n: Raw) {
  return {
    id: n.id,
    deal_id: idOf(n.deal_id),
    person_id: idOf(n.person_id),
    content: asText(n.content) ?? "",
    pinned: !!(n.pinned_to_deal_flag ?? n.pinned),
    created_at: iso(n.add_time),
    deleted_at: n.active_flag === false ? iso(n.update_time) ?? new Date().toISOString() : null,
  };
}

/** Normaliza nome: sem acento, minúsculo, espaços simples. */
export function normName(s: string | null | undefined): string {
  return (s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase().replace(/\s+/g, " ");
}

type PdUser = { id: number; name: string; email?: string | null };
type Profile = { id: string; full_name: string | null; email?: string | null };

/**
 * Casa usuário do Pipedrive com perfil do CRM: primeiro pelo e-mail, depois pelo nome completo.
 * Não casa só pelo primeiro nome (já ligou "João Martins" a outro João). Sem par, o dono fica como está.
 */
export function matchOwners(users: PdUser[], profiles: Profile[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const u of users) {
    const email = (u.email ?? "").trim().toLowerCase();
    let hits = email ? profiles.filter((p) => (p.email ?? "").trim().toLowerCase() === email) : [];
    if (!hits.length) hits = profiles.filter((p) => normName(p.full_name) && normName(p.full_name) === normName(u.name));
    if (hits.length === 1) out[String(u.id)] = hits[0].id;
  }
  return out;
}

/** Cor da etiqueta no Pipedrive para a paleta do CRM. */
export function labelColor(c: unknown): string {
  const k = String(c ?? "").toLowerCase();
  return ["green", "blue", "red", "yellow", "purple", "gray", "dark-gray", "pink", "orange"].includes(k) ? k : "gray";
}
