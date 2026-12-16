import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertTriangle, Plus, Clock, Columns3, List, ListChecks, Rows3 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { BuscaInput } from "@/components/shared/BuscaInput";
import { ActivityDialog, LostDialog, NewDealDialog, RequiredDialog } from "@/components/crm/CrmDialogs";
import { usePersistedState } from "@/hooks/usePersistedState";
import { crm, salvarComObrigatorios, useCrmCards, useCrmFiltros, useCrmInvalidate, useCrmMeta, useUpdateDeal } from "@/hooks/useCrm";
import { cn } from "@/lib/utils";
import { LABEL_BAR, ORDENS, diasNaEtapa, iniciais, ordenarCards, type Ordem, fieldText, filtrarCards, formatDateBR, formatMoney, hojeSP, missingKeys, type CrmCard, type CrmStage } from "@/lib/crm";
import { CrmBusca } from "@/components/crm/CrmBusca";
import { FunilLista } from "@/components/crm/FunilLista";
import { FiltrosFunil, RASCUNHO, SEM_FILTRO } from "@/components/crm/FiltrosFunil";
import { aplicarFiltro, camposDeFiltro, filtraStatus, type FiltroRegras } from "@/lib/crmFiltros";

const POR_COLUNA = 60;

export default function VendasFunil() {
  const nav = useNavigate();
  const { data: meta, isLoading: loadingMeta } = useCrmMeta();
  const [pipelineId, setPipelineId] = usePersistedState<number | null>("crm.funil", null);
  const [status, setStatus] = usePersistedState<"open" | "won" | "lost">("crm.status", "open");
  const [dono, setDono] = usePersistedState<string>("crm.dono", "todos");
  const [filtroAtivo, setFiltroAtivo] = usePersistedState<string>("crm.filtro", SEM_FILTRO);
  const [rascunho, setRascunho] = usePersistedState<FiltroRegras>("crm.filtro.rascunho", { todas: [], qualquer: [] });
  const { data: filtrosSalvos = [] } = useCrmFiltros();
  const [busca, setBusca] = useState("");
  const [ordem, setOrdem] = usePersistedState<Ordem>("crm.funil.ordem", "proxima");
  const [visao, setVisao] = usePersistedState<"quadro" | "lista">("crm.funil.visao", "quadro");
  const [detalhes, setDetalhes] = usePersistedState<boolean>("crm.cards.detalhes", false);
  const [novo, setNovo] = useState<{ open: boolean; stage?: number | null }>({ open: false });
  const [limite, setLimite] = useState<Record<number, number>>({});
  const [dragId, setDragId] = useState<number | null>(null);
  const [overStage, setOverStage] = useState<number | string | null>(null);
  const [pendente, setPendente] = useState<{ card: CrmCard; titulo: string; botao: string; keys: string[]; patch: Record<string, unknown> } | null>(null);
  const [perder, setPerder] = useState<CrmCard | null>(null);
  const [agendar, setAgendar] = useState<CrmCard | null>(null);
  const update = useUpdateDeal();
  const inv = useCrmInvalidate();
  const [selecao, setSelecao] = useState<Set<number> | null>(null);
  const [perderVarios, setPerderVarios] = useState(false);
  const [emMassa, setEmMassa] = useState(false);
  const alternar = (id: number) => setSelecao((s) => {
    const n = new Set(s ?? []);
    if (n.has(id)) n.delete(id); else n.add(id);
    return n;
  });

  useEffect(() => {
    if (meta?.pipelines.length && !meta.pipelines.some((p) => p.id === pipelineId)) setPipelineId(meta.pipelines[0].id);
  }, [meta, pipelineId, setPipelineId]);

  const regrasAtivas = filtroAtivo === RASCUNHO ? rascunho : filtrosSalvos.find((f) => f.id === filtroAtivo) ?? null;
  // Filtro com condição de status (ex.: "Todos os negócios ganhos") carrega abertos, ganhos e perdidos.
  const statusDoFiltro = filtraStatus(regrasAtivas);
  const { data: cards = [], isLoading } = useCrmCards(pipelineId, statusDoFiltro ? "all" : status);
  const stages = useMemo(() => (meta?.stages ?? []).filter((s) => s.pipeline_id === pipelineId).sort((a, b) => a.position - b.position), [meta, pipelineId]);
  const cardFields = (meta?.fields ?? []).filter((f) => f.show_in_card);
  const sdrField = (meta?.fields ?? []).find((f) => f.label.trim().toLowerCase() === "sdr");
  const userName = (id: string | null) => meta?.users.find((u) => u.id === id)?.full_name ?? null;

  const camposFiltro = useMemo(() => camposDeFiltro({
    fields: meta?.fields ?? [], labels: meta?.labels ?? [], stages, team: meta?.team ?? [], lostReasons: meta?.lostReasons ?? [],
  }), [meta, stages]);
  const visiveis = useMemo(() => {
    let c = filtrarCards(cards, busca);
    if (dono !== "todos") c = c.filter((x) => (dono === "sem" ? !x.owner_id : x.owner_id === dono));
    c = aplicarFiltro(c, regrasAtivas, camposFiltro, hojeSP());
    return ordenarCards(c, ordem);
  }, [cards, busca, dono, regrasAtivas, camposFiltro, ordem]);
  const porEtapa = useMemo(() => {
    const m = new Map<number, CrmCard[]>();
    for (const c of visiveis) m.set(c.stage_id, [...(m.get(c.stage_id) ?? []), c]);
    return m;
  }, [visiveis]);

  const pipeline = meta?.pipelines.find((p) => p.id === pipelineId);
  // Campos obrigatórios, como no Pipedrive: se faltar algo, abre o diálogo e aplica a mudança junto.
  const comObrigatorios = (card: CrmCard, keys: string[] | undefined, titulo: string, botao: string, patch: Record<string, unknown>) => {
    const faltam = missingKeys(card, keys);
    if (faltam.length) { setPendente({ card, titulo, botao, keys: faltam, patch }); return; }
    update.mutate({ id: card.id, patch });
  };
  const mover = (card: CrmCard, stage: CrmStage) => {
    if (card.stage_id === stage.id) return;
    comObrigatorios(card, stage.required_fields, `Para ir para ${stage.name}`, "Salvar e mover", { stage_id: stage.id });
  };
  const salvarPendente = async (card: CrmCard, vals: Record<string, unknown>, patch: Record<string, unknown>, soVazios = false) => {
    try { await salvarComObrigatorios(card.id, vals, patch, soVazios); } catch (e) { toast.error((e as Error).message); }
    inv(card.id);
  };
  const soltar = (target: number | "won" | "lost") => {
    const card = cards.find((c) => c.id === dragId);
    setDragId(null); setOverStage(null);
    if (!card) return;
    if (target === "won") comObrigatorios(card, pipeline?.won_required_fields, "Para marcar como ganho", "Salvar e marcar ganho", { status: "won" });
    else if (target === "lost") setPerder(card);
    else { const st = stages.find((s) => s.id === target); if (st) mover(card, st); }
  };
  const today = hojeSP();

  // Ações em massa: cada negócio é salvo pelo mesmo caminho do arrastar (automações e histórico continuam valendo).
  const emLote = async (titulo: string, patchDe: (c: CrmCard) => Record<string, unknown> | null) => {
    const alvo = cards.filter((c) => selecao?.has(c.id));
    const pulados: string[] = [];
    setEmMassa(true);
    let ok = 0;
    for (const c of alvo) {
      const patch = patchDe(c);
      if (!patch) { pulados.push(c.title); continue; }
      const { error } = await crm.from("crm_deals").update(patch).eq("id", c.id);
      if (error) pulados.push(c.title); else ok++;
    }
    setEmMassa(false);
    inv(null);
    toast.success(`${titulo}: ${ok} negócio(s)`);
    if (pulados.length) toast.warning(`${pulados.length} ficaram de fora (campos obrigatórios ou erro): ${pulados.slice(0, 5).join(", ")}${pulados.length > 5 ? "..." : ""}`);
    setSelecao(new Set());
  };
  // Perdido em massa: os obrigatórios para perder entram só onde estão vazios.
  const perderEmLote = async (reason: string, vals: Record<string, unknown>) => {
    const alvo = cards.filter((c) => selecao?.has(c.id));
    setEmMassa(true);
    let ok = 0;
    const pulados: string[] = [];
    for (const c of alvo) {
      try { await salvarComObrigatorios(c.id, vals, { status: "lost", lost_reason: reason }, true); ok++; } catch { pulados.push(c.title); }
    }
    setEmMassa(false);
    inv(null);
    toast.success(`Marcados como perdidos: ${ok} negócio(s)`);
    if (pulados.length) toast.warning(`${pulados.length} ficaram de fora por erro: ${pulados.slice(0, 5).join(", ")}`);
    setSelecao(new Set());
  };
  const moverVarios = (stageId: number) => {
    const st = stages.find((s) => s.id === stageId);
    if (!st) return;
    void emLote(`Movidos para ${st.name}`, (c) => (c.stage_id === st.id || missingKeys(c, st.required_fields).length ? null : { stage_id: st.id }));
  };

  return (
    <DashboardLayout title="Vendas">
      <div className="flex h-[calc(100vh-7.5rem)] flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="mr-1 text-2xl font-bold tracking-tight">Funil de vendas</h1>
          <div className="mr-1 flex rounded-md border p-0.5">
            <Button size="icon" variant={visao === "quadro" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setVisao("quadro")} title="Quadro por etapa" aria-label="Quadro"><Columns3 className="h-4 w-4" /></Button>
            <Button size="icon" variant={visao === "lista" ? "secondary" : "ghost"} className="h-8 w-8" onClick={() => setVisao("lista")} title="Lista" aria-label="Lista"><List className="h-4 w-4" /></Button>
          </div>
          <CrmBusca />
          <Select value={pipelineId ? String(pipelineId) : ""} onValueChange={(v) => setPipelineId(Number(v))}>
            <SelectTrigger className="w-40"><SelectValue placeholder="Funil" /></SelectTrigger>
            <SelectContent>{(meta?.pipelines ?? []).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
          </Select>
          <Select value={status} onValueChange={(v) => setStatus(v as typeof status)} disabled={statusDoFiltro}>
            <SelectTrigger className="w-32" title={statusDoFiltro ? "O filtro ativo já escolhe o status" : undefined}><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="open">Abertos</SelectItem>
              <SelectItem value="won">Ganhos</SelectItem>
              <SelectItem value="lost">Perdidos</SelectItem>
            </SelectContent>
          </Select>
          <Select value={dono} onValueChange={setDono}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos os proprietários</SelectItem>
              <SelectItem value="sem">Sem proprietário</SelectItem>
              {(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={ordem} onValueChange={(v) => setOrdem(v as Ordem)}>
            <SelectTrigger className="w-56"><span className="truncate text-muted-foreground">Ordenar:&nbsp;</span><SelectValue /></SelectTrigger>
            <SelectContent>{ORDENS.map((o) => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}</SelectContent>
          </Select>
          <BuscaInput value={busca} onChange={setBusca} placeholder="Filtrar o funil" className="w-48" />
          <div className="ml-auto flex items-center gap-3 text-sm text-muted-foreground">
            <span>{visiveis.length} negócios · {formatMoney(visiveis.reduce((s, c) => s + (Number(c.value) || 0), 0))}</span>
            {visao === "quadro" && cardFields.length > 0 && (
              <Button variant={detalhes ? "secondary" : "outline"} onClick={() => setDetalhes((d) => !d)} title="Mostra nos cards os campos marcados como 'No card do funil' em Configurações">
                <Rows3 className="mr-1 h-4 w-4" />{detalhes ? "Cards resumidos" : "Mostrar campos"}
              </Button>
            )}
            {status === "open" && (
              <Button variant={selecao ? "secondary" : "outline"} onClick={() => setSelecao((s) => (s ? null : new Set()))}>
                <ListChecks className="mr-1 h-4 w-4" />{selecao ? "Sair da seleção" : "Selecionar"}
              </Button>
            )}
            <Button onClick={() => setNovo({ open: true })}><Plus className="mr-1 h-4 w-4" /> Negócio</Button>
          </div>
        </div>

        <FiltrosFunil campos={camposFiltro} ativo={filtroAtivo} setAtivo={setFiltroAtivo} rascunho={rascunho} setRascunho={setRascunho} />

        {loadingMeta || isLoading ? (
          <div className="flex gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} className="h-96 w-72" />)}</div>
        ) : visao === "lista" ? (
          <FunilLista
            cards={visiveis} stages={stages} fields={meta?.fields ?? []} labels={meta?.labels ?? []} today={today} selecao={selecao} alternar={alternar}
            setSelecao={setSelecao} userName={userName} onAbrir={(id) => nav(`/vendas/negocio/${id}`)} onAgendar={setAgendar}
          />
        ) : (
          <div className="flex min-h-0 flex-1 gap-3 overflow-x-auto pb-2">
            {stages.map((st) => {
              const lista = porEtapa.get(st.id) ?? [];
              const lim = limite[st.id] ?? POR_COLUNA;
              const total = lista.reduce((s, c) => s + (Number(c.value) || 0), 0);
              return (
                <div
                  key={st.id}
                  className={cn("flex w-72 shrink-0 flex-col rounded-xl bg-card/70", overStage === st.id && "ring-2 ring-primary")}
                  onDragOver={(e) => { e.preventDefault(); setOverStage(st.id); }}
                  onDragLeave={() => setOverStage((o) => (o === st.id ? null : o))}
                  onDrop={() => soltar(st.id)}
                >
                  <div className="px-3 pb-1 pt-2.5">
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-2 text-[15px] font-semibold text-white">
                        {selecao && lista.length > 0 && (
                          <Checkbox checked={lista.every((c) => selecao.has(c.id))} onCheckedChange={(v) => setSelecao((s) => {
                            const n = new Set(s ?? []);
                            for (const c of lista) { if (v) n.add(c.id); else n.delete(c.id); }
                            return n;
                          })} aria-label="Selecionar a coluna" />
                        )}
                        {st.name}
                      </span>
                      <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setNovo({ open: true, stage: st.id })}><Plus className="h-4 w-4" /></Button>
                    </div>
                    <div className="text-[13px] text-slate-400">{formatMoney(total)} · {lista.length} negócios</div>
                  </div>
                  <div className="flex-1 space-y-2 overflow-y-auto p-2">
                    {lista.slice(0, lim).map((c) => (
                      <div
                        key={c.id}
                        draggable={status === "open" && c.status === "open" && !selecao}
                        onDragStart={() => setDragId(c.id)}
                        onDragEnd={() => { setDragId(null); setOverStage(null); }}
                        onClick={() => (selecao ? alternar(c.id) : nav(`/vendas/negocio/${c.id}`))}
                        className={cn("cursor-pointer rounded-md border border-white/[0.06] bg-[hsl(220_13%_15%)] px-3 py-2.5 shadow-sm transition hover:bg-[hsl(220_13%_18%)]", dragId === c.id && "opacity-50", selecao?.has(c.id) && "border-primary ring-1 ring-primary")}
                      >
                        {c.labels.length > 0 && (
                          <div className="mb-1.5 flex gap-1">
                            {c.labels.map((l) => (
                              <span key={l} title={l} className={cn("h-1 w-7 rounded-full", LABEL_BAR[meta?.labels.find((x) => x.name === l)?.color ?? "gray"] ?? LABEL_BAR.gray)} />
                            ))}
                          </div>
                        )}
                        <div className="flex items-start justify-between gap-2">
                          <span className="flex min-w-0 items-start gap-2">
                            {selecao && <Checkbox className="mt-0.5" checked={selecao.has(c.id)} onClick={(e) => e.stopPropagation()} onCheckedChange={() => alternar(c.id)} />}
                            <span className="min-w-0">
                              <span className="line-clamp-2 text-[14px] font-semibold leading-snug text-white">{c.title}</span>
                              {c.person_name && c.person_name !== c.title && <span className="mt-0.5 block truncate text-[13px] text-slate-400">{c.person_name}</span>}
                            </span>
                          </span>
                          {status === "open" && !selecao && (
                            <button
                              type="button"
                              className="-m-1 shrink-0 rounded p-1 hover:bg-white/10"
                              onClick={(e) => { e.stopPropagation(); setAgendar(c); }}
                              title={c.open_activities === 0
                                ? "Sem atividade agendada. Clique para agendar"
                                : `${[c.next_subject, c.next_date ? formatDateBR(c.next_date) : null, c.next_time?.slice(0, 5)].filter(Boolean).join(" · ")}. Clique para agendar outra`}
                            >
                              {c.open_activities === 0
                                ? <AlertTriangle className="h-4 w-4 text-amber-500" />
                                : <Clock className={cn("h-4 w-4", c.overdue ? "text-destructive" : c.next_date === today ? "text-emerald-500" : "text-muted-foreground")} />}
                            </button>
                          )}
                        </div>
                        {detalhes && cardFields.map((f) => {
                          const t = fieldText(c.fields?.[f.key], f.type);
                          return t ? <div key={f.key} className="mt-0.5 truncate text-xs text-slate-400">{f.label}: <span className="text-slate-200">{t}</span></div> : null;
                        })}
                        <div className="mt-2 flex items-center gap-1.5 text-xs text-slate-400">
                          {userName(c.owner_id) && (
                            <span title={userName(c.owner_id) ?? ""} className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-600 text-[9px] font-semibold text-white">{iniciais(userName(c.owner_id))}</span>
                          )}
                          <span className="text-[13px] font-medium text-slate-200">{formatMoney(c.value)}</span>
                          {!detalhes && sdrField && fieldText(c.fields?.[sdrField.key], sdrField.type) && (
                            <span className="truncate">· SDR {fieldText(c.fields?.[sdrField.key], sdrField.type)}</span>
                          )}
                          {status === "open" ? (
                            st.rotten_days && diasNaEtapa(c.stage_changed_at) > st.rotten_days
                              ? <span className="ml-auto text-[10px] text-destructive" title="Parado na etapa além do prazo">{diasNaEtapa(c.stage_changed_at)}d</span>
                              : null
                          ) : <span className="ml-auto text-[10px]">{formatDateBR((c.won_at ?? c.lost_at ?? "").slice(0, 10))}</span>}
                        </div>
                        {status === "lost" && c.lost_reason && <Badge variant="outline" className="mt-1 text-[10px]">{c.lost_reason}</Badge>}
                      </div>
                    ))}
                    {lista.length > lim && (
                      <Button variant="ghost" size="sm" className="w-full" onClick={() => setLimite((l) => ({ ...l, [st.id]: lim + POR_COLUNA }))}>
                        Mostrar mais {Math.min(POR_COLUNA, lista.length - lim)}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {selecao && selecao.size > 0 && (
          <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center p-4">
            <div className="flex flex-wrap items-center gap-2 rounded-xl border bg-card p-3 shadow-lg">
              <span className="px-2 text-sm font-medium">{selecao.size} selecionado(s)</span>
              <Select value="" onValueChange={(v) => moverVarios(Number(v))} disabled={emMassa}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Mover para" /></SelectTrigger>
                <SelectContent>{stages.map((st) => <SelectItem key={st.id} value={String(st.id)}>{st.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value="" onValueChange={(l) => void emLote(`Etiqueta ${l}`, (c) => (c.labels.includes(l) ? null : { labels: [...c.labels, l] }))} disabled={emMassa}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Pôr etiqueta" /></SelectTrigger>
                <SelectContent>{(meta?.labels ?? []).map((l) => <SelectItem key={l.name} value={l.name}>{l.name}</SelectItem>)}</SelectContent>
              </Select>
              <Select value="" onValueChange={(u) => void emLote("Proprietário trocado", () => ({ owner_id: u }))} disabled={emMassa}>
                <SelectTrigger className="w-40"><SelectValue placeholder="Trocar proprietário" /></SelectTrigger>
                <SelectContent>{(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name}</SelectItem>)}</SelectContent>
              </Select>
              <Button variant="outline" className="text-rose-600" onClick={() => setPerderVarios(true)} disabled={emMassa}>Marcar perdido</Button>
              <Button variant="ghost" onClick={() => setSelecao(new Set())} disabled={emMassa}>Limpar</Button>
            </div>
          </div>
        )}

        {dragId && (
          <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center gap-4 p-4">
            {(["lost", "won"] as const).map((t) => (
              <div
                key={t}
                onDragOver={(e) => { e.preventDefault(); setOverStage(t); }}
                onDrop={() => soltar(t)}
                className={cn("flex h-16 w-60 items-center justify-center rounded-xl border-2 border-dashed text-sm font-semibold shadow-lg backdrop-blur",
                  t === "won" ? "border-emerald-500 bg-emerald-500/10 text-emerald-700" : "border-rose-500 bg-rose-500/10 text-rose-700",
                  overStage === t && "scale-105")}
              >
                {t === "won" ? "GANHO" : "PERDIDO"}
              </div>
            ))}
          </div>
        )}
      </div>

      <NewDealDialog open={novo.open} onOpenChange={(o) => setNovo({ open: o })} pipelineId={pipelineId} stageId={novo.stage} />
      <ActivityDialog open={!!agendar} onOpenChange={(o) => !o && setAgendar(null)} dealId={agendar?.id ?? null} personId={agendar?.person_id ?? null} />
      <LostDialog open={perderVarios} onOpenChange={setPerderVarios} emMassa
        campos={[...new Set(cards.filter((c) => selecao?.has(c.id)).flatMap((c) => missingKeys(c, pipeline?.lost_required_fields)))]}
        onConfirm={(reason, vals) => void perderEmLote(reason, vals)} />
      <LostDialog open={!!perder} onOpenChange={(o) => !o && setPerder(null)} campos={perder ? missingKeys(perder, pipeline?.lost_required_fields) : []}
        onConfirm={(reason, vals) => perder && void salvarPendente(perder, vals, { status: "lost", lost_reason: reason })} />
      <RequiredDialog open={!!pendente} titulo={pendente?.titulo ?? ""} botao={pendente?.botao ?? ""} keys={pendente?.keys ?? []} onCancel={() => setPendente(null)}
        onConfirm={(vals) => { if (pendente) void salvarPendente(pendente.card, vals, pendente.patch); setPendente(null); }} />
    </DashboardLayout>
  );
}
