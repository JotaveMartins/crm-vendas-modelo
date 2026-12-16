// Filtros do funil, no modelo do Pipedrive: "todas estas condições" (E) e "qualquer destas condições" (OU).
// Funções puras, testadas em src/test/crmFiltros.test.ts.
import { isEmpty, type CrmCard, type CrmField, type CrmFieldType } from "@/lib/crm";

export type FiltroOp =
  | "eq" | "neq" | "contains" | "not_contains"
  | "gt" | "gte" | "lt" | "lte"
  | "in" | "not_in" | "has_any" | "has_none"
  | "before" | "after" | "last_days" | "next_days"
  | "empty" | "not_empty";

export type FiltroCondicao = { campo: string; op: FiltroOp; valor?: unknown };
export type FiltroRegras = { todas: FiltroCondicao[]; qualquer: FiltroCondicao[] };
export type FiltroSalvo = FiltroRegras & {
  id: string; nome: string; fixado: boolean; compartilhado: boolean; owner_id: string | null; position: number;
};

/** Tipo do valor para escolher operadores e o campo de entrada. "lista" = escolhe um (etapa, dono, status); "etiquetas" = vários por negócio. */
export type FiltroTipo = "texto" | "numero" | "data" | "hora" | "lista" | "etiquetas";

export type FiltroCampo = { campo: string; label: string; grupo: string; tipo: FiltroTipo; opcoes?: { value: string; label: string }[] };

export const OPS: Record<FiltroTipo, { op: FiltroOp; label: string }[]> = {
  texto: [
    { op: "contains", label: "contém" }, { op: "not_contains", label: "não contém" },
    { op: "eq", label: "é igual a" }, { op: "neq", label: "é diferente de" },
    { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" },
  ],
  numero: [
    { op: "eq", label: "=" }, { op: "neq", label: "≠" }, { op: "gt", label: ">" }, { op: "gte", label: "≥" },
    { op: "lt", label: "<" }, { op: "lte", label: "≤" }, { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" },
  ],
  data: [
    { op: "eq", label: "é em" }, { op: "before", label: "antes de" }, { op: "after", label: "depois de" },
    { op: "last_days", label: "nos últimos (dias)" }, { op: "next_days", label: "nos próximos (dias)" },
    { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" },
  ],
  hora: [{ op: "eq", label: "é" }, { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" }],
  lista: [
    { op: "in", label: "é um de" }, { op: "not_in", label: "não é nenhum de" },
    { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" },
  ],
  etiquetas: [
    { op: "has_any", label: "tem alguma de" }, { op: "has_none", label: "não tem nenhuma de" },
    { op: "empty", label: "está vazio" }, { op: "not_empty", label: "não está vazio" },
  ],
};

export const semValor = (op: FiltroOp) => op === "empty" || op === "not_empty";
export const valorEmLista = (op: FiltroOp) => op === "in" || op === "not_in" || op === "has_any" || op === "has_none";

const tipoDoCampo = (t: CrmFieldType): FiltroTipo =>
  t === "number" || t === "money" ? "numero" : t === "date" ? "data" : t === "time" ? "hora" : t === "select" ? "lista" : t === "multiselect" ? "etiquetas" : "texto";

/** Campos que dá para usar em condição: os do negócio e todos os personalizados ativos. */
export function camposDeFiltro(ctx: {
  fields: Pick<CrmField, "key" | "label" | "type" | "options" | "group_name" | "active">[];
  labels: { name: string }[]; stages: { id: number; name: string }[]; team: { id: string; full_name: string | null }[]; lostReasons: string[];
}): FiltroCampo[] {
  const base: FiltroCampo[] = [
    { campo: "title", label: "Título", grupo: "Negócio", tipo: "texto" },
    { campo: "person_name", label: "Pessoa", grupo: "Negócio", tipo: "texto" },
    { campo: "person_phone", label: "Telefone", grupo: "Negócio", tipo: "texto" },
    { campo: "labels", label: "Etiqueta", grupo: "Negócio", tipo: "etiquetas", opcoes: ctx.labels.map((l) => ({ value: l.name, label: l.name })) },
    { campo: "stage_id", label: "Etapa", grupo: "Negócio", tipo: "lista", opcoes: ctx.stages.map((s) => ({ value: String(s.id), label: s.name })) },
    { campo: "owner_id", label: "Proprietário", grupo: "Negócio", tipo: "lista", opcoes: ctx.team.map((u) => ({ value: u.id, label: u.full_name ?? "Sem nome" })) },
    { campo: "status", label: "Status", grupo: "Negócio", tipo: "lista", opcoes: [{ value: "open", label: "Aberto" }, { value: "won", label: "Ganho" }, { value: "lost", label: "Perdido" }] },
    { campo: "lost_reason", label: "Motivo da perda", grupo: "Negócio", tipo: "lista", opcoes: ctx.lostReasons.map((r) => ({ value: r, label: r })) },
    { campo: "value", label: "Valor", grupo: "Negócio", tipo: "numero" },
    { campo: "created_at", label: "Criado em", grupo: "Negócio", tipo: "data" },
    { campo: "stage_changed_at", label: "Entrou na etapa atual em", grupo: "Negócio", tipo: "data" },
    { campo: "won_at", label: "Ganho em", grupo: "Negócio", tipo: "data" },
    { campo: "lost_at", label: "Perdido em", grupo: "Negócio", tipo: "data" },
    { campo: "next_date", label: "Próxima atividade", grupo: "Atividades", tipo: "data" },
    { campo: "open_activities", label: "Atividades em aberto", grupo: "Atividades", tipo: "numero" },
    { campo: "overdue", label: "Atividade atrasada", grupo: "Atividades", tipo: "lista", opcoes: [{ value: "true", label: "Sim" }, { value: "false", label: "Não" }] },
  ];
  const custom = ctx.fields.filter((f) => f.active).map((f): FiltroCampo => {
    const tipo = tipoDoCampo(f.type);
    return { campo: `f.${f.key}`, label: f.label, grupo: f.group_name, tipo, opcoes: tipo === "lista" || tipo === "etiquetas" ? f.options.map((o) => ({ value: o, label: o })) : undefined };
  });
  return [...base, ...custom];
}

const valorDoCard = (card: CrmCard, campo: string): unknown =>
  campo.startsWith("f.") ? card.fields?.[campo.slice(2)] : (card as unknown as Record<string, unknown>)[campo];

const comoLista = (v: unknown): string[] => (Array.isArray(v) ? v.map(String) : isEmpty(v) ? [] : [String(v)]);
const norm = (v: unknown) => String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Data "AAAA-MM-DD" somando dias a hoje (fuso de São Paulo, vindo de quem chama). */
export function somarDias(hoje: string, dias: number): string {
  const d = new Date(`${hoje}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Uma condição vale para o card? `hoje` em "AAAA-MM-DD" para as condições relativas. */
export function condicaoVale(card: CrmCard, c: FiltroCondicao, tipo: FiltroTipo, hoje: string): boolean {
  const v = valorDoCard(card, c.campo);
  const vazio = isEmpty(v) || (c.campo === "value" && !Number(v));
  if (c.op === "empty") return vazio;
  if (c.op === "not_empty") return !vazio;
  const alvo = c.valor;
  switch (tipo) {
    case "texto": {
      const a = norm(v), b = norm(alvo);
      if (c.op === "contains") return a.includes(b);
      if (c.op === "not_contains") return !a.includes(b);
      if (c.op === "eq") return a === b;
      if (c.op === "neq") return a !== b;
      return false;
    }
    case "numero": {
      if (vazio && c.op !== "neq") return false;
      const a = Number(v) || 0, b = Number(alvo);
      if (!Number.isFinite(b)) return false;
      return c.op === "eq" ? a === b : c.op === "neq" ? a !== b : c.op === "gt" ? a > b : c.op === "gte" ? a >= b : c.op === "lt" ? a < b : c.op === "lte" ? a <= b : false;
    }
    case "data": {
      if (vazio) return false;
      const a = String(v).slice(0, 10);
      if (c.op === "last_days" || c.op === "next_days") {
        const n = Math.max(0, Number(alvo) || 0);
        return c.op === "last_days" ? a >= somarDias(hoje, -n) && a <= hoje : a >= hoje && a <= somarDias(hoje, n);
      }
      const b = String(alvo ?? "").slice(0, 10);
      if (!b) return false;
      return c.op === "eq" ? a === b : c.op === "before" ? a < b : c.op === "after" ? a > b : false;
    }
    case "hora":
      return c.op === "eq" ? String(v).slice(0, 5) === String(alvo ?? "").slice(0, 5) : false;
    case "lista":
    case "etiquetas": {
      const tem = comoLista(v).map(norm);
      const quer = comoLista(alvo).map(norm);
      if (!quer.length) return true;
      const algum = tem.some((x) => quer.includes(x));
      return c.op === "in" || c.op === "has_any" ? algum : c.op === "not_in" || c.op === "has_none" ? !algum : false;
    }
  }
}

/** Condição completa o bastante para valer (sem valor, é ignorada enquanto a pessoa monta o filtro). */
export function condicaoPronta(c: FiltroCondicao): boolean {
  if (!c.campo) return false;
  if (semValor(c.op)) return true;
  return valorEmLista(c.op) ? comoLista(c.valor).length > 0 : !isEmpty(c.valor);
}

/** Aplica as regras: todas as condições E, e pelo menos uma das condições OU (se houver). */
export function aplicarFiltro<T extends CrmCard>(cards: T[], regras: FiltroRegras | null | undefined, campos: FiltroCampo[], hoje: string): T[] {
  if (!regras) return cards;
  const tipo = new Map(campos.map((c) => [c.campo, c.tipo]));
  const e = regras.todas.filter((c) => condicaoPronta(c) && tipo.has(c.campo));
  const ou = regras.qualquer.filter((c) => condicaoPronta(c) && tipo.has(c.campo));
  if (!e.length && !ou.length) return cards;
  return cards.filter((card) =>
    e.every((c) => condicaoVale(card, c, tipo.get(c.campo)!, hoje)) && (!ou.length || ou.some((c) => condicaoVale(card, c, tipo.get(c.campo)!, hoje))));
}

/** O filtro olha o status? Então o funil precisa carregar abertos, ganhos e perdidos. */
export const filtraStatus = (r: FiltroRegras | null | undefined) => !!r && [...r.todas, ...r.qualquer].some((c) => c.campo === "status" && condicaoPronta(c));

export const totalCondicoes = (r: FiltroRegras | null | undefined) => (r ? [...r.todas, ...r.qualquer].filter(condicaoPronta).length : 0);
