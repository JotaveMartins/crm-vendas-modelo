import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { crm, useCrmMeta, useCrmSettings, useCrmWebhooksEmUso } from "@/hooks/useCrm";
import { invokeFn, useGoogleStatus } from "@/hooks/useCrmIntegracoes";
import { cn } from "@/lib/utils";
import { viradaPassos, type ViradaEstado } from "@/lib/crm";

type Conferencia = { abertos_por_etapa: Record<string, number>; ganhos: number; perdidos: number };

const contar = async (build: (q: ReturnType<typeof crm.from>) => unknown) => {
  const { count, error } = await (build(crm.from("crm_deals").select("id", { count: "exact", head: true }).is("deleted_at", null)) as Promise<{ count: number | null; error: unknown }>);
  if (error) throw error;
  return count ?? 0;
};

/** Painel da virada: compara o Pipedrive com o CRM e guia o passo a passo. */
export default function VendasVirada() {
  const qc = useQueryClient();
  const { data: meta } = useCrmMeta();
  const { data: settings } = useCrmSettings();
  const { data: webhooksUsados = [] } = useCrmWebhooksEmUso();
  const { data: google } = useGoogleStatus();
  const [conf, setConf] = useState<Conferencia | null>(null);
  const [conferindo, setConferindo] = useState(false);

  const crmTotais = useQuery({
    queryKey: ["crm", "virada", "totais"],
    enabled: !!meta,
    queryFn: async () => {
      const porEtapa: Record<string, number> = {};
      for (const s of meta!.stages) porEtapa[s.id] = await contar((q) => q.eq("status", "open").eq("stage_id", s.id));
      const [ganhos, perdidos] = await Promise.all([contar((q) => q.eq("status", "won")), contar((q) => q.eq("status", "lost"))]);
      const cards = await crm.from("crm_deal_cards").select("id, stage_id, person_id, person_phone, owner_id, open_activities").eq("status", "open").limit(20000);
      if (cards.error) throw cards.error;
      const rows = (cards.data ?? []) as { stage_id: number; person_id: number | null; person_phone: string | null; owner_id: string | null; open_activities: number }[];
      const cadencia = new Set(meta!.stages.filter((s) => s.code === "CA").map((s) => s.id));
      const ramais = await crm.from("crm_user_settings").select("user_id").not("api4com_extension", "is", null);
      return {
        porEtapa, ganhos, perdidos,
        semPessoa: rows.filter((r) => !r.person_id).length,
        semTelefone: rows.filter((r) => r.person_id && !r.person_phone).length,
        semDono: rows.filter((r) => !r.owner_id).length,
        cadenciaParada: rows.filter((r) => cadencia.has(r.stage_id) && r.open_activities === 0).length,
        ramais: (ramais.data ?? []).length,
      };
    },
  });

  const conferir = async () => {
    setConferindo(true);
    try {
      const r = await invokeFn<Conferencia & { success: boolean }>("crm-import-pipedrive", { conferir: true });
      setConf(r);
      qc.invalidateQueries({ queryKey: ["crm", "virada"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setConferindo(false);
    }
  };

  const manual = (settings?.virada_checklist as Record<string, boolean> | undefined) ?? {};
  const marcar = async (key: string, v: boolean) => {
    const { error } = await crm.from("crm_settings").upsert({ key: "virada_checklist", value: { ...manual, [key]: v }, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["crm", "settings"] });
  };

  const t = crmTotais.data;
  const linhas = (meta?.stages ?? []).filter((s) => s.code).map((s) => ({
    id: s.id,
    nome: `${meta?.pipelines.find((p) => p.id === s.pipeline_id)?.name ?? ""} / ${s.name}`,
    pd: conf?.abertos_por_etapa[s.id],
    os: t?.porEtapa[s.id],
  }));
  linhas.push({ id: -1, nome: "Ganhos (todos os funis)", pd: conf?.ganhos, os: t?.ganhos });
  linhas.push({ id: -2, nome: "Perdidos (todos os funis)", pd: conf?.perdidos, os: t?.perdidos });
  const diferencas = conf && t ? linhas.filter((l) => l.pd !== l.os).length : null;

  const estado: ViradaEstado = {
    importado: !!(settings?.import_cursor as Record<string, string> | undefined)?.deals,
    conferido: diferencas === 0,
    agendas: google?.length ?? 0,
    ramais: t?.ramais ?? 0,
    webhooks: webhooksUsados.filter(({ key }) => String(settings?.[key] ?? "").startsWith("http")).length,
    webhooksTotal: webhooksUsados.length,
    automacoes: settings?.automacoes_ativas === true,
    google: settings?.google_agenda_ativa === true,
    whatsapp: settings?.whatsapp_envio_ativo === true,
    paineis: settings?.espelhar_paineis === true,
    manual,
  };
  const passos = viradaPassos(estado);

  return (
    <DashboardLayout title="Vendas">
      <div className="max-w-5xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Virada do Pipedrive</h1>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle className="text-base">Pipedrive x CRM</CardTitle>
              <CardDescription>Negócios abertos por etapa, ganhos e perdidos. Rode "Atualizar do Pipedrive" em Configurações antes de conferir.</CardDescription>
            </div>
            <Button size="sm" onClick={conferir} disabled={conferindo}><RefreshCw className={cn("mr-1 h-4 w-4", conferindo && "animate-spin")} />{conferindo ? "Conferindo..." : "Conferir agora"}</Button>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm">
              <thead><tr className="border-b text-left text-muted-foreground"><th className="py-2">Etapa</th><th className="text-right">Pipedrive</th><th className="text-right">CRM</th><th className="text-right">Diferença</th></tr></thead>
              <tbody>
                {linhas.map((l) => {
                  const dif = l.pd !== undefined && l.os !== undefined ? l.os - l.pd : null;
                  return (
                    <tr key={l.id} className="border-b last:border-0">
                      <td className="py-2">{l.nome}</td>
                      <td className="text-right tabular-nums">{l.pd ?? "-"}</td>
                      <td className="text-right tabular-nums">{l.os ?? "-"}</td>
                      <td className={cn("text-right tabular-nums font-medium", dif === 0 && "text-emerald-600", dif && "text-destructive")}>{dif === null ? "-" : dif > 0 ? `+${dif}` : dif}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {diferencas !== null && <p className={cn("mt-3 text-sm", diferencas ? "text-destructive" : "text-emerald-600")}>{diferencas ? `${diferencas} linha(s) com diferença. Rode a importação de novo e confira outra vez.` : "Tudo batendo."}</p>}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Qualidade dos dados (negócios abertos)</CardTitle></CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-4">
            {[["Sem pessoa", t?.semPessoa], ["Pessoa sem telefone", t?.semTelefone], ["Sem proprietário", t?.semDono], ["Em Cadência sem tarefa aberta", t?.cadenciaParada]].map(([l, v]) => (
              <div key={String(l)} className="rounded-md border p-3">
                <div className="text-2xl font-bold tabular-nums">{v ?? "-"}</div>
                <div className="text-xs text-muted-foreground">{l}</div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Passo a passo</CardTitle>
            <CardDescription>Os itens automáticos se marcam sozinhos. Os manuais você marca quando fizer.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2">
            {passos.map((p, i) => (
              <div key={p.key} className="flex items-start gap-3 rounded-md border p-3">
                {p.auto
                  ? (p.feito ? <CheckCircle2 className="mt-0.5 h-5 w-5 text-emerald-600" /> : <Circle className="mt-0.5 h-5 w-5 text-muted-foreground" />)
                  : <Checkbox className="mt-0.5" checked={p.feito} onCheckedChange={(c) => marcar(p.key, !!c)} />}
                <div className="min-w-0 flex-1">
                  <div className="font-medium">{i + 1}. {p.titulo} {p.opcional && <Badge variant="outline" className="ml-1 text-[10px]">se já estiver pronto</Badge>}</div>
                  <div className="text-sm text-muted-foreground">{p.detalhe}</div>
                </div>
                {p.link && <Button size="sm" variant="ghost" asChild><Link to={p.link}>Abrir</Link></Button>}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  );
}
