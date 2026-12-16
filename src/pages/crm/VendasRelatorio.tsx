import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { crm, useCrmMeta } from "@/hooks/useCrm";
import { activityTypeLabel, formatDateBR, hojeSP, periodoPreVendas, taxa } from "@/lib/crm";

type Relatorio = {
  por_dia: { dia: string; atividades: number; ligacoes: number; leads: number; agendadas: number; realizadas: number; no_show: number }[];
  por_tipo: Record<string, number>;
  totais: { atividades: number; leads: number; em_cadencia: number; agendadas: number; realizadas: number; no_show: number; media_tentativas: number | null; contatos_com_sucesso: number };
};

/** Pré-vendas: produtividade do SDR e funil de agendamento, lidos direto do CRM. */
export default function VendasRelatorio() {
  const { data: meta } = useCrmMeta();
  const [periodo, setPeriodo] = useState("7d");
  const [dono, setDono] = useState("todos");
  const { from, to } = periodoPreVendas(periodo, hojeSP());
  const { data, isLoading, error } = useQuery({
    queryKey: ["crm", "relatorio", from, to, dono],
    queryFn: async () => {
      const { data, error } = await crm.rpc("crm_report_prevendas", { _from: from, _to: to, _owner: dono === "todos" ? null : dono });
      if (error) throw error;
      return data as Relatorio;
    },
  });
  const t = data?.totais;
  const tiles: [string, string | number][] = t ? [
    ["Atividades concluídas", t.atividades],
    ["Leads novos", t.leads],
    ["Entraram em cadência", t.em_cadencia],
    ["Reuniões agendadas", t.agendadas],
    ["Reuniões realizadas", t.realizadas],
    ["No-show", t.no_show],
    ["Comparecimento", taxa(t.realizadas, t.realizadas + t.no_show)],
    ["Tentativas até o contato", t.media_tentativas ?? "-"],
  ] : [];

  return (
    <DashboardLayout title="Vendas">
      <div className="max-w-6xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Pré-vendas</h1>
            <p className="text-muted-foreground">{formatDateBR(from)} a {formatDateBR(to)}. Agendadas, realizadas e no-show contam pela data em que o negócio entrou na etapa.</p>
          </div>
          <div className="flex gap-2">
            <Select value={periodo} onValueChange={setPeriodo}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="hoje">Hoje</SelectItem>
                <SelectItem value="ontem">Ontem</SelectItem>
                <SelectItem value="7d">Últimos 7 dias</SelectItem>
                <SelectItem value="30d">Últimos 30 dias</SelectItem>
                <SelectItem value="mes">Este mês</SelectItem>
                <SelectItem value="mes_passado">Mês passado</SelectItem>
              </SelectContent>
            </Select>
            <Select value={dono} onValueChange={setDono}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todo o time</SelectItem>
                {(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.id.slice(0, 8)}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && <p className="text-destructive">{(error as Error).message}</p>}
        {isLoading ? <Skeleton className="h-64" /> : t && (
          <>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {tiles.map(([l, v]) => (
                <Card key={l}><CardContent className="p-4">
                  <div className="text-2xl font-bold tabular-nums">{v}</div>
                  <div className="text-xs text-muted-foreground">{l}</div>
                </CardContent></Card>
              ))}
            </div>

            <Card>
              <CardHeader><CardTitle className="text-base">Atividades concluídas por tipo</CardTitle></CardHeader>
              <CardContent className="flex flex-wrap gap-4 text-sm">
                {Object.entries(data!.por_tipo).sort((a, b) => b[1] - a[1]).map(([k, n]) => (
                  <span key={k}><span className="font-semibold tabular-nums">{n}</span> {activityTypeLabel(k)}</span>
                ))}
                {!Object.keys(data!.por_tipo).length && <span className="text-muted-foreground">Nenhuma no período.</span>}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-base">Por dia</CardTitle></CardHeader>
              <CardContent className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead><tr className="border-b text-left text-muted-foreground">
                    <th className="py-2">Dia</th><th className="text-right">Atividades</th><th className="text-right">Ligações</th><th className="text-right">Leads</th>
                    <th className="text-right">Agendadas</th><th className="text-right">Realizadas</th><th className="text-right">No-show</th>
                  </tr></thead>
                  <tbody>
                    {[...data!.por_dia].reverse().map((d) => (
                      <tr key={d.dia} className="border-b last:border-0">
                        <td className="py-1.5">{formatDateBR(d.dia)}</td>
                        {[d.atividades, d.ligacoes, d.leads, d.agendadas, d.realizadas, d.no_show].map((n, i) => (
                          <td key={i} className={n ? "text-right tabular-nums" : "text-right tabular-nums text-muted-foreground"}>{n}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </>
        )}
      </div>
    </DashboardLayout>
  );
}
