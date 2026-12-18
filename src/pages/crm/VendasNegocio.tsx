import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ArrowLeft, ChevronDown, Search, CalendarPlus, MessageCircle, Phone, Plus, StickyNote, Trash2, ArrowRightLeft, Trophy, XCircle, Pencil, Settings2, Mail } from "lucide-react";
import { toast } from "sonner";
import { InlineField } from "@/components/crm/FieldInput";
import { LabelPicker } from "@/components/crm/LabelPicker";
import { lembrarNegocio } from "@/components/crm/CrmBusca";
import { ActivityItem } from "@/components/crm/ActivityItem";
import { WhatsappConversa } from "@/components/crm/WhatsappConversa";
import { NotaCard } from "@/components/crm/NotaCard";
import { ActivityDialog, EmailDialog, LostDialog, RequiredDialog } from "@/components/crm/CrmDialogs";
import { crm, salvarComObrigatorios, setDealField, useAddNote, useCrmDeal, useCrmInvalidate, useCrmMeta, useCrmTimeline, useToggleActivity, useUpdateDeal } from "@/hooks/useCrm";
import { useAuth } from "@/contexts/AuthContext";
import { PersonalizarCampos } from "@/components/crm/PersonalizarCampos";
import { callViaApi4com, useMyCrmUserSettings } from "@/hooks/useCrmIntegracoes";
import { cn } from "@/lib/utils";
import { camposPreencher, diasPorEtapa, isEmpty, formatMoney, missingKeys, whatsappLink, type CrmActivity, type CrmEvent, type CrmNote, type CrmStage } from "@/lib/crm";

export default function VendasNegocio() {
  const { id: rawId } = useParams();
  const id = Number(rawId);
  const nav = useNavigate();
  const { isAdmin } = useAuth();
  const { data: meta } = useCrmMeta();
  const { data, isLoading } = useCrmDeal(id);
  const { data: tl } = useCrmTimeline(id);
  const { data: mine } = useMyCrmUserSettings();
  const ramal = !!mine?.api4com_extension;
  const update = useUpdateDeal();
  const toggle = useToggleActivity();
  const addNote = useAddNote();
  const inv = useCrmInvalidate();
  const [nota, setNota] = useState("");
  const [atividade, setAtividade] = useState<{ open: boolean; activity?: CrmActivity | null }>({ open: false });
  const [perder, setPerder] = useState(false);
  const [emailAberto, setEmailAberto] = useState(false);
  const [obrig, setObrig] = useState<{ titulo: string; botao: string; keys: string[]; patch: Record<string, unknown> } | null>(null);
  const [preencherAberto, setPreencherAberto] = useState(true);
  const [editTitle, setEditTitle] = useState<string | null>(null);
  const [abertos, setAbertos] = useState<Record<string, boolean>>({});
  const [filtroCampos, setFiltroCampos] = useState("");
  const [personalizar, setPersonalizar] = useState(false);
  const [filtroHist, setFiltroHist] = useState<"tudo" | "atividades" | "anotacoes" | "ligacoes" | "alteracoes">("tudo");

  const deal = data?.deal;
  const person = data?.person;
  const stages = useMemo(() => (meta?.stages ?? []).filter((s) => s.pipeline_id === deal?.pipeline_id).sort((a, b) => a.position - b.position), [meta, deal]);
  const grupos = useMemo(() => {
    const g = new Map<string, NonNullable<typeof meta>["fields"]>();
    for (const f of meta?.fields ?? []) g.set(f.group_name, [...(g.get(f.group_name) ?? []), f]);
    return [...g.entries()];
  }, [meta]);
  const fieldLabel = (k: string | null) => meta?.fields.find((f) => f.key === k)?.label ?? k ?? "";
  const stageName = (sid: string | null) => meta?.stages.find((s) => String(s.id) === sid)?.name ?? sid ?? "";
  const userName = (uid: string | null) => meta?.users.find((u) => u.id === uid)?.full_name ?? null;

  useEffect(() => {
    if (deal) lembrarNegocio({ id: deal.id, title: deal.title, subtitle: [person?.name, meta?.stages.find((x) => x.id === deal.stage_id)?.name].filter(Boolean).join(" · ") });
  }, [deal, person, meta]);

  if (isLoading) return <DashboardLayout title="Vendas"><Skeleton className="h-96" /></DashboardLayout>;
  if (!deal) return <DashboardLayout title="Vendas"><p>Negócio não encontrado.</p></DashboardLayout>;

  const pipelineDoDeal = meta?.pipelines.find((p) => p.id === deal.pipeline_id);
  // Campos obrigatórios, como no Pipedrive: se faltar algo, abre o diálogo para preencher e já aplica a mudança.
  const comObrigatorios = (keys: string[] | undefined, titulo: string, botao: string, patch: Record<string, unknown>) => {
    const faltam = missingKeys(deal, keys);
    if (faltam.length) { setObrig({ titulo, botao, keys: faltam, patch }); return; }
    update.mutate({ id, patch });
  };
  const mover = (st: CrmStage) => {
    if (st.id === deal.stage_id) return;
    comObrigatorios(st.required_fields, `Para ir para ${st.name}`, "Salvar e mover", { stage_id: st.id });
  };
  const ganhar = () => comObrigatorios(pipelineDoDeal?.won_required_fields, "Para marcar como ganho", "Salvar e marcar ganho", { status: "won" });
  const confirmarObrig = async (vals: Record<string, unknown>) => {
    if (!obrig) return;
    try { await salvarComObrigatorios(id, vals, obrig.patch); setObrig(null); inv(id); } catch (e) { toast.error((e as Error).message); }
  };
  const salvarCampo = async (key: string, v: unknown) => {
    try { await setDealField(id, key, v); inv(id); } catch (e) { toast.error((e as Error).message); }
  };
  const salvarPessoa = async (patch: Record<string, unknown>) => {
    if (!person) return;
    const { error } = await crm.from("crm_people").update(patch).eq("id", person.id);
    if (error) toast.error(error.message); else inv(id);
  };
  const excluir = async () => {
    if (!confirm("Mover este negócio para a lixeira?")) return;
    const { error } = await crm.from("crm_deals").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    if (error) toast.error(error.message); else { inv(id); nav("/vendas"); }
  };

  const abertas = (tl?.activities ?? []).filter((a) => !a.done);
  type Item = { at: string; kind: "atividade" | "nota" | "evento"; a?: CrmActivity; n?: CrmNote; e?: CrmEvent };
  const historico: Item[] = [
    ...(tl?.activities ?? []).filter((a) => a.done).map((a) => ({ at: a.done_at ?? a.created_at, kind: "atividade" as const, a })),
    ...(tl?.notes ?? []).map((n) => ({ at: n.created_at, kind: "nota" as const, n })),
    ...(tl?.events ?? []).map((e) => ({ at: e.created_at, kind: "evento" as const, e })),
  ].sort((x, y) => (x.at < y.at ? 1 : -1));
  const fixadas = (tl?.notes ?? []).filter((n) => n.pinned);
  const contagem = {
    tudo: historico.length,
    atividades: historico.filter((x) => x.kind === "atividade").length,
    anotacoes: historico.filter((x) => x.kind === "nota").length,
    ligacoes: historico.filter((x) => x.a?.type === "call").length,
    alteracoes: historico.filter((x) => x.kind === "evento").length,
  };
  const historicoVisivel = historico.filter((x) => filtroHist === "tudo" || (filtroHist === "atividades" && x.kind === "atividade")
    || (filtroHist === "anotacoes" && x.kind === "nota") || (filtroHist === "ligacoes" && x.a?.type === "call") || (filtroHist === "alteracoes" && x.kind === "evento"));
  const dias = diasPorEtapa(tl?.events ?? [], deal);
  const pipeline = meta?.pipelines.find((p) => p.id === deal.pipeline_id);
  const termo = filtroCampos.trim().toLowerCase();
  const wa = whatsappLink(person?.phone);
  const stageAtual = stages.find((s) => s.id === deal.stage_id);
  const preencher = camposPreencher(deal, stages, deal.stage_id, pipelineDoDeal?.won_required_fields).filter((k) => k !== "person");

  return (
    <DashboardLayout title="Vendas">
      <div className="space-y-4">
        {/* Cabeçalho */}
        <div className="flex flex-wrap items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <div className="min-w-0 flex-1">
            {editTitle === null ? (
              <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight">
                {deal.title}
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={() => setEditTitle(deal.title)}><Pencil className="h-3.5 w-3.5" /></Button>
              </h1>
            ) : (
              <Input autoFocus className="max-w-md text-lg font-semibold" value={editTitle} onChange={(e) => setEditTitle(e.target.value)}
                onBlur={() => { if (editTitle.trim() && editTitle !== deal.title) update.mutate({ id, patch: { title: editTitle.trim() } }); setEditTitle(null); }}
                onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()} />
            )}
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{formatMoney(deal.value, deal.currency)}</span>
              {person && <span>· <Link to={`/vendas/pessoa/${person.id}`} className="hover:text-primary hover:underline">{person.name}</Link></span>}
              <span>· #{deal.id}</span>
              {deal.status === "won" && <Badge className="bg-emerald-600">Ganho</Badge>}
              {deal.status === "lost" && <Badge variant="destructive">Perdido{deal.lost_reason ? `: ${deal.lost_reason}` : ""}</Badge>}
            </div>
            <div className="mt-0.5 text-[13px] text-primary">{pipeline?.name ?? "Funil"} <span className="text-slate-500">→</span> {stageAtual?.name ?? ""}</div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Select value={deal.owner_id ?? "__"} onValueChange={(v) => update.mutate({ id, patch: { owner_id: v === "__" ? null : v } })}>
              <SelectTrigger className="h-9 w-44"><SelectValue placeholder="Proprietário" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__">Sem proprietário</SelectItem>
                {(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name}</SelectItem>)}
              </SelectContent>
            </Select>
            {deal.status === "open" ? (
              <>
                <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={ganhar}><Trophy className="mr-1 h-4 w-4" />Ganho</Button>
                <Button variant="destructive" onClick={() => setPerder(true)}><XCircle className="mr-1 h-4 w-4" />Perdido</Button>
              </>
            ) : (
              <Button variant="outline" onClick={() => update.mutate({ id, patch: { status: "open" } })}>Reabrir</Button>
            )}
            {isAdmin && <Button variant="ghost" size="icon" onClick={excluir} title="Lixeira"><Trash2 className="h-4 w-4" /></Button>}
          </div>
        </div>

        {/* Etapas, com os dias em cada uma, como no Pipedrive */}
        <div className="flex">
          {stages.map((s, i) => {
            const passou = stageAtual && s.position <= stageAtual.position;
            const d = dias[s.id];
            return (
              <button key={s.id} onClick={() => mover(s)} disabled={deal.status !== "open"}
                className={cn("relative flex-1 truncate py-1.5 pl-5 pr-3 text-[12px] font-medium transition",
                  i > 0 && "-ml-2",
                  "[clip-path:polygon(0_0,calc(100%-10px)_0,100%_50%,calc(100%-10px)_100%,0_100%,10px_50%)]",
                  i === 0 && "rounded-l-md pl-3 [clip-path:polygon(0_0,calc(100%-10px)_0,100%_50%,calc(100%-10px)_100%,0_100%)]",
                  passou ? "bg-emerald-600 text-white hover:bg-emerald-500" : "bg-muted/50 text-muted-foreground hover:bg-muted")}
                title={d !== undefined ? `${d} ${d === 1 ? "dia" : "dias"} em ${s.name}` : s.name}>
                {d !== undefined && passou ? `${d} ${d === 1 ? "dia" : "dias"} · ` : ""}{s.name}
              </button>
            );
          })}
        </div>

        <div className="grid gap-4 lg:grid-cols-[440px_1fr] 2xl:grid-cols-[520px_1fr]">
          {/* Coluna da esquerda: resumo e campos */}
          <div className="space-y-3">
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                <Input value={filtroCampos} onChange={(e) => setFiltroCampos(e.target.value)} placeholder="Filtrar campos" className="h-9 pl-9" />
              </div>
              {isAdmin && (
                <Button variant="outline" size="icon" className="h-9 w-9 shrink-0" onClick={() => setPersonalizar(true)} title="Personalizar campos" aria-label="Personalizar campos">
                  <Settings2 className="h-4 w-4" />
                </Button>
              )}
            </div>
            {!termo && deal.status === "open" && preencher.length > 0 && (
              <Collapsible open={preencherAberto} onOpenChange={setPreencherAberto} asChild>
                <section className="rounded-xl border border-amber-500/40 bg-amber-500/[0.06] p-4">
                  <CollapsibleTrigger className="flex w-full items-center justify-between text-[15px] font-semibold text-white">
                    <span>Preencher <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-medium text-amber-300">{preencher.length}</span></span>
                    <ChevronDown className={cn("h-4 w-4 text-slate-400 transition", preencherAberto && "rotate-180")} />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="pt-2">
                    {preencher.map((k) => {
                      const obrigatorioAgora = stageAtual?.required_fields.includes(k);
                      if (k === "value") return <InlineField key={k} label="Valor" field={{ type: "money", options: [], label: "Valor" }} value={null} required={obrigatorioAgora} onCommit={(v) => update.mutate({ id, patch: { value: Number(v) || 0 } })} />;
                      const f = meta?.fields.find((x) => x.key === k);
                      if (!f) return null;
                      return <InlineField key={k} label={f.label} field={f} value={deal.fields?.[k]} required={obrigatorioAgora} onCommit={(v) => salvarCampo(k, v)} />;
                    })}
                    <p className="mt-1 text-[11px] text-slate-400">Campos obrigatórios e importantes desta etapa e da próxima. Somem daqui quando preenchidos.</p>
                  </CollapsibleContent>
                </section>
              </Collapsible>
            )}
            {!termo && (
            <section className="rounded-xl bg-card/70 p-4">
              <h2 className="mb-2 text-[15px] font-semibold text-white">Resumo</h2>
              <InlineField label="Valor" field={{ type: "money", options: [], label: "Valor" }} value={deal.value || null} onCommit={(v) => update.mutate({ id, patch: { value: Number(v) || 0 } })} />
              {person ? (
                <>
                  <InlineField label="Pessoa" field={{ type: "text", options: [], label: "Nome" }} value={person.name} onCommit={(v) => v && salvarPessoa({ name: v })} />
                  <div className="relative">
                    <InlineField label="Telefone" field={{ type: "phone", options: [], label: "Telefone" }} value={person.phone} onCommit={(v) => salvarPessoa({ phone: v })} />
                    {person.phone && (
                      <div className="absolute right-6 top-1/2 flex -translate-y-1/2 gap-0.5">
                        {wa && <Button size="icon" variant="ghost" className="h-6 w-6 text-emerald-500" asChild><a href={wa} target="_blank" rel="noreferrer" title="WhatsApp"><MessageCircle className="h-3.5 w-3.5" /></a></Button>}
                        {ramal
                          ? <Button size="icon" variant="ghost" className="h-6 w-6 text-sky-500" title="Ligar pela API4com" onClick={() => callViaApi4com(person.phone!, deal.id)}><Phone className="h-3.5 w-3.5" /></Button>
                          : <Button size="icon" variant="ghost" className="h-6 w-6" asChild><a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} title="Ligar"><Phone className="h-3.5 w-3.5" /></a></Button>}
                      </div>
                    )}
                  </div>
                  <div className="relative">
                    <InlineField label="E-mail" field={{ type: "email", options: [], label: "E-mail" }} value={person.email} onCommit={(v) => salvarPessoa({ email: v })} />
                    {person.email && (
                      <div className="absolute right-6 top-1/2 flex -translate-y-1/2">
                        <Button size="icon" variant="ghost" className="h-6 w-6 text-amber-500" title="Enviar e-mail" onClick={() => setEmailAberto(true)}><Mail className="h-3.5 w-3.5" /></Button>
                      </div>
                    )}
                  </div>
                  <EmailDialog open={emailAberto} onOpenChange={setEmailAberto} dealId={deal.id} personId={person.id} para={person.email ?? ""} />
                  <Link to={`/vendas/pessoa/${person.id}`} className="mt-1 inline-block text-[13px] text-primary hover:underline">Abrir pessoa e todos os negócios dela</Link>
                </>
              ) : <p className="py-1 text-[13px] text-muted-foreground">Sem pessoa vinculada.</p>}
              <div className="grid min-h-[32px] grid-cols-[150px_1fr] items-start gap-2 pt-1">
                <span className="pt-1 text-[13px] text-slate-400">Etiquetas</span>
                <LabelPicker selected={deal.labels} onChange={(labels) => update.mutate({ id, patch: { labels } })} />
              </div>
            </section>
            )}
            {grupos.map(([grupo, todos]) => {
              const fs = termo ? todos.filter((f) => f.label.toLowerCase().includes(termo)) : todos;
              if (!fs.length) return null;
              const aberto = termo ? true : abertos[grupo] ?? grupo !== "Datas das etapas";
              const preenchidos = todos.filter((f) => !isEmpty(deal.fields?.[f.key])).length;
              return (
                <Collapsible key={grupo} open={aberto} onOpenChange={(o) => setAbertos((a) => ({ ...a, [grupo]: o }))} asChild>
                  <section className="rounded-xl bg-card/70 p-4">
                    <CollapsibleTrigger className="flex w-full items-center justify-between text-[15px] font-semibold text-white">
                      <span>{grupo} <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-slate-400">{preenchidos}/{todos.length}</span></span>
                      <ChevronDown className={cn("h-4 w-4 text-slate-400 transition", aberto && "rotate-180")} />
                    </CollapsibleTrigger>
                    <CollapsibleContent className="pt-2">
                      {fs.map((f) => (
                        <InlineField key={f.key} label={f.label} field={f} value={deal.fields?.[f.key]} required={stageAtual?.required_fields.includes(f.key)} onCommit={(v) => salvarCampo(f.key, v)} />
                      ))}
                    </CollapsibleContent>
                  </section>
                </Collapsible>
              );
            })}
          </div>

          {/* Coluna da direita: anotar, agendar, planejado e histórico */}
          <div className="space-y-4">
            <Tabs defaultValue="anotacao" className="rounded-xl border bg-card p-3">
              <TabsList className="mb-2">
                {/* Atividade abre em janela, para não ocupar a tela o tempo todo. */}
                <button type="button" onClick={() => setAtividade({ open: true })}
                  className="inline-flex items-center justify-center whitespace-nowrap rounded-sm px-3 py-1.5 text-sm font-medium text-muted-foreground transition-all hover:text-foreground">
                  <CalendarPlus className="mr-1 h-4 w-4" />Atividade
                </button>
                <TabsTrigger value="anotacao"><StickyNote className="mr-1 h-4 w-4" />Anotação</TabsTrigger>
                <TabsTrigger value="whatsapp"><MessageCircle className="mr-1 h-4 w-4" />WhatsApp</TabsTrigger>
              </TabsList>
              <TabsContent value="anotacao" className="mt-0 space-y-2">
                <Textarea rows={3} placeholder="Escreva uma anotação..." value={nota} onChange={(e) => setNota(e.target.value)} />
                <div className="flex gap-2">
                  <Button size="sm" disabled={!nota.trim() || addNote.isPending} onClick={() => addNote.mutate({ deal_id: id, person_id: deal.person_id, content: nota.trim() }, { onSuccess: () => setNota("") })}>
                    <StickyNote className="mr-1 h-4 w-4" />Salvar anotação
                  </Button>
                </div>
              </TabsContent>
              <TabsContent value="whatsapp" className="mt-0">
                <WhatsappConversa telefones={[person?.phone, ...(person?.phones ?? [])]} nome={person?.name} />
              </TabsContent>
            </Tabs>

            <div>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">FOCO</h2>
              <div className="space-y-2">
                {fixadas.map((n) => <NotaCard key={"f" + n.id} nota={n} autor={userName(n.created_by)} onChange={() => inv(id)} />)}
                {abertas.map((a) => (
                  <ActivityItem key={a.id} activity={a} personName={person?.name} personPhone={person?.phone}
                    onToggle={(done) => toggle.mutate({ id: a.id, done, dealId: id })} onEdit={() => setAtividade({ open: true, activity: a })} />
                ))}
                {abertas.length === 0 && deal.status === "open" && (
                  <p className="rounded-lg border border-dashed border-amber-500/50 p-3 text-sm text-amber-600">Nenhuma atividade agendada. Agende a próxima para o negócio não ficar parado.</p>
                )}
              </div>
            </div>

            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <h2 className="mr-2 text-sm font-semibold text-muted-foreground">HISTÓRICO</h2>
                {([["tudo", "Tudo"], ["atividades", "Atividades"], ["anotacoes", "Anotações"], ["ligacoes", "Ligações"], ["alteracoes", "Alterações"]] as const).map(([k, rot]) => (
                  <button key={k} onClick={() => setFiltroHist(k)}
                    className={cn("rounded-full px-3 py-1 text-[12px] font-medium transition", filtroHist === k ? "bg-primary text-primary-foreground" : "bg-muted/60 text-slate-300 hover:bg-muted")}>
                    {rot} <span className="opacity-70">{contagem[k]}</span>
                  </button>
                ))}
              </div>
              <div className="space-y-2">
                {historicoVisivel.map((it) => {
                  if (it.kind === "atividade" && it.a) return (
                    <ActivityItem key={"a" + it.a.id} compact activity={it.a} personName={person?.name} personPhone={person?.phone}
                      onToggle={(done) => toggle.mutate({ id: it.a!.id, done, dealId: id })} onEdit={() => setAtividade({ open: true, activity: it.a })} />
                  );
                  if (it.kind === "nota" && it.n) return <NotaCard key={"n" + it.n.id} recolher nota={it.n} autor={userName(it.n.created_by)} onChange={() => inv(id)} />;
                  if (it.e) {
                    const e = it.e;
                    const txt = e.kind === "stage" ? (e.from_value ? `Etapa: ${stageName(e.from_value)} → ${stageName(e.to_value)}` : `Entrou em ${stageName(e.to_value)}`)
                      : e.kind === "status" ? `Status: ${e.to_value?.replace("won", "Ganho").replace("lost", "Perdido").replace("open", "Reaberto")}`
                      : e.kind === "campo" ? `${fieldLabel(e.field_key)}: ${e.from_value ?? "vazio"} → ${e.to_value ?? "vazio"}`
                      : e.kind === "criado" ? "Negócio criado" : e.kind === "duplicado" ? `Cópia do negócio #${e.to_value}` : e.kind;
                    return (
                      <div key={"e" + e.id} className="flex items-center gap-2 px-1 text-xs text-muted-foreground">
                        <ArrowRightLeft className="h-3 w-3" /><span>{txt}</span>
                        <span className="ml-auto">{new Date(e.created_at).toLocaleString("pt-BR")}{userName(e.user_id) ? ` · ${userName(e.user_id)}` : ""}</span>
                      </div>
                    );
                  }
                  return null;
                })}
                {historicoVisivel.length === 0 && <p className="text-sm text-muted-foreground">Nada por aqui ainda.</p>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground"><Link to="/vendas" className="hover:underline">Voltar ao funil</Link></p>
          </div>
        </div>
      </div>

      <ActivityDialog open={atividade.open} onOpenChange={(o) => setAtividade({ open: o })} dealId={id} personId={deal.person_id} activity={atividade.activity} />
      <LostDialog open={perder} onOpenChange={setPerder} campos={missingKeys(deal, pipelineDoDeal?.lost_required_fields)}
        onConfirm={(reason, vals) => void salvarComObrigatorios(id, vals, { status: "lost", lost_reason: reason }).then(() => inv(id)).catch((e) => toast.error((e as Error).message))} />
      <RequiredDialog open={!!obrig} titulo={obrig?.titulo ?? ""} botao={obrig?.botao ?? ""} keys={obrig?.keys ?? []} onCancel={() => setObrig(null)} onConfirm={(v) => void confirmarObrig(v)} />
      <PersonalizarCampos open={personalizar} onOpenChange={setPersonalizar} />
    </DashboardLayout>
  );
}
