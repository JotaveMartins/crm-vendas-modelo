import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { ArrowLeft, MessageCircle, Phone, Plus, StickyNote } from "lucide-react";
import { toast } from "sonner";
import { InlineField } from "@/components/crm/FieldInput";
import { ActivityItem } from "@/components/crm/ActivityItem";
import { WhatsappConversa } from "@/components/crm/WhatsappConversa";
import { ActivityDialog, NewDealDialog } from "@/components/crm/CrmDialogs";
import { crm, useCrmMeta, useToggleActivity } from "@/hooks/useCrm";
import { callViaApi4com, useMyCrmUserSettings } from "@/hooks/useCrmIntegracoes";
import { formatDateBR, formatMoney, htmlToText, whatsappLink, type CrmActivity, type CrmDeal, type CrmNote, type CrmPerson } from "@/lib/crm";

type DealResumo = Pick<CrmDeal, "id" | "title" | "status" | "value" | "currency" | "stage_id" | "pipeline_id" | "owner_id" | "created_at">;

function usePessoa(id: number) {
  return useQuery({
    queryKey: ["crm", "person", id],
    enabled: Number.isFinite(id),
    queryFn: async () => {
      const p = await crm.from("crm_people").select("*").eq("id", id).maybeSingle();
      if (p.error) throw p.error;
      const d = await crm.from("crm_deals").select("id, title, status, value, currency, stage_id, pipeline_id, owner_id, created_at")
        .eq("person_id", id).is("deleted_at", null).order("created_at", { ascending: false });
      if (d.error) throw d.error;
      const deals = (d.data ?? []) as DealResumo[];
      const ids = deals.map((x) => x.id);
      const filtro = ids.length ? `person_id.eq.${id},deal_id.in.(${ids.join(",")})` : `person_id.eq.${id}`;
      const [a, n] = await Promise.all([
        crm.from("crm_activities").select("*").or(filtro).is("deleted_at", null).order("due_date", { ascending: false, nullsFirst: false }).limit(500),
        crm.from("crm_notes").select("*").or(filtro).is("deleted_at", null).order("created_at", { ascending: false }).limit(300),
      ]);
      for (const x of [a, n]) if (x.error) throw x.error;
      return { person: p.data as CrmPerson | null, deals, activities: a.data as CrmActivity[], notes: n.data as CrmNote[] };
    },
  });
}

export default function VendasPessoa() {
  const { id: rawId } = useParams();
  const id = Number(rawId);
  const nav = useNavigate();
  const qc = useQueryClient();
  const { data: meta } = useCrmMeta();
  const { data, isLoading } = usePessoa(id);
  const { data: mine } = useMyCrmUserSettings();
  const toggle = useToggleActivity();
  const [atividade, setAtividade] = useState<{ open: boolean; activity?: CrmActivity | null }>({ open: false });
  const [novoNegocio, setNovoNegocio] = useState(false);

  const person = data?.person;
  const deals = useMemo(() => data?.deals ?? [], [data]);
  const dealTitle = (did: number | null) => deals.find((d) => d.id === did)?.title ?? null;
  const stageName = (sid: number) => meta?.stages.find((s) => s.id === sid)?.name ?? "";
  const userName = (uid: string | null) => meta?.users.find((u) => u.id === uid)?.full_name ?? null;
  const recarregar = () => qc.invalidateQueries({ queryKey: ["crm", "person", id] });

  const abertas = useMemo(() => (data?.activities ?? []).filter((a) => !a.done)
    .sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999")), [data]);
  const historico = useMemo(() => {
    const itens: { when: string; a?: CrmActivity; n?: CrmNote }[] = [
      ...(data?.activities ?? []).filter((a) => a.done).map((a) => ({ when: a.done_at ?? a.due_date ?? a.created_at, a })),
      ...(data?.notes ?? []).map((n) => ({ when: n.created_at, n })),
    ];
    return itens.sort((x, y) => y.when.localeCompare(x.when));
  }, [data]);

  const salvar = async (patch: Record<string, unknown>) => {
    if (!person) return;
    const { error } = await crm.from("crm_people").update(patch).eq("id", person.id);
    if (error) return toast.error(error.message);
    recarregar();
  };

  if (isLoading) return <DashboardLayout title="Vendas"><Skeleton className="h-64 w-full" /></DashboardLayout>;
  if (!person) return (
    <DashboardLayout title="Vendas">
      <p className="text-muted-foreground">Pessoa não encontrada. <Link to="/vendas/pessoas" className="text-primary hover:underline">Voltar para Pessoas</Link></p>
    </DashboardLayout>
  );

  const wa = whatsappLink(person.phone);
  const abertos = deals.filter((d) => d.status === "open").length;
  const ganhos = deals.filter((d) => d.status === "won");

  return (
    <DashboardLayout title="Vendas">
      <div className="space-y-4">
        <div className="flex flex-wrap items-start gap-3">
          <Button variant="ghost" size="icon" onClick={() => nav(-1)}><ArrowLeft className="h-4 w-4" /></Button>
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight">{person.name}</h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span>{deals.length} {deals.length === 1 ? "negócio" : "negócios"}</span>
              <span>· {abertos} em aberto</span>
              {ganhos.length > 0 && <span>· {ganhos.length} ganho{ganhos.length > 1 ? "s" : ""}</span>}
              <span>· desde {formatDateBR(person.created_at)}</span>
            </div>
          </div>
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => setAtividade({ open: true })}><Plus className="mr-1 h-4 w-4" /> Atividade</Button>
            <Button onClick={() => setNovoNegocio(true)}><Plus className="mr-1 h-4 w-4" /> Negócio</Button>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[440px_1fr] 2xl:grid-cols-[520px_1fr]">
          <div className="space-y-3">
            <section className="rounded-xl bg-card/70 p-4">
              <h2 className="mb-2 text-[15px] font-semibold text-white">Dados da pessoa</h2>
              <InlineField label="Nome" field={{ type: "text", options: [], label: "Nome" }} value={person.name} onCommit={(v) => v && salvar({ name: v })} />
              <div className="relative">
                <InlineField label="Telefone" field={{ type: "phone", options: [], label: "Telefone" }} value={person.phone} onCommit={(v) => salvar({ phone: v })} />
                {person.phone && (
                  <div className="absolute right-6 top-1/2 flex -translate-y-1/2 gap-0.5">
                    {wa && <Button size="icon" variant="ghost" className="h-6 w-6 text-emerald-500" asChild><a href={wa} target="_blank" rel="noreferrer" title="WhatsApp"><MessageCircle className="h-3.5 w-3.5" /></a></Button>}
                    {mine?.api4com_extension
                      ? <Button size="icon" variant="ghost" className="h-6 w-6 text-sky-500" title="Ligar pela API4com" onClick={() => callViaApi4com(person.phone!, deals.find((d) => d.status === "open")?.id ?? deals[0]?.id)}><Phone className="h-3.5 w-3.5" /></Button>
                      : <Button size="icon" variant="ghost" className="h-6 w-6" asChild><a href={`tel:${person.phone.replace(/[^\d+]/g, "")}`} title="Ligar"><Phone className="h-3.5 w-3.5" /></a></Button>}
                  </div>
                )}
              </div>
              <InlineField label="E-mail" field={{ type: "email", options: [], label: "E-mail" }} value={person.email} onCommit={(v) => salvar({ email: v })} />
              <InlineField label="Instagram" field={{ type: "text", options: [], label: "Instagram" }} value={person.instagram} onCommit={(v) => salvar({ instagram: v })} />
              {person.phones?.length > 1 && (
                <p className="pt-2 text-[12px] text-slate-400">Outros telefones: {person.phones.filter((t) => t !== person.phone).join(", ")}</p>
              )}
            </section>

            <section className="rounded-xl bg-card/70 p-4">
              <h2 className="mb-2 text-[15px] font-semibold text-white">Negócios <span className="ml-1 rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-slate-400">{deals.length}</span></h2>
              <div className="space-y-1">
                {deals.map((d) => (
                  <Link key={d.id} to={`/vendas/negocio/${d.id}`} className="block rounded-lg px-2 py-1.5 hover:bg-muted/60">
                    <div className="flex items-center gap-2">
                      <span className="min-w-0 flex-1 truncate text-[14px] text-white">{d.title}</span>
                      {d.status === "won" && <Badge className="bg-emerald-600">Ganho</Badge>}
                      {d.status === "lost" && <Badge variant="destructive">Perdido</Badge>}
                    </div>
                    <div className="text-[12px] text-slate-400">{formatMoney(d.value, d.currency)} · {stageName(d.stage_id)}{userName(d.owner_id) ? ` · ${userName(d.owner_id)}` : ""}</div>
                  </Link>
                ))}
                {deals.length === 0 && <p className="text-[13px] text-muted-foreground">Nenhum negócio.</p>}
              </div>
            </section>
          </div>

          <div className="space-y-4">
            <section className="rounded-xl border bg-card p-3">
              <h2 className="mb-2 flex items-center gap-1 text-sm font-semibold text-white"><MessageCircle className="h-4 w-4 text-emerald-500" />WhatsApp</h2>
              <WhatsappConversa telefones={[person.phone, ...(person.phones ?? [])]} nome={person.name} />
            </section>
            <div>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">PLANEJADO ({abertas.length})</h2>
              <div className="space-y-2">
                {abertas.map((a) => (
                  <ActivityItem key={a.id} activity={a} personName={person.name} personPhone={person.phone} dealTitle={dealTitle(a.deal_id)} dealId={a.deal_id}
                    onToggle={(done) => toggle.mutate({ id: a.id, done, dealId: a.deal_id }, { onSuccess: recarregar })} onEdit={() => setAtividade({ open: true, activity: a })} />
                ))}
                {abertas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma atividade agendada.</p>}
              </div>
            </div>
            <div>
              <h2 className="mb-2 text-sm font-semibold text-muted-foreground">HISTÓRICO</h2>
              <div className="space-y-2">
                {historico.map((it) => it.a ? (
                  <ActivityItem key={"a" + it.a.id} compact activity={it.a} personName={person.name} personPhone={person.phone} dealTitle={dealTitle(it.a.deal_id)} dealId={it.a.deal_id}
                    onToggle={(done) => toggle.mutate({ id: it.a!.id, done, dealId: it.a!.deal_id }, { onSuccess: recarregar })} onEdit={() => setAtividade({ open: true, activity: it.a })} />
                ) : it.n ? (
                  <div key={"n" + it.n.id} className="rounded-lg border border-amber-500/30 bg-amber-500/5 p-3 text-sm">
                    <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <StickyNote className="h-3 w-3" />{new Date(it.n.created_at).toLocaleString("pt-BR")}
                      {userName(it.n.created_by) ? ` · ${userName(it.n.created_by)}` : ""}
                      {it.n.deal_id && dealTitle(it.n.deal_id) && <Link to={`/vendas/negocio/${it.n.deal_id}`} className="text-primary hover:underline">· {dealTitle(it.n.deal_id)}</Link>}
                    </div>
                    <p className="whitespace-pre-wrap">{htmlToText(it.n.content)}</p>
                  </div>
                ) : null)}
                {historico.length === 0 && <p className="text-sm text-muted-foreground">Nada por aqui ainda.</p>}
              </div>
            </div>
          </div>
        </div>
      </div>
      <ActivityDialog open={atividade.open} onOpenChange={(o) => { setAtividade({ open: o }); if (!o) recarregar(); }}
        dealId={atividade.activity?.deal_id ?? deals.find((d) => d.status === "open")?.id ?? deals[0]?.id ?? null} personId={person.id} activity={atividade.activity} />
      <NewDealDialog open={novoNegocio} onOpenChange={setNovoNegocio} pessoa={{ id: person.id, name: person.name }}
        pipelineId={deals.find((d) => d.status === "open")?.pipeline_id ?? meta?.pipelines[0]?.id ?? null} />
    </DashboardLayout>
  );
}
