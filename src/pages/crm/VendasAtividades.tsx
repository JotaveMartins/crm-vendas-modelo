import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CalendarDays, Copy, List, MessageCircle, Phone, Plus, Video } from "lucide-react";
import { toast } from "sonner";
import { BuscaInput } from "@/components/shared/BuscaInput";
import { ActivityIcon } from "@/components/crm/ActivityItem";
import { ActivityDialog } from "@/components/crm/CrmDialogs";
import { usePersistedState } from "@/hooks/usePersistedState";
import { useCrmActivities, useCrmMeta, useToggleActivity, type ActivityRow } from "@/hooks/useCrm";
import { callViaApi4com, useMyCrmUserSettings } from "@/hooks/useCrmIntegracoes";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import {
  ACTIVITY_TYPES, PERIODOS, formatDateBR, hojeSP, iniciais, noPeriodo, whatsappLink, whatsappMessage, type PeriodoAtividade,
} from "@/lib/crm";
import { CrmBusca } from "@/components/crm/CrmBusca";
import { AtividadesSemana } from "@/components/crm/AtividadesSemana";

const TIPOS_PADRAO = ["call", "meeting", "task"];
const POR_PAGINA = 200;

/** Lista de atividades no formato do Pipedrive: tipos e período em atalhos, uma linha por atividade. */
export default function VendasAtividades() {
  const { user } = useAuth();
  const { data: meta } = useCrmMeta();
  const [periodo, setPeriodo] = usePersistedState<PeriodoAtividade | "concluidas">("crm.ativ.periodo", "todas");
  const [tipos, setTipos] = usePersistedState<string[]>("crm.ativ.tipos", TIPOS_PADRAO);
  const [quem, setQuem] = usePersistedState<string>("crm.ativ.quem", "todos");
  const [soAbertos, setSoAbertos] = usePersistedState<boolean>("crm.ativ.soAbertos", true);
  const [visao, setVisao] = usePersistedState<"lista" | "semana">("crm.ativ.visao", "lista");
  const [busca, setBusca] = useState("");
  const [limite, setLimite] = useState(POR_PAGINA);
  const [editar, setEditar] = useState<ActivityRow | null>(null);
  const [nova, setNova] = useState<{ date?: string; time?: string } | null>(null);
  const today = hojeSP();
  const feitas = periodo === "concluidas";
  const semanaPassada = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 7); return d.toISOString().slice(0, 10); }, []);
  const owner = quem === "eu" ? user?.id ?? null : quem === "todos" ? null : quem;
  const { data: rows = [], isLoading } = useCrmActivities({ done: feitas, owner, from: feitas ? semanaPassada : undefined });
  const toggle = useToggleActivity();
  const { data: mine } = useMyCrmUserSettings();
  const userName = (id: string | null) => meta?.users.find((u) => u.id === id)?.full_name ?? null;

  // Base: tipo, negócio aberto e busca. O período é aplicado por cima, para os contadores dos atalhos.
  const base = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return rows.filter((a) =>
      (tipos.length === 0 || tipos.includes(a.type)) &&
      (!soAbertos || !a.deal || a.deal.status === "open") &&
      (!q || a.subject.toLowerCase().includes(q) || (a.deal?.title ?? "").toLowerCase().includes(q) || (a.person?.name ?? "").toLowerCase().includes(q)));
  }, [rows, busca, tipos, soAbertos]);
  const lista = useMemo(() => (feitas ? base : base.filter((a) => noPeriodo(a.due_date, today, periodo as PeriodoAtividade))), [base, feitas, periodo, today]);
  const contagem = (p: PeriodoAtividade) => (feitas ? null : base.filter((a) => noPeriodo(a.due_date, today, p)).length);

  const alternarTipo = (t: string) => setTipos((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  const chip = (ativo: boolean) => cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[13px] font-medium transition",
    ativo ? "bg-primary/15 text-primary" : "text-slate-300 hover:bg-muted");

  return (
    <DashboardLayout title="Vendas">
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold tracking-tight">Atividades</h1>
            <div className="flex rounded-md border p-0.5">
              <Tooltip><TooltipTrigger asChild>
                <Button size="icon" variant={visao === "lista" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setVisao("lista")} aria-label="Lista"><List className="h-4 w-4" /></Button>
              </TooltipTrigger><TooltipContent>Lista</TooltipContent></Tooltip>
              <Tooltip><TooltipTrigger asChild>
                <Button size="icon" variant={visao === "semana" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setVisao("semana")} aria-label="Calendário da semana"><CalendarDays className="h-4 w-4" /></Button>
              </TooltipTrigger><TooltipContent>Calendário da semana</TooltipContent></Tooltip>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CrmBusca />
            <BuscaInput value={busca} onChange={(v) => { setBusca(v); setLimite(POR_PAGINA); }} placeholder="Filtrar atividades" className="w-52" />
            <Select value={quem} onValueChange={setQuem}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todo o time</SelectItem>
                <SelectItem value="eu">Minhas</SelectItem>
                {(meta?.team ?? []).filter((u) => u.id !== user?.id).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            <Button onClick={() => setNova({})}><Plus className="mr-1 h-4 w-4" /> Atividade</Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-card/70 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1">
            <button type="button" className={chip(tipos.length === 0)} onClick={() => setTipos([])}>Tudo</button>
            <span className="mx-1 h-5 w-px bg-border" />
            {ACTIVITY_TYPES.map((t) => (
              <button key={t.value} type="button" className={chip(tipos.includes(t.value))} onClick={() => alternarTipo(t.value)}>
                <ActivityIcon type={t.value} className="h-3.5 w-3.5" />{t.label}
              </button>
            ))}
          </div>
          {visao === "lista" && <div className="flex flex-wrap items-center gap-1">
            {PERIODOS.map((p) => {
              const n = contagem(p.value);
              return (
                <button key={p.value} type="button" className={chip(periodo === p.value)} onClick={() => { setPeriodo(p.value); setLimite(POR_PAGINA); }}>
                  {p.label}
                  {n !== null && n > 0 && <span className={cn("text-xs", p.value === "vencido" ? "text-destructive" : "text-muted-foreground")}>{n}</span>}
                </button>
              );
            })}
            <button type="button" className={chip(feitas)} onClick={() => { setPeriodo("concluidas"); setLimite(POR_PAGINA); }}>Concluídas (7 dias)</button>
          </div>}
        </div>

        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>{visao === "lista" ? `${lista.length} atividades` : ""}</span>
          <label className="flex items-center gap-2">
            <Switch checked={soAbertos} onCheckedChange={setSoAbertos} />
            Só de negócios abertos
          </label>
        </div>

        {visao === "semana" ? (
          <AtividadesSemana owner={owner} tipos={tipos} busca={busca} soAbertos={soAbertos} onAbrir={setEditar} onNovo={(date, time) => setNova({ date, time })} />
        ) : isLoading ? <Skeleton className="h-96" /> : (
          <div className="overflow-x-auto rounded-xl border">
            <table className="w-full table-fixed text-[13px]">
              <thead className="bg-card/70 text-left text-xs text-slate-400">
                <tr>
                  <th className="w-10 px-3 py-2" />
                  <th className="w-[36%] px-2 py-2 font-medium">Assunto</th>
                  <th className="w-[20%] px-2 py-2 font-medium">Negócio</th>
                  <th className="px-2 py-2 font-medium">Pessoa</th>
                  <th className="w-32 px-2 py-2 font-medium" />
                  <th className="w-40 px-2 py-2 font-medium">Vencimento</th>
                  <th className="w-12 px-2 py-2 font-medium" />
                </tr>
              </thead>
              <tbody>
                {lista.slice(0, limite).map((a) => {
                  const atrasada = !a.done && !!a.due_date && a.due_date < today;
                  const msg = whatsappMessage(a.note, a.person?.name);
                  const wa = whatsappLink(a.person?.phone, msg || undefined);
                  const tel = a.person?.phone ? `tel:${a.person.phone.replace(/[^\d+]/g, "")}` : null;
                  const dono = userName(a.owner_id);
                  return (
                    <tr key={a.id} className="group border-t border-border/60 hover:bg-muted/30">
                      <td className="px-3 py-2">
                        <Checkbox checked={a.done} onCheckedChange={(c) => toggle.mutate({ id: a.id, done: !!c, dealId: a.deal_id })} aria-label="Concluir" />
                      </td>
                      <td className="px-2 py-2">
                        <button type="button" className="flex w-full min-w-0 items-center gap-2 text-left" onClick={() => setEditar(a)}>
                          <ActivityIcon type={a.type} className="h-4 w-4 shrink-0 text-slate-400" />
                          <span className={cn("truncate font-medium text-slate-100 hover:underline", a.done && "text-slate-500 line-through")}>{a.subject}</span>
                        </button>
                      </td>
                      <td className="truncate px-2 py-2">
                        {a.deal ? <Link to={`/vendas/negocio/${a.deal.id}`} className="text-primary hover:underline">{a.deal.title}</Link> : <span className="text-muted-foreground">-</span>}
                      </td>
                      <td className="truncate px-2 py-2 text-slate-300">{a.person?.name ?? ""}</td>
                      <td className="px-2 py-1">
                        {!a.done && (
                          <div className="flex items-center gap-0.5 opacity-70 group-hover:opacity-100">
                            {wa && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7 text-emerald-500" asChild><a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /></a></Button></TooltipTrigger><TooltipContent>Abrir WhatsApp com a mensagem</TooltipContent></Tooltip>}
                            {msg && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { navigator.clipboard.writeText(msg); toast.success("Mensagem copiada"); }}><Copy className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent>Copiar mensagem</TooltipContent></Tooltip>}
                            {tel && (mine?.api4com_extension
                              ? <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7 text-sky-500" onClick={() => callViaApi4com(a.person!.phone!, a.deal_id)}><Phone className="h-4 w-4" /></Button></TooltipTrigger><TooltipContent>Ligar pela API4com</TooltipContent></Tooltip>
                              : <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" asChild><a href={tel}><Phone className="h-4 w-4" /></a></Button></TooltipTrigger><TooltipContent>Ligar</TooltipContent></Tooltip>)}
                            {a.meet_url && <Tooltip><TooltipTrigger asChild><Button size="icon" variant="ghost" className="h-7 w-7" asChild><a href={a.meet_url} target="_blank" rel="noreferrer"><Video className="h-4 w-4" /></a></Button></TooltipTrigger><TooltipContent>Entrar na reunião</TooltipContent></Tooltip>}
                          </div>
                        )}
                      </td>
                      <td className={cn("whitespace-nowrap px-2 py-2", atrasada ? "font-medium text-destructive" : a.due_date === today ? "text-emerald-500" : "text-slate-300")}>
                        {a.due_date ? (a.due_date === today ? "Hoje" : formatDateBR(a.due_date)) : "Sem data"}
                        {a.due_time ? ` às ${a.due_time.slice(0, 5)}` : ""}
                      </td>
                      <td className="px-2 py-2">
                        {dono && <span title={dono} className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-600 text-[10px] font-semibold text-white">{iniciais(dono)}</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lista.length === 0 && <p className="p-6 text-center text-muted-foreground">Nenhuma atividade com esses filtros.</p>}
            {lista.length > limite && (
              <div className="border-t p-2 text-center">
                <Button variant="ghost" size="sm" onClick={() => setLimite((l) => l + POR_PAGINA)}>Mostrar mais {Math.min(POR_PAGINA, lista.length - limite)}</Button>
              </div>
            )}
          </div>
        )}
      </div>
      <ActivityDialog open={!!nova} onOpenChange={(o) => !o && setNova(null)} dealId={null} inicial={nova} />
      <ActivityDialog open={!!editar} onOpenChange={(o) => !o && setEditar(null)} dealId={editar?.deal_id ?? null} activity={editar} />
    </DashboardLayout>
  );
}
