// Configurador: lê a estrutura do Pipedrive (funis, etapas, campos, etiquetas e motivos de perda)
// e monta o que o CRM precisa gravar. Funções puras, testadas em src/test/crm-estrutura.test.ts.

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Raw = Record<string, any>;

export type PipelinePlan = { pipedrive_id: number; name: string; position: number; active: boolean };
export type StagePlan = {
  pipedrive_id: number;
  pipeline_pipedrive_id: number;
  name: string;
  code: string;
  position: number;
  probability: number;
  rotten_days: number | null;
};
export type FieldPlan = {
  key: string;
  label: string;
  type: string;
  options: string[];
  group_name: string;
  position: number;
  pipedrive_key: string;
  pipedrive_type: string;
};
export type LabelPlan = { name: string; color: string; position: number; pipedrive_id: number | null };
export type EstruturaPlan = {
  pipelines: PipelinePlan[];
  stages: StagePlan[];
  fields: FieldPlan[];
  labels: LabelPlan[];
  lost_reasons: string[];
  ignorados: { campo: string; motivo: string }[];
};

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "a", "o", "em", "para", "com", "no", "na"]);

/** Tira acentos e símbolos: "Reunião Agendada" -> "reuniao agendada". */
export function semAcento(s: string): string {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

/**
 * Código curto de cada etapa, a partir das iniciais do nome ("Reunião Agendada" -> "RA", "Entrada" -> "E").
 * É ele que grava a data "Entrou em" (campo entrou_em_<código>) e que as automações usam. Códigos repetidos ganham número.
 */
export function codigosDasEtapas(nomes: string[]): string[] {
  const usados = new Set<string>();
  return nomes.map((nome) => {
    const palavras = semAcento(nome).split(" ").filter((p) => p && !STOP.has(p));
    let base = palavras.map((p) => (/^\d+$/.test(p) ? p : p[0])).join("").toUpperCase().slice(0, 4);
    if (!base) base = "ET";
    let code = base;
    for (let i = 2; usados.has(code); i++) code = `${base}${i}`;
    usados.add(code);
    return code;
  });
}

// Chaves que o CRM já usa para colunas do negócio e não podem virar campo personalizado.
const RESERVADAS = new Set(["value", "person", "title", "stage", "stage_name", "status", "labels", "owner", "pipeline", "id"]);

/** "Data da reunião" -> "data_reuniao". Únicas, até 40 caracteres, sem colidir com as reservadas. */
export function chavesDosCampos(rotulos: string[], jaUsadas: string[] = []): string[] {
  const usadas = new Set([...RESERVADAS, ...jaUsadas]);
  return rotulos.map((r) => {
    let base = semAcento(r).split(" ").filter((p) => p && !STOP.has(p)).join("_").slice(0, 40).replace(/_+$/, "");
    if (!base) base = "campo";
    if (/^\d/.test(base)) base = `c_${base}`;
    if (base.startsWith("entrou_em_")) base = `campo_${base}`;
    let key = base;
    for (let i = 2; usadas.has(key); i++) key = `${base}_${i}`;
    usadas.add(key);
    return key;
  });
}

/** pipedrive_key do campo "Empresa" (nome da organização do negócio). */
export const CAMPO_ORG = "org_id";

/** Tipo do campo no Pipedrive -> tipo no CRM. null = não dá para levar. */
export function tipoDoCampo(t: string): string | null {
  switch (t) {
    case "varchar":
    case "varchar_auto":
    case "address":
    case "people":
    case "org":
    case "daterange":
    case "timerange":
      return "text";
    case "text":
      return "textarea";
    case "double":
    case "int":
      return "number";
    case "monetary":
      return "money";
    case "date":
      return "date";
    case "time":
      return "time";
    case "enum":
    case "status":
    case "user":
      return "select";
    case "set":
      return "multiselect";
    case "phone":
      return "phone";
    default:
      return null;
  }
}

/** Campo personalizado do Pipedrive: chave com hash de 40 caracteres. */
export const ehCampoPersonalizado = (f: Raw) => typeof f?.key === "string" && /^[0-9a-f]{40}$/.test(f.key);

const CORES = ["green", "blue", "red", "yellow", "purple", "gray", "dark-gray", "pink", "orange"];
const cor = (c: unknown) => {
  const k = String(c ?? "").toLowerCase();
  return CORES.includes(k) ? k : "gray";
};

/**
 * Monta o plano a partir das respostas cruas da API do Pipedrive.
 * camposExistentes: chaves de campo e pipedrive_key que já estão no CRM (para reaproveitar a chave numa segunda rodada).
 */
export function planejarEstrutura(
  input: { pipelines: Raw[]; stages: Raw[]; dealFields: Raw[]; users?: Raw[] },
  camposExistentes: { key: string; pipedrive_key: string | null }[] = [],
): EstruturaPlan {
  const pipelines = [...input.pipelines]
    .sort((a, b) => (a.order_nr ?? 0) - (b.order_nr ?? 0) || a.id - b.id)
    .map((p, i) => ({ pipedrive_id: Number(p.id), name: String(p.name ?? `Funil ${i + 1}`).trim(), position: i + 1, active: p.active !== false }));

  const ordemFunil = new Map(pipelines.map((p) => [p.pipedrive_id, p.position]));
  const etapas = [...input.stages]
    .filter((s) => ordemFunil.has(Number(s.pipeline_id)) && s.active_flag !== false)
    .sort((a, b) => (ordemFunil.get(Number(a.pipeline_id))! - ordemFunil.get(Number(b.pipeline_id))!) || (a.order_nr ?? 0) - (b.order_nr ?? 0) || a.id - b.id);
  const codigos = codigosDasEtapas(etapas.map((s) => String(s.name ?? "")));
  const stages = etapas.map((s, i) => ({
    pipedrive_id: Number(s.id),
    pipeline_pipedrive_id: Number(s.pipeline_id),
    name: String(s.name ?? "").trim() || `Etapa ${i + 1}`,
    code: codigos[i],
    position: (s.order_nr ?? i) + 0,
    probability: Number.isFinite(Number(s.deal_probability)) ? Number(s.deal_probability) : 100,
    rotten_days: s.rotten_flag && Number(s.rotten_days) > 0 ? Number(s.rotten_days) : null,
  }));

  const ignorados: { campo: string; motivo: string }[] = [];
  const porHash = new Map(camposExistentes.filter((c) => c.pipedrive_key).map((c) => [c.pipedrive_key!, c.key]));
  const personalizados = input.dealFields.filter(ehCampoPersonalizado);
  const levar = personalizados.filter((f) => {
    const t = tipoDoCampo(String(f.field_type));
    if (!t) ignorados.push({ campo: String(f.name), motivo: `tipo ${f.field_type} não existe no CRM` });
    return !!t;
  });
  const novos = levar.filter((f) => !porHash.has(f.key));
  const chavesNovas = chavesDosCampos(novos.map((f) => String(f.name)), camposExistentes.map((c) => c.key));
  const chave = new Map(novos.map((f, i) => [f.key, chavesNovas[i]]));
  const nomesUsuarios = (input.users ?? []).filter((u) => u.active_flag !== false).map((u) => String(u.name));
  const fields = levar.map((f, i) => {
    const pdType = String(f.field_type);
    const opts = pdType === "user"
      ? nomesUsuarios
      : Array.isArray(f.options) ? f.options.map((o: Raw) => String(o.label)).filter(Boolean) : [];
    return {
      key: porHash.get(f.key) ?? chave.get(f.key)!,
      label: String(f.name).trim(),
      type: tipoDoCampo(pdType)!,
      options: opts,
      group_name: "Campos do Pipedrive",
      position: 100 + i,
      pipedrive_key: String(f.key),
      pipedrive_type: pdType,
    };
  });

  // Organização do Pipedrive vira um campo de texto "Empresa" no negócio (o CRM não tem organizações).
  const temOrg = input.dealFields.some((f) => f.key === "org_id");
  const jaTemEmpresa = camposExistentes.some((c) => c.pipedrive_key === CAMPO_ORG);
  if (temOrg) {
    const usadas = [...camposExistentes.map((c) => c.key), ...fields.map((f) => f.key)];
    fields.unshift({
      key: jaTemEmpresa ? camposExistentes.find((c) => c.pipedrive_key === CAMPO_ORG)!.key : chavesDosCampos(["Empresa"], usadas)[0],
      label: "Empresa",
      type: "text",
      options: [],
      group_name: "Campos do Pipedrive",
      position: 99,
      pipedrive_key: CAMPO_ORG,
      pipedrive_type: "org",
    });
  }

  const campoEtiqueta = input.dealFields.find((f) => f.key === "label");
  const labels = ((campoEtiqueta?.options ?? []) as Raw[]).map((o, i) => ({
    name: String(o.label).trim(),
    color: cor(o.color),
    position: i + 1,
    pipedrive_id: Number.isFinite(Number(o.id)) ? Number(o.id) : null,
  })).filter((l) => l.name);

  const campoMotivo = input.dealFields.find((f) => f.key === "lost_reason");
  const lost_reasons = ((campoMotivo?.options ?? []) as Raw[]).map((o) => String(o.label).trim()).filter(Boolean);

  return { pipelines, stages, fields, labels, lost_reasons, ignorados };
}

/** Resumo em português para a tela do configurador. */
export function resumoDoPlano(p: EstruturaPlan): string[] {
  const linhas = [
    `${p.pipelines.length} funil(is): ${p.pipelines.map((f) => f.name).join(", ") || "nenhum"}`,
    ...p.pipelines.map((f) => `  ${f.name}: ${p.stages.filter((s) => s.pipeline_pipedrive_id === f.pipedrive_id).map((s) => `${s.name} (${s.code})`).join(" > ")}`),
    `${p.fields.length} campo(s) personalizado(s)`,
    `${p.labels.length} etiqueta(s)`,
    `${p.lost_reasons.length} motivo(s) de perda cadastrados`,
  ];
  for (const i of p.ignorados) linhas.push(`Fica de fora: ${i.campo} (${i.motivo})`);
  return linhas;
}
