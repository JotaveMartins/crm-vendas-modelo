// Regras do CRM de vendas (substituto do Pipedrive). Funções puras, testadas em src/test/crm.test.ts.

export type CrmFieldType = "text" | "textarea" | "number" | "money" | "date" | "time" | "select" | "multiselect" | "phone" | "email" | "url";
export type CrmField = {
  key: string; label: string; type: CrmFieldType; options: string[]; group_name: string; position: number;
  show_in_card: boolean; show_in_add: boolean; system: boolean; active: boolean; pipedrive_key: string | null;
};
export type CrmPipeline = { id: number; name: string; position: number; active: boolean; won_required_fields?: string[]; lost_required_fields?: string[] };
export type CrmStage = { id: number; pipeline_id: number; name: string; code: string | null; position: number; probability: number; rotten_days: number | null; required_fields: string[]; important_fields?: string[]; active: boolean };
export type CrmLabel = { name: string; color: string; position: number };
export type CrmStatus = "open" | "won" | "lost";
export type CrmDeal = {
  id: number; title: string; person_id: number | null; pipeline_id: number; stage_id: number; status: CrmStatus; lost_reason: string | null;
  value: number; currency: string; owner_id: string | null; labels: string[]; fields: Record<string, unknown>; stage_changed_at: string;
  won_at: string | null; lost_at: string | null; created_at: string; updated_at: string; deleted_at?: string | null;
};
export type CrmCard = CrmDeal & { person_name: string | null; person_phone: string | null; next_date: string | null; next_time: string | null; next_subject: string | null; open_activities: number; overdue: boolean };
export type CrmPerson = { id: number; name: string; phone: string | null; phones: string[]; email: string | null; instagram: string | null; created_at: string };
export type CrmActivityType = "call" | "meeting" | "task" | "deadline" | "email" | "lunch" | "whatsapp";
export type CrmActivity = {
  id: number; deal_id: number | null; person_id: number | null; type: CrmActivityType; subject: string; note: string | null; due_date: string | null;
  due_time: string | null; duration_min: number | null; done: boolean; done_at: string | null; outcome: string | null; owner_id: string | null;
  location: string | null; meet_url: string | null; recording_url: string | null; source: string; created_at: string; deleted_at?: string | null;
  google_event_id?: string | null; sync_error?: string | null;
};
export type CrmSchedulerQuestion = { key: string; label: string; required?: boolean };
export type CrmScheduler = {
  id: string; slug: string; title: string; description: string | null; meeting_subject: string; duration_min: number; slot_step_min: number;
  buffer_min: number; min_notice_hours: number; days_ahead: number; weekly_hours: Record<string, [string, string][]>; owner_id: string | null;
  pipeline_id: number; stage_code: string; deal_fields: Record<string, unknown>; questions: CrmSchedulerQuestion[]; active: boolean; created_at?: string;
};

export const WEEKDAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];

/** "09:00-12:00, 14:00-18:00" <-> [["09:00","12:00"],["14:00","18:00"]] (edição dos horários do Agendador). */
export function rangesToText(r: [string, string][] | undefined): string {
  return (r ?? []).map(([a, b]) => `${a}-${b}`).join(", ");
}
export function textToRanges(t: string): [string, string][] | null {
  const out: [string, string][] = [];
  for (const part of t.split(",").map((x) => x.trim()).filter(Boolean)) {
    const m = part.match(/^(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    const a = `${m[1].padStart(2, "0")}:${m[2]}`;
    const b = `${m[3].padStart(2, "0")}:${m[4]}`;
    if (a >= b || Number(m[1]) > 23 || Number(m[3]) > 23 || Number(m[2]) > 59 || Number(m[4]) > 59) return null;
    out.push([a, b]);
  }
  return out;
}

/** Horário de um slot (ISO) em São Paulo, ex. "14:30". */
export function slotTimeSP(iso: string): string {
  return new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(11, 16);
}

/** "segunda-feira, 21/12" para a data "2026-12-21". */
export function dayLabel(date: string): string {
  const d = new Date(`${date}T12:00:00Z`);
  const dias = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
  return `${dias[d.getUTCDay()]}, ${date.slice(8, 10)}/${date.slice(5, 7)}`;
}
export type CrmNote = { id: number; deal_id: number | null; person_id: number | null; content: string; pinned: boolean; created_by: string | null; created_at: string };
export type CrmEvent = { id: number; deal_id: number; kind: string; field_key: string | null; from_value: string | null; to_value: string | null; user_id: string | null; created_at: string };

export const ACTIVITY_TYPES: { value: CrmActivityType; label: string }[] = [
  { value: "call", label: "Ligação" },
  { value: "whatsapp", label: "WhatsApp" },
  { value: "meeting", label: "Reunião" },
  { value: "task", label: "Tarefa" },
  { value: "deadline", label: "Prazo" },
  { value: "email", label: "E-mail" },
  { value: "lunch", label: "Almoço" },
];
export const activityTypeLabel = (t: string) => ACTIVITY_TYPES.find((x) => x.value === t)?.label ?? t;
export const OUTCOMES = ["Conectado", "Deixou recado no correio de voz", "Sem resposta", "Concluído", "Reagendado", "Não compareceu", "Cancelado"];

// Mesmas cores das etiquetas do Pipedrive (green, blue, red, yellow, purple, gray, dark-gray, pink).
export const LABEL_COLORS: Record<string, string> = {
  green: "bg-[#08a742]/15 text-[#2fc25f] border-[#08a742]/40",
  blue: "bg-[#317ae2]/15 text-[#5b9bf0] border-[#317ae2]/40",
  red: "bg-[#f94839]/15 text-[#ff6b5e] border-[#f94839]/40",
  yellow: "bg-[#ffcc00]/15 text-[#ffd633] border-[#ffcc00]/40",
  purple: "bg-[#9c5ce0]/15 text-[#b685ec] border-[#9c5ce0]/40",
  gray: "bg-[#a1a5ab]/15 text-[#c2c5ca] border-[#a1a5ab]/40",
  "dark-gray": "bg-[#5d6066]/25 text-[#a1a5ab] border-[#5d6066]/60",
  pink: "bg-[#ff4fa3]/15 text-[#ff7dbb] border-[#ff4fa3]/40",
  orange: "bg-orange-500/15 text-orange-400 border-orange-500/40",
};

/** Cor sólida da etiqueta, usada na barrinha do card do funil. */
export const LABEL_BAR: Record<string, string> = {
  green: "bg-[#08a742]", blue: "bg-[#317ae2]", red: "bg-[#f94839]", yellow: "bg-[#ffcc00]", purple: "bg-[#9c5ce0]",
  gray: "bg-[#a1a5ab]", "dark-gray": "bg-[#5d6066]", pink: "bg-[#ff4fa3]", orange: "bg-orange-500",
};

/** Cor da etiqueta no Pipedrive para a paleta do CRM (cores desconhecidas viram gray). */
export function corPipedrive(c: unknown): string {
  const k = String(c ?? "").toLowerCase();
  return k in LABEL_BAR ? k : "gray";
}

export type CrmUser = { id: string; full_name: string | null };

/** Equipe comercial (crm_settings.equipe_vendas, lista de ids). Sem configuração, todos os usuários. */
export function equipeVendas(users: CrmUser[], ids: unknown): CrmUser[] {
  if (!Array.isArray(ids) || ids.length === 0) return users;
  const set = new Set(ids.map(String));
  return users.filter((u) => set.has(u.id));
}

/** Iniciais para o avatar do dono (até duas letras). */
export function iniciais(nome: string | null | undefined): string {
  const partes = (nome ?? "").trim().split(/\s+/).filter(Boolean);
  if (!partes.length) return "";
  return ((partes[0][0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "")).toUpperCase();
}

/** Hoje em Brasília (AAAA-MM-DD). */
export function hojeSP(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(now);
}

export function formatMoney(v: number | null | undefined, currency = "BRL"): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency, maximumFractionDigits: 0 }).format(Number(v) || 0);
}

export function formatDateBR(d: string | null | undefined): string {
  if (!d) return "";
  const [y, m, day] = d.slice(0, 10).split("-");
  return `${day}/${m}/${y}`;
}

/** Valor do campo como texto, para cards e listas. */
export function fieldText(v: unknown, type?: CrmFieldType): string {
  if (v === null || v === undefined || v === "") return "";
  if (Array.isArray(v)) return v.join(", ");
  if (type === "date") return formatDateBR(String(v));
  if (type === "money") return formatMoney(Number(v));
  return String(v);
}

export const isEmpty = (v: unknown) => v === null || v === undefined || v === "" || (Array.isArray(v) && v.length === 0);

type DealBasico = Pick<CrmDeal, "fields" | "value" | "title" | "person_id">;

/** Chave preenchida? "value" e "person" são colunas do negócio; o resto mora em fields. */
export function keyFilled(deal: DealBasico, key: string): boolean {
  if (key === "value") return !!Number(deal.value);
  if (key === "person") return !!deal.person_id;
  return !isEmpty(deal.fields?.[key]);
}

/** Chaves da lista que ainda estão vazias no negócio, sem repetir. */
export function missingKeys(deal: DealBasico, keys: string[] | undefined): string[] {
  return [...new Set(keys ?? [])].filter((k) => !keyFilled(deal, k));
}

/**
 * Campos do bloco "Preencher" (topo do negócio, como no Pipedrive): os obrigatórios e importantes da etapa atual,
 * os obrigatórios da próxima e, na última etapa, os obrigatórios para marcar ganho. Só os que estão vazios.
 */
export function camposPreencher(deal: DealBasico, stages: Pick<CrmStage, "id" | "position" | "required_fields" | "important_fields">[], stageId: number, wonRequired: string[] = []): string[] {
  const ord = [...stages].sort((a, b) => a.position - b.position);
  const i = ord.findIndex((s) => s.id === stageId);
  if (i < 0) return [];
  const atual = ord[i];
  const prox = ord[i + 1];
  return missingKeys(deal, [...atual.required_fields, ...(atual.important_fields ?? []), ...(prox ? prox.required_fields : wonRequired)]);
}

/** Campos obrigatórios que faltam para o negócio entrar na etapa. */
export function missingRequired(deal: Pick<CrmDeal, "fields" | "value" | "title" | "person_id">, stage: Pick<CrmStage, "required_fields"> | undefined, fields: Pick<CrmField, "key" | "label">[]): string[] {
  if (!stage) return [];
  const out: string[] = [];
  for (const key of stage.required_fields ?? []) {
    if (key === "value") { if (!deal.value) out.push("Valor"); continue; }
    if (key === "person") { if (!deal.person_id) out.push("Pessoa"); continue; }
    if (isEmpty(deal.fields?.[key])) out.push(fields.find((f) => f.key === key)?.label ?? key);
  }
  return out;
}

/** Texto puro a partir do HTML das notas do Pipedrive. */
export function htmlToText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(div|p|li|h\d)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** Mensagem de WhatsApp da tarefa: tira a instrução para o SDR (antes de "WhatsApp 👇" ou da linha de traços) e troca LEAD pelo primeiro nome. */
export function whatsappMessage(note: string | null | undefined, personName: string | null | undefined): string {
  let t = htmlToText(note);
  const marker = t.search(/--\s*WhatsApp\s*👇|-{6,}/);
  if (marker >= 0) t = t.slice(marker).replace(/^--\s*WhatsApp\s*👇|^-{6,}/, "").trim();
  const nome = primeiroNome(personName);
  if (nome) t = t.replace(/\bLEAD\b/g, nome);
  return t;
}

export function primeiroNome(n: string | null | undefined): string {
  const p = (n ?? "").trim().split(/\s+/)[0] ?? "";
  return p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : "";
}

/** Só dígitos, com DDI 55 quando vier sem. */
export function phoneDigits(phone: string | null | undefined): string {
  let d = (phone ?? "").replace(/\D/g, "");
  if (!d) return "";
  if (d.length <= 11) d = "55" + d.replace(/^0+/, "");
  return d;
}

export function whatsappLink(phone: string | null | undefined, text?: string): string | null {
  const d = phoneDigits(phone);
  if (!d) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}

export type ProgramaEmail = "gmail" | "outlook" | "padrao";

/** Link que abre a tela de novo e-mail já preenchida, no Gmail, no Outlook ou no programa padrão do computador. */
export function emailLink(programa: ProgramaEmail, para: string, assunto = "", corpo = ""): string {
  const e = encodeURIComponent;
  if (programa === "gmail") return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(para)}&su=${e(assunto)}&body=${e(corpo)}`;
  if (programa === "outlook") return `https://outlook.office.com/mail/deeplink/compose?to=${e(para)}&subject=${e(assunto)}&body=${e(corpo)}`;
  const q = [assunto && `subject=${e(assunto)}`, corpo && `body=${e(corpo)}`].filter(Boolean).join("&");
  return `mailto:${para}${q ? `?${q}` : ""}`;
}

export type ActivityBucket = "atrasadas" | "hoje" | "amanha" | "proximas" | "sem_data";
export function activityBucket(a: Pick<CrmActivity, "due_date">, today: string): ActivityBucket {
  if (!a.due_date) return "sem_data";
  if (a.due_date < today) return "atrasadas";
  if (a.due_date === today) return "hoje";
  const t = new Date(today + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + 1);
  if (a.due_date === t.toISOString().slice(0, 10)) return "amanha";
  return "proximas";
}

export type Ordem = "proxima" | "recentes" | "antigos" | "valor" | "titulo" | "parado";
export const ORDENS: { value: Ordem; label: string }[] = [
  { value: "proxima", label: "Próxima atividade" }, { value: "recentes", label: "Criados por último" },
  { value: "antigos", label: "Criados primeiro" }, { value: "valor", label: "Maior valor" },
  { value: "titulo", label: "Título (A a Z)" }, { value: "parado", label: "Mais tempo na etapa" },
];

/** Ordena os cards do funil. Próxima atividade: a mais antiga primeiro (atrasadas no topo), sem atividade no fim. */
export function ordenarCards<T extends Pick<CrmCard, "next_date" | "next_time" | "created_at" | "value" | "title" | "stage_changed_at" | "id">>(cards: T[], ordem: Ordem): T[] {
  const c = [...cards];
  const prox = (x: T) => (x.next_date ? x.next_date + " " + (x.next_time ?? "99") : "9999");
  const cmp: Record<Ordem, (a: T, b: T) => number> = {
    proxima: (a, b) => prox(a).localeCompare(prox(b)) || b.id - a.id,
    recentes: (a, b) => (b.created_at ?? "").localeCompare(a.created_at ?? "") || b.id - a.id,
    antigos: (a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id - b.id,
    valor: (a, b) => (Number(b.value) || 0) - (Number(a.value) || 0),
    titulo: (a, b) => a.title.localeCompare(b.title, "pt-BR"),
    parado: (a, b) => (a.stage_changed_at ?? "").localeCompare(b.stage_changed_at ?? ""),
  };
  return c.sort(cmp[ordem]);
}

export type PeriodoAtividade = "todas" | "vencido" | "hoje" | "amanha" | "esta_semana" | "proxima_semana";
export const PERIODOS: { value: PeriodoAtividade; label: string }[] = [
  { value: "todas", label: "Para fazer" }, { value: "vencido", label: "Vencido" }, { value: "hoje", label: "Hoje" },
  { value: "amanha", label: "Amanhã" }, { value: "esta_semana", label: "Esta semana" }, { value: "proxima_semana", label: "Próxima semana" },
];

function somaDias(dia: string, n: number): string {
  const t = new Date(dia + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

/** A atividade cai no período? Semana de segunda a domingo, como no Pipedrive. */
export function noPeriodo(due: string | null, today: string, p: PeriodoAtividade): boolean {
  if (p === "todas") return true;
  if (!due) return false;
  if (p === "vencido") return due < today;
  if (p === "hoje") return due === today;
  if (p === "amanha") return due === somaDias(today, 1);
  const dow = (new Date(today + "T12:00:00Z").getUTCDay() + 6) % 7; // 0 = segunda
  const seg = somaDias(today, -dow);
  if (p === "esta_semana") return due >= seg && due <= somaDias(seg, 6);
  return due >= somaDias(seg, 7) && due <= somaDias(seg, 13);
}

export const BUCKET_LABEL: Record<ActivityBucket, string> = {
  atrasadas: "Atrasadas", hoje: "Hoje", amanha: "Amanhã", proximas: "Próximas", sem_data: "Sem data",
};

/** Dias parado na etapa. */
export function diasNaEtapa(stageChangedAt: string, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(stageChangedAt).getTime()) / 86400000));
}

/** Soma por etapa para o cabeçalho das colunas do funil. */
export function totaisPorEtapa(cards: Pick<CrmCard, "stage_id" | "value">[]): Map<number, { count: number; value: number }> {
  const m = new Map<number, { count: number; value: number }>();
  for (const c of cards) {
    const t = m.get(c.stage_id) ?? { count: 0, value: 0 };
    t.count += 1;
    t.value += Number(c.value) || 0;
    m.set(c.stage_id, t);
  }
  return m;
}

/** Busca simples por título, pessoa, telefone ou etiqueta. */
export function filtrarCards<T extends Pick<CrmCard, "title" | "person_name" | "person_phone" | "labels">>(cards: T[], busca: string): T[] {
  const q = busca.trim().toLowerCase();
  if (!q) return cards;
  const dq = q.replace(/\D/g, "");
  return cards.filter((c) =>
    c.title.toLowerCase().includes(q) ||
    (c.person_name ?? "").toLowerCase().includes(q) ||
    (dq.length >= 4 && (c.person_phone ?? "").replace(/\D/g, "").includes(dq)) ||
    c.labels.some((l) => l.toLowerCase().includes(q)));
}

/** Descrição legível do gatilho de uma automação. */
export function describeTrigger(t: { event: string; field?: string; to?: string }, fields: Pick<CrmField, "key" | "label">[], stages: Pick<CrmStage, "code" | "name">[]): string {
  const fieldLabel = (f?: string) => {
    if (!f) return "";
    if (f === "stage") return "Etapa";
    if (f === "status") return "Status";
    if (f === "labels") return "Etiquetas";
    return fields.find((x) => "f." + x.key === f)?.label ?? f;
  };
  const toLabel = (f?: string, to?: string) => {
    if (f === "stage") return stages.find((s) => s.code === to)?.name ?? to;
    if (f === "status") return ({ won: "Ganho", lost: "Perdido", open: "Aberto" } as Record<string, string>)[to ?? ""] ?? to;
    return to;
  };
  switch (t.event) {
    case "deal_created": return "Negócio criado";
    case "activity_done": return "Atividade concluída";
    case "activity_created": return "Atividade criada";
    case "deal_updated":
      return t.field === "labels" && t.to ? `Etiqueta ${t.to} adicionada` : `${fieldLabel(t.field)} mudou${t.to ? ` para ${toLabel(t.field, t.to)}` : ""}`;
    default: return t.event;
  }
}

/** Webhooks (chaves de crm_settings) que as automações ligadas usam, com o nome das automações. */
export function webhooksEmUso(automacoes: { name: string; enabled: boolean; actions: unknown }[]): { key: string; label: string }[] {
  const por = new Map<string, string[]>();
  for (const a of automacoes) {
    if (!a.enabled || !Array.isArray(a.actions)) continue;
    for (const act of a.actions as { type?: string; setting?: string }[]) {
      if (act?.type !== "webhook" || !act.setting) continue;
      por.set(act.setting, [...(por.get(act.setting) ?? []), a.name]);
    }
  }
  return [...por].map(([key, nomes]) => ({ key, label: [...new Set(nomes)].join(", ") }));
}

export type ViradaEstado = {
  importado: boolean; conferido: boolean; agendas: number; ramais: number; webhooks: number; webhooksTotal?: number;
  automacoes: boolean; google: boolean; whatsapp: boolean; paineis: boolean; manual: Record<string, boolean>;
};
export type ViradaPasso = { key: string; titulo: string; detalhe: string; auto: boolean; feito: boolean; opcional?: boolean; link?: string };

/** Ordem da virada do Pipedrive para o CRM. Itens automáticos olham o estado real; os manuais vêm do checklist salvo. */
export function viradaPassos(e: ViradaEstado): ViradaPasso[] {
  const m = (key: string, titulo: string, detalhe: string, extra: Partial<ViradaPasso> = {}): ViradaPasso =>
    ({ key, titulo, detalhe, auto: false, feito: !!e.manual[key], ...extra });
  const a = (key: string, titulo: string, detalhe: string, feito: boolean, extra: Partial<ViradaPasso> = {}): ViradaPasso =>
    ({ key, titulo, detalhe, auto: true, feito, ...extra });
  return [
    m("estrutura", "Copiar a estrutura do Pipedrive", "Configurações > Estrutura do Pipedrive > Copiar estrutura.", { link: "/vendas/configuracoes" }),
    m("usuarios", "Criar os usuários", "Em Usuários, com o mesmo e-mail do Pipedrive e a permissão Funil e atividades.", { link: "/admin/users" }),
    a("importado", "Importar o Pipedrive", "Configurações > Importar do Pipedrive.", e.importado, { link: "/vendas/configuracoes" }),
    a("conferido", "Conferência sem diferenças", "Botão Conferir agora, acima.", e.conferido),
    m("campos", "Revisar etapas, campos obrigatórios e automações", "Conferir os campos de cada etapa e as automações combinadas.", { link: "/vendas/automacoes" }),
    a("agendas", "Agendas Google conectadas", `${e.agendas} agenda(s) conectada(s). Cada vendedor conecta a sua em Configurações.`, e.agendas > 0, { opcional: true }),
    a("ramais", "Ramais da API4com salvos", `${e.ramais} ramal(is) salvo(s).`, e.ramais > 0, { opcional: true }),
    m("api4com", "Webhook da API4com cadastrado", "Configurações > Integrações > Cadastrar webhook do CRM. Faça uma ligação de teste.", { opcional: true, link: "/vendas/configuracoes" }),
    ...((e.webhooksTotal ?? 0) > 0
      ? [a("webhooks", "Webhooks preenchidos", `${e.webhooks} de ${e.webhooksTotal} usados pelas automações ligadas.`, e.webhooks >= (e.webhooksTotal ?? 0), { opcional: true, link: "/vendas/configuracoes" })]
      : []),
    m("ultima_importacao", "Última importação", "Logo antes de desligar o Pipedrive, rode Atualizar do Pipedrive de novo."),
    m("pipedrive_off", "Desligar as automações do Pipedrive", "No Pipedrive, desativar as automações que foram recriadas aqui."),
    a("automacoes", "Ligar as automações do CRM", "Configurações > Geral e virada.", e.automacoes, { link: "/vendas/configuracoes" }),
    a("google", "Ligar a sincronização com o Google Agenda", "Configurações > Integrações.", e.google, { opcional: true, link: "/vendas/configuracoes" }),
    a("whatsapp", "Ligar o WhatsApp oficial", "Configurações > Integrações, depois de cadastrar o token e os números.", e.whatsapp, { opcional: true, link: "/vendas/configuracoes" }),
  ];
}

const addDias = (d: string, n: number) => new Date(Date.parse(`${d}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** Período do relatório de pré-vendas a partir de "hoje" em São Paulo. */
export function periodoPreVendas(p: string, hoje: string): { from: string; to: string } {
  switch (p) {
    case "hoje": return { from: hoje, to: hoje };
    case "ontem": return { from: addDias(hoje, -1), to: addDias(hoje, -1) };
    case "30d": return { from: addDias(hoje, -29), to: hoje };
    case "mes": return { from: `${hoje.slice(0, 8)}01`, to: hoje };
    case "mes_passado": {
      const fim = addDias(`${hoje.slice(0, 8)}01`, -1);
      return { from: `${fim.slice(0, 8)}01`, to: fim };
    }
    default: return { from: addDias(hoje, -6), to: hoje };
  }
}

/** "62%" ou "-" quando não há base. */
export function taxa(parte: number, total: number): string {
  return total > 0 ? `${Math.round((parte / total) * 100)}%` : "-";
}

/** Mesma chave de telefone do banco (crm_phone_key): DDD + últimos 8 dígitos. */
export function phoneKey(raw: string | null | undefined): string | null {
  let d = String(raw ?? "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  d = d.replace(/^0+/, "");
  if (d.length < 10) return null;
  return d.slice(0, 2) + d.slice(-8);
}

export type CrmWhatsappMessage = {
  id: number; wamid: string; phone_number_id: string; contact_phone: string; contact_name: string | null; person_id: number | null;
  direction: "in" | "out"; origem: "cliente" | "celular" | "crm" | "automacao"; type: string; body: string | null;
  media_path: string | null; media_mime: string | null; media_name: string | null; status: string | null; error: string | null; sent_at: string; sent_by?: string | null;
};

/** HTML seguro para mostrar anotações: só formatação simples e links http(s). O resto vira texto. */
const TAGS_OK = new Set(["B", "STRONG", "I", "EM", "U", "BR", "P", "DIV", "SPAN", "UL", "OL", "LI", "A", "H1", "H2", "H3", "BLOCKQUOTE"]);
export function sanitizeHtml(html: string | null | undefined): string {
  if (!html) return "";
  if (!/<[a-z][\s\S]*>/i.test(html)) return html.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");
  const doc = new DOMParser().parseFromString(`<div>${html}</div>`, "text/html");
  const limpar = (el: Element) => {
    for (const filho of [...el.children]) {
      if (!TAGS_OK.has(filho.tagName)) {
        if (["SCRIPT", "STYLE", "IFRAME", "OBJECT", "EMBED"].includes(filho.tagName)) { filho.remove(); continue; }
        limpar(filho);
        filho.replaceWith(...[...filho.childNodes]);
        continue;
      }
      const href = filho.tagName === "A" ? filho.getAttribute("href") ?? "" : "";
      for (const at of [...filho.attributes]) filho.removeAttribute(at.name);
      if (filho.tagName === "A" && /^https?:\/\//i.test(href)) {
        filho.setAttribute("href", href);
        filho.setAttribute("target", "_blank");
        filho.setAttribute("rel", "noreferrer noopener");
      }
      limpar(filho);
    }
  };
  const raiz = doc.body.firstElementChild!;
  limpar(raiz);
  return raiz.innerHTML;
}

/** Tempo (em dias inteiros) que o negócio passou em cada etapa, a partir do histórico de mudanças de etapa. */
export function diasPorEtapa(
  events: Pick<CrmEvent, "kind" | "from_value" | "to_value" | "created_at">[],
  deal: { stage_id: number; created_at: string; stage_changed_at: string | null; status: string; won_at?: string | null; lost_at?: string | null },
  agora = Date.now(),
): Record<number, number> {
  const trocas = events.filter((e) => e.kind === "stage" && e.to_value).sort((a, b) => a.created_at.localeCompare(b.created_at));
  const fim = deal.status === "won" && deal.won_at ? new Date(deal.won_at).getTime() : deal.status === "lost" && deal.lost_at ? new Date(deal.lost_at).getTime() : agora;
  const ms: Record<number, number> = {};
  const somar = (stage: number, de: number, ate: number) => { if (stage && ate > de) ms[stage] = (ms[stage] ?? 0) + (ate - de); };
  if (!trocas.length) {
    somar(deal.stage_id, new Date(deal.stage_changed_at ?? deal.created_at).getTime(), fim);
  } else {
    const primeira = trocas[0];
    if (primeira.from_value) somar(Number(primeira.from_value), new Date(deal.created_at).getTime(), new Date(primeira.created_at).getTime());
    trocas.forEach((t, i) => {
      const ate = i + 1 < trocas.length ? new Date(trocas[i + 1].created_at).getTime() : fim;
      somar(Number(t.to_value), new Date(t.created_at).getTime(), ate);
    });
  }
  return Object.fromEntries(Object.entries(ms).map(([k, v]) => [Number(k), Math.floor(v / 86_400_000)]));
}

/** Os 7 dias (segunda a domingo) da semana que contém o dia, em AAAA-MM-DD. */
export function diasDaSemana(dia: string): string[] {
  const dow = (new Date(dia + "T12:00:00Z").getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => somaDias(dia, i - dow));
}
export const somarDiasISO = (dia: string, n: number) => somaDias(dia, n);

/**
 * Distribui as atividades com horário de um dia em colunas, para as que se sobrepõem ficarem lado a lado.
 * Devolve início e fim em minutos, a coluna e o total de colunas do grupo.
 */
export function colunasDoDia<T extends { id: number; due_time: string | null; duration_min: number | null }>(itens: T[], duracaoPadrao = 30) {
  const ev = itens.filter((i) => i.due_time).map((i) => {
    const [h, m] = i.due_time!.split(":").map(Number);
    const ini = h * 60 + (m || 0);
    return { item: i, ini, fim: ini + Math.max(15, i.duration_min || duracaoPadrao), col: 0, cols: 1 };
  }).sort((a, b) => a.ini - b.ini || b.fim - a.fim);
  let grupo: typeof ev = [];
  let fimGrupo = -1;
  const fechar = () => { const n = Math.max(0, ...grupo.map((g) => g.col)) + 1; for (const g of grupo) g.cols = n; };
  for (const e of ev) {
    if (e.ini >= fimGrupo && grupo.length) { fechar(); grupo = []; }
    const ocupadas = new Set(grupo.filter((g) => g.fim > e.ini).map((g) => g.col));
    let c = 0;
    while (ocupadas.has(c)) c++;
    e.col = c;
    grupo.push(e);
    fimGrupo = Math.max(fimGrupo, e.fim);
  }
  if (grupo.length) fechar();
  return ev;
}

/** Colunas da lista do funil: as padrão e uma por campo personalizado ativo, como no Pipedrive. */
export type ColunaFunil = { key: string; label: string; alinhar?: "direita"; fixa?: boolean };
export const COLUNAS_PADRAO: ColunaFunil[] = [
  { key: "titulo", label: "Negócio", fixa: true },
  { key: "pessoa", label: "Pessoa" },
  { key: "telefone", label: "Telefone" },
  { key: "etapa", label: "Etapa" },
  { key: "valor", label: "Valor", alinhar: "direita" },
  { key: "proprietario", label: "Proprietário" },
  { key: "etiquetas", label: "Etiquetas" },
  { key: "proxima", label: "Próxima atividade" },
  { key: "na_etapa", label: "Dias na etapa" },
  { key: "criado", label: "Criado em" },
  { key: "atualizado", label: "Atualizado em" },
  { key: "fechado", label: "Ganho ou perdido em" },
  { key: "motivo", label: "Motivo da perda" },
];
export const COLUNAS_INICIAIS = ["titulo", "pessoa", "etapa", "valor", "proxima", "na_etapa", "proprietario"];

export function colunasDisponiveis(fields: CrmField[]): ColunaFunil[] {
  return [
    ...COLUNAS_PADRAO,
    ...fields.filter((f) => f.active && !f.system).map((f) => ({ key: `campo:${f.key}`, label: f.label, alinhar: f.type === "money" || f.type === "number" ? "direita" as const : undefined })),
  ];
}

/** Mantém a escolha salva válida: tira colunas que deixaram de existir e garante o título na frente. */
export function normalizarColunas(escolhidas: string[], disponiveis: ColunaFunil[]): string[] {
  const ok = new Set(disponiveis.map((c) => c.key));
  const lista = escolhidas.filter((k, i) => ok.has(k) && escolhidas.indexOf(k) === i && k !== "titulo");
  return ["titulo", ...lista];
}

/** Valor usado para ordenar uma coluna (número, texto ou data ISO). Vazio vai sempre para o fim. */
export function valorOrdenacao(c: CrmCard, key: string, ctx: { etapa: (id: number) => CrmStage | undefined; dono: (id: string | null) => string | null; agora?: Date }): string | number | null {
  switch (key) {
    case "titulo": return c.title.toLowerCase();
    case "pessoa": return c.person_name?.toLowerCase() ?? null;
    case "telefone": return c.person_phone ?? null;
    case "etapa": return ctx.etapa(c.stage_id)?.position ?? null;
    case "valor": return Number(c.value) || 0;
    case "proprietario": return ctx.dono(c.owner_id)?.toLowerCase() ?? null;
    case "etiquetas": return c.labels.join(", ").toLowerCase() || null;
    case "proxima": return c.next_date ? `${c.next_date} ${c.next_time ?? ""}` : null;
    case "na_etapa": return diasNaEtapa(c.stage_changed_at, ctx.agora);
    case "criado": return c.created_at || null;
    case "atualizado": return c.updated_at || null;
    case "fechado": return c.won_at ?? c.lost_at ?? null;
    case "motivo": return c.lost_reason?.toLowerCase() ?? null;
  }
  if (key.startsWith("campo:")) {
    const v = c.fields?.[key.slice(6)];
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return v;
    const n = Number(v);
    return typeof v === "string" && v.trim() !== "" && !Number.isNaN(n) ? n : String(Array.isArray(v) ? v.join(", ") : v).toLowerCase();
  }
  return null;
}

export function ordenarPorColuna(cards: CrmCard[], key: string, dir: "asc" | "desc", ctx: Parameters<typeof valorOrdenacao>[2]): CrmCard[] {
  const comValor = cards.map((c) => ({ c, v: valorOrdenacao(c, key, ctx) }));
  comValor.sort((a, b) => {
    if (a.v === null && b.v === null) return 0;
    if (a.v === null) return 1;
    if (b.v === null) return -1;
    const r = typeof a.v === "number" && typeof b.v === "number" ? a.v - b.v : String(a.v).localeCompare(String(b.v), "pt-BR", { numeric: true });
    return dir === "asc" ? r : -r;
  });
  return comValor.map((x) => x.c);
}

/** Chave de um campo novo a partir do nome: minúsculas, sem acento, com sufixo se já existir. */
export function chaveCampo(label: string, existentes: string[]): string {
  const base = label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "campo";
  const usados = new Set(existentes);
  if (!usados.has(base)) return base;
  let i = 2;
  while (usados.has(`${base}_${i}`)) i++;
  return `${base}_${i}`;
}

type CampoOrdem = Pick<CrmField, "key" | "group_name" | "position">;
/** Posições novas (10, 20, 30...) para a lista na ordem dada; devolve só o que mudou. */
function renumerar(lista: CampoOrdem[], antes: CampoOrdem[]): { key: string; position: number; group_name: string }[] {
  const velho = new Map(antes.map((f) => [f.key, f]));
  return lista.map((f, i) => ({ key: f.key, position: (i + 1) * 10, group_name: f.group_name }))
    .filter((f) => { const v = velho.get(f.key); return !v || v.position !== f.position || v.group_name !== f.group_name; });
}
const ordenados = (fs: CampoOrdem[]) => [...fs].sort((a, b) => a.position - b.position || a.key.localeCompare(b.key));

/** Sobe ou desce um campo dentro do seu grupo. */
export function moverCampo(fields: CampoOrdem[], key: string, dir: -1 | 1) {
  const lista = ordenados(fields);
  const i = lista.findIndex((f) => f.key === key);
  if (i < 0) return [];
  const grupo = lista[i].group_name;
  let j = i + dir;
  while (j >= 0 && j < lista.length && lista[j].group_name !== grupo) j += dir;
  if (j < 0 || j >= lista.length) return [];
  const n = [...lista];
  [n[i], n[j]] = [n[j], n[i]];
  return renumerar(n, lista);
}

/** Leva o campo para o fim de outro grupo (ou de um grupo novo, que vai para o fim). */
export function trocarGrupo(fields: CampoOrdem[], key: string, grupo: string) {
  const lista = ordenados(fields);
  const campo = lista.find((f) => f.key === key);
  if (!campo || campo.group_name === grupo) return [];
  const resto = lista.filter((f) => f.key !== key);
  let ultimo = -1;
  resto.forEach((f, i) => { if (f.group_name === grupo) ultimo = i; });
  const novo = { ...campo, group_name: grupo };
  const n = ultimo < 0 ? [...resto, novo] : [...resto.slice(0, ultimo + 1), novo, ...resto.slice(ultimo + 1)];
  return renumerar(n, lista);
}

/** Sobe ou desce um grupo inteiro, mantendo a ordem dos campos dentro dele. */
export function moverGrupo(fields: CampoOrdem[], grupo: string, dir: -1 | 1) {
  const lista = ordenados(fields);
  const grupos: string[] = [];
  for (const f of lista) if (!grupos.includes(f.group_name)) grupos.push(f.group_name);
  const i = grupos.indexOf(grupo);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= grupos.length) return [];
  [grupos[i], grupos[j]] = [grupos[j], grupos[i]];
  return renumerar(grupos.flatMap((g) => lista.filter((f) => f.group_name === g)), lista);
}
