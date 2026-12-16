import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityIcon } from "@/components/crm/ActivityItem";
import { crm, type ActivityRow } from "@/hooks/useCrm";
import { cn } from "@/lib/utils";
import { colunasDoDia, diasDaSemana, hojeSP, somarDiasISO } from "@/lib/crm";

const HORA = 48;
const PRIMEIRA = 6;
const ULTIMA = 23;
const DIAS_CURTOS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];

const COR: Record<string, string> = {
  meeting: "border-sky-400 bg-sky-500/20 text-sky-100",
  call: "border-emerald-400 bg-emerald-500/15 text-emerald-100",
  whatsapp: "border-emerald-400 bg-emerald-500/15 text-emerald-100",
  task: "border-slate-400 bg-slate-500/20 text-slate-100",
  deadline: "border-rose-400 bg-rose-500/15 text-rose-100",
  email: "border-violet-400 bg-violet-500/15 text-violet-100",
  lunch: "border-amber-400 bg-amber-500/15 text-amber-100",
};

/** Semana em calendário, como a visão de calendário do Pipedrive. Mostra abertas e concluídas. */
export function AtividadesSemana({ owner, tipos, busca, soAbertos, onAbrir, onNovo }: {
  owner: string | null; tipos: string[]; busca: string; soAbertos: boolean;
  onAbrir: (a: ActivityRow) => void; onNovo?: (dia: string, hora: string) => void;
}) {
  const hoje = hojeSP();
  const [ref, setRef] = useState(hoje);
  const dias = useMemo(() => diasDaSemana(ref), [ref]);
  const rolagem = useRef<HTMLDivElement>(null);

  const { data: rows = [], isLoading } = useQuery({
    queryKey: ["crm", "activities", "semana", dias[0], owner],
    staleTime: 15 * 1000,
    queryFn: async () => {
      let q = crm.from("crm_activities")
        .select("*, deal:crm_deals(id, title, stage_id, status), person:crm_people(id, name, phone)")
        .is("deleted_at", null).gte("due_date", dias[0]).lte("due_date", dias[6])
        .order("due_time", { ascending: true, nullsFirst: true }).limit(2000);
      if (owner) q = q.eq("owner_id", owner);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as ActivityRow[];
    },
  });

  const visiveis = useMemo(() => {
    const t = busca.trim().toLowerCase();
    return rows.filter((a) =>
      (tipos.length === 0 || tipos.includes(a.type)) &&
      (!soAbertos || !a.deal || a.deal.status === "open") &&
      (!t || a.subject.toLowerCase().includes(t) || (a.deal?.title ?? "").toLowerCase().includes(t) || (a.person?.name ?? "").toLowerCase().includes(t)));
  }, [rows, tipos, soAbertos, busca]);

  // Abre já no horário comercial.
  useEffect(() => { if (rolagem.current) rolagem.current.scrollTop = (8 - PRIMEIRA) * HORA - 10; }, [isLoading]);

  const horas = Array.from({ length: ULTIMA - PRIMEIRA + 1 }, (_, i) => PRIMEIRA + i);
  const [hh, mm] = new Intl.DateTimeFormat("en-GB", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
    .format(new Date()).split(":").map(Number);
  const minAgora = hh * 60 + mm;
  const titulo = (() => {
    const f = (d: string, ano = false) => new Date(d + "T12:00:00Z").toLocaleDateString("pt-BR", { day: "numeric", month: "short", ...(ano ? { year: "numeric" } : {}), timeZone: "UTC" });
    return `${f(dias[0])} a ${f(dias[6], true)}`;
  })();

  return (
    <div className="overflow-hidden rounded-xl border">
      <div className="flex items-center gap-2 border-b bg-card/70 px-3 py-2">
        <Button size="sm" variant="outline" onClick={() => setRef(hoje)}>Hoje</Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setRef(somarDiasISO(ref, -7))} aria-label="Semana anterior"><ChevronLeft className="h-4 w-4" /></Button>
        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setRef(somarDiasISO(ref, 7))} aria-label="Próxima semana"><ChevronRight className="h-4 w-4" /></Button>
        <span className="text-sm font-medium capitalize">{titulo}</span>
        <span className="ml-auto text-xs text-muted-foreground">{visiveis.length} atividades na semana</span>
      </div>

      {isLoading ? <Skeleton className="h-[560px] rounded-none" /> : (
        <>
          <div className="grid grid-cols-[52px_repeat(7,minmax(0,1fr))] border-b bg-card/40">
            <div />
            {dias.map((d, i) => {
              const semHora = visiveis.filter((a) => a.due_date === d && !a.due_time);
              return (
                <div key={d} className="min-w-0 border-l px-1.5 pb-1.5 pt-1">
                  <div className={cn("mb-1 text-xs", d === hoje ? "font-semibold text-primary" : "text-slate-400")}>
                    {DIAS_CURTOS[i]} <span className={cn("ml-0.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1", d === hoje && "bg-primary text-primary-foreground")}>{Number(d.slice(8))}</span>
                  </div>
                  <div className="max-h-24 space-y-0.5 overflow-y-auto">
                    {semHora.map((a) => (
                      <button key={a.id} type="button" onClick={() => onAbrir(a)} title={a.subject}
                        className={cn("flex w-full items-center gap-1 truncate rounded border-l-2 px-1 py-0.5 text-left text-[11px]", COR[a.type] ?? COR.task, a.done && "opacity-50 line-through")}>
                        <ActivityIcon type={a.type} className="h-3 w-3 shrink-0" /><span className="truncate">{a.subject}</span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div ref={rolagem} className="max-h-[calc(100vh-20rem)] min-h-[420px] overflow-y-auto">
            <div className="relative grid grid-cols-[52px_repeat(7,minmax(0,1fr))]" style={{ height: horas.length * HORA }}>
              <div className="relative">
                {horas.filter((h) => h > PRIMEIRA).map((h) => (
                  <span key={h} style={{ top: (h - PRIMEIRA) * HORA - 7 }} className="absolute right-2 text-[11px] leading-none text-slate-500">{String(h).padStart(2, "0")}:00</span>
                ))}
              </div>
              {dias.map((d) => {
                const eventos = colunasDoDia(visiveis.filter((a) => a.due_date === d));
                return (
                  <div key={d} className={cn("relative border-l", d === hoje && "bg-primary/[0.03]")}>
                    {horas.map((h) => (
                      <div key={h} style={{ height: HORA }} className={cn("border-t border-border/50", onNovo && "cursor-pointer hover:bg-muted/30")}
                        onClick={() => onNovo?.(d, `${String(h).padStart(2, "0")}:00`)} />
                    ))}
                    {d === hoje && minAgora >= PRIMEIRA * 60 && (
                      <div className="pointer-events-none absolute inset-x-0 z-10 border-t-2 border-rose-500" style={{ top: ((minAgora - PRIMEIRA * 60) / 60) * HORA }} />
                    )}
                    {eventos.map(({ item: a, ini, fim, col, cols }) => {
                      const top = Math.max(0, ((ini - PRIMEIRA * 60) / 60) * HORA);
                      const altura = Math.max(18, ((fim - ini) / 60) * HORA - 2);
                      return (
                        <button key={a.id} type="button" onClick={(e) => { e.stopPropagation(); onAbrir(a); }}
                          title={[a.subject, a.deal?.title, a.person?.name].filter(Boolean).join(" · ")}
                          className={cn("absolute z-20 overflow-hidden rounded border-l-2 px-1 py-0.5 text-left text-[11px] leading-tight shadow-sm hover:brightness-125", COR[a.type] ?? COR.task, a.done && "opacity-50")}
                          style={{ top, height: altura, left: `calc(${(col / cols) * 100}% + 2px)`, width: `calc(${100 / cols}% - 4px)` }}>
                          <span className={cn("flex items-center gap-1 font-medium", a.done && "line-through")}>
                            <ActivityIcon type={a.type} className="h-3 w-3 shrink-0" />
                            <span className="truncate">{a.due_time!.slice(0, 5)} {a.subject}</span>
                          </span>
                          {altura > 34 && (a.deal?.title || a.person?.name) && <span className="block truncate opacity-75">{a.deal?.title ?? a.person?.name}</span>}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
