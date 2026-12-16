import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronDown, ChevronUp, Clock, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  COLUNAS_INICIAIS, LABEL_BAR, colunasDisponiveis, diasNaEtapa, fieldText, formatDateBR, formatMoney, iniciais, normalizarColunas, ordenarPorColuna,
  type ColunaFunil, type CrmCard, type CrmField, type CrmLabel, type CrmStage,
} from "@/lib/crm";

const POR_PAGINA = 200;
const CHAVE = "crm.funil.colunas";
const CHAVE_ORDEM = "crm.funil.lista.ordem";

function lerLocal<T>(chave: string, padrao: T): T {
  try { const v = localStorage.getItem(chave); return v ? (JSON.parse(v) as T) : padrao; } catch { return padrao; }
}

/** Visão em lista do funil: colunas escolhidas na engrenagem (padrão e personalizadas), ordenação pelo cabeçalho. */
export function FunilLista({ cards, stages, fields, labels, today, selecao, alternar, setSelecao, userName, onAbrir, onAgendar }: {
  cards: CrmCard[]; stages: CrmStage[]; fields: CrmField[]; labels: CrmLabel[]; today: string;
  selecao: Set<number> | null; alternar: (id: number) => void; setSelecao: (s: Set<number>) => void;
  userName: (id: string | null) => string | null; onAbrir: (id: number) => void; onAgendar: (c: CrmCard) => void;
}) {
  const [limite, setLimite] = useState(POR_PAGINA);
  const disponiveis = useMemo(() => colunasDisponiveis(fields), [fields]);
  const [escolhidas, setEscolhidas] = useState<string[]>(() => lerLocal(CHAVE, COLUNAS_INICIAIS));
  const [ordem, setOrdem] = useState<{ key: string; dir: "asc" | "desc" } | null>(() => lerLocal(CHAVE_ORDEM, null));
  useEffect(() => { localStorage.setItem(CHAVE, JSON.stringify(escolhidas)); }, [escolhidas]);
  useEffect(() => { localStorage.setItem(CHAVE_ORDEM, JSON.stringify(ordem)); }, [ordem]);

  const colunas = useMemo(() => {
    const keys = normalizarColunas(escolhidas, disponiveis);
    return keys.map((k) => disponiveis.find((c) => c.key === k)!).filter(Boolean);
  }, [escolhidas, disponiveis]);
  const etapa = (id: number) => stages.find((s) => s.id === id);
  const linhas = useMemo(
    () => (ordem ? ordenarPorColuna(cards, ordem.key, ordem.dir, { etapa: (id) => stages.find((s) => s.id === id), dono: userName }) : cards),
    [cards, ordem, stages, userName],
  );
  const clicarCabecalho = (key: string) => setOrdem((o) => (o?.key !== key ? { key, dir: "asc" } : o.dir === "asc" ? { key, dir: "desc" } : null));
  const todos = cards.length > 0 && !!selecao && cards.every((c) => selecao.has(c.id));

  const celula = (c: CrmCard, col: ColunaFunil) => {
    const st = etapa(c.stage_id);
    switch (col.key) {
      case "titulo": return <span className="font-medium text-slate-100">{c.title}</span>;
      case "pessoa": return c.person_name ?? "";
      case "telefone": return c.person_phone ?? "";
      case "etapa": return st?.name ?? "";
      case "valor": return <span className="text-slate-200">{formatMoney(c.value)}</span>;
      case "proprietario": {
        const dono = userName(c.owner_id);
        return dono ? <span className="inline-flex items-center gap-1.5"><span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-600 text-[9px] font-semibold text-white">{iniciais(dono)}</span>{dono.split(" ")[0]}</span> : "";
      }
      case "etiquetas": return (
        <span className="flex flex-wrap gap-1">
          {c.labels.map((l) => (
            <span key={l} className="inline-flex items-center gap-1 rounded bg-muted px-1.5 py-0.5 text-[11px]">
              <span className={cn("h-2 w-2 rounded-full", LABEL_BAR[labels.find((x) => x.name === l)?.color ?? "gray"] ?? LABEL_BAR.gray)} />{l}
            </span>
          ))}
        </span>
      );
      case "proxima":
        if (c.status !== "open") return "";
        return c.open_activities === 0 ? (
          <button type="button" className="inline-flex items-center gap-1 text-amber-500 hover:underline" onClick={(e) => { e.stopPropagation(); onAgendar(c); }}>
            <AlertTriangle className="h-3.5 w-3.5" /> Agendar
          </button>
        ) : (
          <button type="button" className={cn("inline-flex max-w-[260px] items-center gap-1 hover:underline", c.overdue ? "text-destructive" : c.next_date === today ? "text-emerald-500" : "text-slate-300")}
            onClick={(e) => { e.stopPropagation(); onAgendar(c); }} title="Agendar outra atividade">
            <Clock className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{c.next_date === today ? "Hoje" : c.next_date ? formatDateBR(c.next_date) : "Sem data"}{c.next_time ? ` ${c.next_time.slice(0, 5)}` : ""}{c.next_subject ? ` · ${c.next_subject}` : ""}</span>
          </button>
        );
      case "na_etapa": {
        if (c.status !== "open") return "";
        const d = diasNaEtapa(c.stage_changed_at);
        return <span className={st?.rotten_days && d > st.rotten_days ? "font-medium text-destructive" : "text-slate-400"}>{d} {d === 1 ? "dia" : "dias"}</span>;
      }
      case "criado": return formatDateBR(c.created_at?.slice(0, 10));
      case "atualizado": return formatDateBR(c.updated_at?.slice(0, 10));
      case "fechado": return formatDateBR((c.won_at ?? c.lost_at ?? "").slice(0, 10));
      case "motivo": return c.lost_reason ?? "";
    }
    if (col.key.startsWith("campo:")) {
      const f = fields.find((x) => x.key === col.key.slice(6));
      return f ? fieldText(c.fields?.[f.key], f.type) : "";
    }
    return "";
  };

  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-xl border">
      <table className="w-full min-w-max text-[13px]">
        <thead className="sticky top-0 z-10 bg-card text-left text-xs text-slate-400">
          <tr>
            {selecao && <th className="w-10 px-3 py-2"><Checkbox checked={todos} onCheckedChange={(v) => setSelecao(new Set(v ? cards.map((c) => c.id) : []))} aria-label="Selecionar todos" /></th>}
            {colunas.map((col) => (
              <th key={col.key} className={cn("whitespace-nowrap px-3 py-2 font-medium", col.alinhar === "direita" && "text-right")}>
                <button type="button" onClick={() => clicarCabecalho(col.key)} className={cn("inline-flex items-center gap-1 hover:text-slate-100", ordem?.key === col.key && "text-slate-100")}>
                  {col.label}
                  {ordem?.key === col.key && (ordem.dir === "asc" ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
                </button>
              </th>
            ))}
            <th className="sticky right-0 w-10 bg-card px-2 py-1.5 text-right">
              <EscolherColunas disponiveis={disponiveis} escolhidas={colunas.map((c) => c.key)} onChange={setEscolhidas} />
            </th>
          </tr>
        </thead>
        <tbody>
          {linhas.slice(0, limite).map((c) => (
            <tr key={c.id} className={cn("cursor-pointer border-t border-border/60 hover:bg-muted/30", selecao?.has(c.id) && "bg-primary/10")}
              onClick={() => (selecao ? alternar(c.id) : onAbrir(c.id))}>
              {selecao && <td className="px-3 py-2"><Checkbox checked={selecao.has(c.id)} onClick={(e) => e.stopPropagation()} onCheckedChange={() => alternar(c.id)} /></td>}
              {colunas.map((col) => (
                <td key={col.key} className={cn("max-w-[280px] truncate whitespace-nowrap px-3 py-2 text-slate-300", col.alinhar === "direita" && "text-right")}>{celula(c, col)}</td>
              ))}
              <td />
            </tr>
          ))}
        </tbody>
      </table>
      {cards.length === 0 && <p className="p-6 text-center text-muted-foreground">Nenhum negócio com esses filtros.</p>}
      {linhas.length > limite && (
        <div className="border-t p-2 text-center">
          <Button variant="ghost" size="sm" onClick={() => setLimite((l) => l + POR_PAGINA)}>Mostrar mais {Math.min(POR_PAGINA, linhas.length - limite)}</Button>
        </div>
      )}
    </div>
  );
}

/** Engrenagem: liga e desliga colunas e muda a ordem delas. Fica salvo neste navegador. */
function EscolherColunas({ disponiveis, escolhidas, onChange }: { disponiveis: ColunaFunil[]; escolhidas: string[]; onChange: (k: string[]) => void }) {
  const [busca, setBusca] = useState("");
  const q = busca.trim().toLowerCase();
  const ligadas = escolhidas.map((k) => disponiveis.find((c) => c.key === k)!).filter(Boolean);
  const desligadas = disponiveis.filter((c) => !escolhidas.includes(c.key));
  const filtrar = (l: ColunaFunil[]) => (q ? l.filter((c) => c.label.toLowerCase().includes(q)) : l);
  const mover = (k: string, d: -1 | 1) => {
    const i = escolhidas.indexOf(k);
    const j = i + d;
    if (j < 1 || j >= escolhidas.length) return;
    const n = [...escolhidas];
    [n[i], n[j]] = [n[j], n[i]];
    onChange(n);
  };
  const linha = (c: ColunaFunil, ligada: boolean) => (
    <div key={c.key} className="flex items-center gap-2 rounded px-1.5 py-1 hover:bg-muted/60">
      <Checkbox id={`col-${c.key}`} checked={ligada} disabled={c.fixa}
        onCheckedChange={(v) => onChange(v ? [...escolhidas, c.key] : escolhidas.filter((k) => k !== c.key))} />
      <label htmlFor={`col-${c.key}`} className="min-w-0 flex-1 cursor-pointer truncate text-[13px]">
        {c.label}{c.key.startsWith("campo:") && <span className="ml-1 text-[11px] text-slate-500">personalizado</span>}
      </label>
      {ligada && !c.fixa && !q && (
        <span className="flex">
          <button type="button" className="rounded p-0.5 text-slate-400 hover:bg-muted hover:text-slate-100" onClick={() => mover(c.key, -1)} aria-label="Subir"><ChevronUp className="h-3.5 w-3.5" /></button>
          <button type="button" className="rounded p-0.5 text-slate-400 hover:bg-muted hover:text-slate-100" onClick={() => mover(c.key, 1)} aria-label="Descer"><ChevronDown className="h-3.5 w-3.5" /></button>
        </span>
      )}
    </div>
  );
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button size="icon" variant="ghost" className="h-7 w-7" title="Escolher colunas" aria-label="Escolher colunas"><Settings2 className="h-4 w-4" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-2">
        <p className="px-1.5 pb-1 text-sm font-semibold">Colunas</p>
        <Input value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar campo" className="mb-2 h-8" />
        <div className="max-h-80 space-y-0.5 overflow-y-auto text-left font-normal">
          <p className="px-1.5 pt-1 text-[11px] uppercase tracking-wide text-slate-500">Visíveis</p>
          {filtrar(ligadas).map((c) => linha(c, true))}
          <p className="px-1.5 pt-2 text-[11px] uppercase tracking-wide text-slate-500">Escondidas</p>
          {filtrar(desligadas).map((c) => linha(c, false))}
          {!filtrar(desligadas).length && <p className="px-1.5 py-1 text-[12px] text-muted-foreground">Nenhuma.</p>}
        </div>
        <div className="mt-2 border-t pt-2 text-right">
          <Button size="sm" variant="ghost" onClick={() => onChange(COLUNAS_INICIAIS)}>Voltar ao padrão</Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
