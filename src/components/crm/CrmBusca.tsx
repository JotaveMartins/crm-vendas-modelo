import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { Briefcase, Clock, Loader2, Search, User, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { crm } from "@/hooks/useCrm";

type Hit = { kind: "deal" | "person"; id: number; title: string; subtitle: string | null; status: string | null; person_id: number | null };
type Recente = { id: number; title: string; subtitle?: string | null };

const CHAVE_RECENTES = "crm.busca.recentes";

/** Guarda o negócio aberto na lista de recentes da busca (os 8 últimos). */
export function lembrarNegocio(r: Recente) {
  try {
    const cur = JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? "[]") as Recente[];
    localStorage.setItem(CHAVE_RECENTES, JSON.stringify([r, ...cur.filter((x) => x.id !== r.id)].slice(0, 8)));
  } catch { /* sem localStorage */ }
}
function lerRecentes(): Recente[] {
  try { return JSON.parse(localStorage.getItem(CHAVE_RECENTES) ?? "[]") as Recente[]; } catch { return []; }
}

/** Destaca o trecho buscado no texto. */
function Marca({ texto, q }: { texto: string; q: string }) {
  const i = q.length >= 2 ? texto.toLowerCase().indexOf(q.toLowerCase()) : -1;
  if (i < 0) return <>{texto}</>;
  return <>{texto.slice(0, i)}<mark className="rounded-sm bg-primary/25 px-0.5 text-inherit">{texto.slice(i, i + q.length)}</mark>{texto.slice(i + q.length)}</>;
}

/**
 * Busca do CRM como a do Pipedrive: campo sempre visível, resultados enquanto digita, recentes quando vazio,
 * setas e Enter para abrir. Ctrl+K (ou /) foca o campo. Acha negócio e pessoa por nome, telefone em qualquer formato ou e-mail.
 */
export function CrmBusca({ className }: { className?: string }) {
  const nav = useNavigate();
  const ref = useRef<HTMLInputElement>(null);
  const caixa = useRef<HTMLDivElement>(null);
  const [aberto, setAberto] = useState(false);
  const [q, setQ] = useState("");
  const [deb, setDeb] = useState("");
  const [sel, setSel] = useState(0);
  const [recentes, setRecentes] = useState<Recente[]>([]);
  useEffect(() => { const t = setTimeout(() => setDeb(q.trim()), 150); return () => clearTimeout(t); }, [q]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const alvo = e.target as HTMLElement | null;
      const digitando = alvo && (alvo.tagName === "INPUT" || alvo.tagName === "TEXTAREA" || alvo.isContentEditable);
      if (((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") || (e.key === "/" && !digitando)) { e.preventDefault(); ref.current?.focus(); }
    };
    const fora = (e: MouseEvent) => { if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("mousedown", fora);
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("mousedown", fora); };
  }, []);
  const { data: hits = [], isFetching } = useQuery({
    queryKey: ["crm", "busca", deb],
    enabled: deb.length >= 2,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    queryFn: async () => {
      const { data, error } = await crm.rpc("crm_search", { _q: deb, _limit: 25 });
      if (error) throw error;
      return (data ?? []) as Hit[];
    },
  });
  const buscando = q.trim().length >= 2;
  const deals = useMemo(() => (buscando ? hits.filter((h) => h.kind === "deal") : []), [buscando, hits]);
  const people = useMemo(() => (buscando ? hits.filter((h) => h.kind === "person") : []), [buscando, hits]);
  const itens = useMemo(
    () => (buscando ? [...deals, ...people] : recentes.map((r) => ({ kind: "deal" as const, id: r.id, title: r.title, subtitle: r.subtitle ?? null, status: null, person_id: null }))),
    [buscando, deals, people, recentes],
  );
  useEffect(() => setSel(0), [deb, aberto]);

  const ir = (h: Pick<Hit, "kind" | "id" | "title">) => {
    setAberto(false);
    setQ("");
    ref.current?.blur();
    nav(h.kind === "deal" ? `/vendas/negocio/${h.id}` : `/vendas/pessoas?busca=${encodeURIComponent(h.title)}`);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setSel((s) => Math.min(s + 1, itens.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setSel((s) => Math.max(s - 1, 0)); }
    else if (e.key === "Enter" && itens[sel]) { e.preventDefault(); ir(itens[sel]); }
    else if (e.key === "Escape") { setAberto(false); ref.current?.blur(); }
  };

  const linha = (h: Hit, i: number) => {
    const Icone = h.kind === "deal" ? Briefcase : User;
    return (
      <button key={`${h.kind}${h.id}`} type="button" onMouseEnter={() => setSel(i)} onClick={() => ir(h)}
        className={cn("flex w-full items-center gap-3 rounded-md px-3 py-2 text-left", sel === i ? "bg-muted" : "hover:bg-muted/60")}>
        <Icone className="h-4 w-4 shrink-0 text-slate-400" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-medium text-slate-100"><Marca texto={h.title} q={q.trim()} /></span>
          {h.subtitle && <span className="block truncate text-xs text-slate-400"><Marca texto={h.subtitle} q={q.trim()} /></span>}
        </span>
        {h.status === "won" && <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[11px] font-medium text-emerald-400">Ganho</span>}
        {h.status === "lost" && <span className="rounded bg-rose-500/15 px-1.5 py-0.5 text-[11px] font-medium text-rose-400">Perdido</span>}
      </button>
    );
  };

  return (
    <div ref={caixa} className={cn("relative w-72", className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        ref={ref}
        value={q}
        onChange={(e) => { setQ(e.target.value); setAberto(true); }}
        onFocus={() => { setRecentes(lerRecentes()); setAberto(true); }}
        onKeyDown={onKeyDown}
        placeholder="Pesquisar no CRM"
        className="h-10 w-full rounded-full border border-border bg-card/70 pl-9 pr-16 text-sm text-slate-100 placeholder:text-slate-400 focus:border-primary/60 focus:outline-none focus:ring-2 focus:ring-primary/20"
      />
      <span className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-1">
        {isFetching && buscando && <Loader2 className="h-3.5 w-3.5 animate-spin text-slate-400" />}
        {q ? (
          <button type="button" onClick={() => { setQ(""); ref.current?.focus(); }} className="text-slate-400 hover:text-slate-200" aria-label="Limpar"><X className="h-4 w-4" /></button>
        ) : <kbd className="hidden rounded border border-border px-1 text-[10px] text-slate-400 sm:inline">Ctrl K</kbd>}
      </span>

      {aberto && (
        <div className="absolute left-0 top-12 z-50 w-[min(560px,90vw)] overflow-hidden rounded-xl border bg-popover p-2 shadow-2xl">
          {!buscando && (
            recentes.length ? (
              <>
                <div className="flex items-center gap-1.5 px-3 pb-1 pt-1 text-xs font-medium text-slate-400"><Clock className="h-3 w-3" />Vistos recentemente</div>
                {itens.map((h, i) => linha(h, i))}
              </>
            ) : <p className="px-3 py-4 text-sm text-slate-400">Digite nome, telefone em qualquer formato, e-mail ou título do negócio.</p>
          )}
          {buscando && (
            <div className="max-h-[60vh] overflow-y-auto">
              {deals.length > 0 && <div className="px-3 pb-1 pt-1 text-xs font-medium text-slate-400">Negócios · {deals.length}</div>}
              {deals.map((h, i) => linha(h, i))}
              {people.length > 0 && <div className="px-3 pb-1 pt-2 text-xs font-medium text-slate-400">Pessoas sem negócio · {people.length}</div>}
              {people.map((h, i) => linha(h, deals.length + i))}
              {!isFetching && deb.length >= 2 && hits.length === 0 && <p className="px-3 py-4 text-sm text-slate-400">Nada encontrado para "{deb}".</p>}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
