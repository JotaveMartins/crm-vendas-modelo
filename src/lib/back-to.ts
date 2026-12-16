// Lembra de onde a pessoa entrou num projeto, para o botão "voltar" levar de volta para lá.
const KEY = "op:projeto:voltar";
const PROJECT = /^\/operacao\/clientes\/[^/]+/;

const LABELS: [RegExp, string][] = [
  [/^\/operacao\/projetos/, "Projetos"],
  [/^\/operacao\/tarefas/, "Minhas tarefas"],
  [/^\/operacao\/landing-pages/, "Landing pages"],
  [/^\/operacao\/consultorias/, "Consultorias"],
  [/^\/operacao\/empresas/, "Gestão de Empresas"],
  [/^\/operacao\/?$/, "Dashboard"],
  [/^\/gestao\/risco/, "Risco de churn"],
  [/^\/gestao/, "Cockpit"],
  [/^\/financeiro/, "Contratos e cobrança"],
];

export type BackTo = { path: string; label: string };
const DEFAULT: BackTo = { path: "/operacao/projetos", label: "Projetos" };

export const isProjectPath = (p: string) => PROJECT.test(p);

/** Chamado a cada troca de rota: guarda a última tela fora do projeto quando se entra num projeto. */
export function rememberOrigin(prevPath: string | null, prevFull: string | null, nextPath: string) {
  if (!prevPath || !prevFull || !isProjectPath(nextPath) || isProjectPath(prevPath)) return;
  const hit = LABELS.find(([re]) => re.test(prevPath));
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ path: prevFull, label: hit?.[1] ?? "Voltar" }));
  } catch {
    /* sem sessionStorage: usa o padrão */
  }
}

export function backTo(): BackTo {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (v && typeof v.path === "string" && v.path.startsWith("/") && !isProjectPath(v.path.split("?")[0])) return { path: v.path, label: String(v.label ?? "Voltar") };
  } catch {
    /* valor inválido */
  }
  return DEFAULT;
}
