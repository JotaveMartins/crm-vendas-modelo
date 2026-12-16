import { useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Pencil, Zap } from "lucide-react";
import { toast } from "sonner";
import { crm, useCrmMeta, useCrmSettings } from "@/hooks/useCrm";
import { describeTrigger } from "@/lib/crm";

type Action = { type: string; subject?: string; note?: string | null; due_days?: number; skip_weekends?: boolean; minutes?: number; template?: string; template_id?: string; label?: string; text?: string; setting?: string; set?: Record<string, unknown>; [k: string]: unknown };
type LogRow = { id: number; automation_id: string; ok: boolean; detail: string | null; created_at: string; deal: { id: number; title: string } | null };
type OutboxRow = { id: number; channel: string; status: string; error: string | null; created_at: string; payload: Record<string, string | undefined>; deal: { id: number; title: string } | null };
type Automation = { id: string; name: string; group_name: string; position: number; enabled: boolean; trigger: { event: string; field?: string; to?: string }; conditions: unknown[]; actions: Action[]; updated_at: string };

const ACTION_LABEL: Record<string, string> = {
  create_activity: "Criar atividade", update_deal: "Atualizar negócio", wait: "Aguardar", add_label: "Adicionar etiqueta", remove_label: "Tirar etiqueta",
  add_note: "Criar anotação", duplicate_deal: "Duplicar negócio", webhook: "Chamar webhook", whatsapp_template: "Template do WhatsApp",
};

function resumoAcao(a: Action): string {
  switch (a.type) {
    case "create_activity": return `Criar "${a.subject}" para ${a.due_days ? `daqui a ${a.due_days} dia(s)${a.skip_weekends ? " úteis" : ""}` : "hoje"}`;
    case "wait": return `Aguardar ${a.minutes} min e conferir de novo`;
    case "update_deal": return `Atualizar ${Object.keys(a.set ?? {}).map((k) => k.replace(/^f\./, "")).join(", ")}`;
    case "add_label": return `Etiqueta ${a.label}`;
    case "whatsapp_template": return `WhatsApp: ${a.template}`;
    case "webhook": return `Webhook (${a.setting})`;
    case "add_note": return `Anotação: ${String(a.text).slice(0, 40)}`;
    default: return ACTION_LABEL[a.type] ?? a.type;
  }
}

export default function VendasAutomacoes() {
  const qc = useQueryClient();
  const { data: meta } = useCrmMeta();
  const { data: settings } = useCrmSettings();
  const { data: lista = [] } = useQuery({
    queryKey: ["crm", "automations"],
    queryFn: async () => {
      const { data, error } = await crm.from("crm_automations").select("*").order("position");
      if (error) throw error;
      return data as Automation[];
    },
  });
  const { data: log = [] } = useQuery({
    queryKey: ["crm", "automation-log"],
    queryFn: async () => (await crm.from("crm_automation_log").select("*, deal:crm_deals(id, title)").order("created_at", { ascending: false }).limit(150)).data ?? [],
  });
  const { data: fila = [] } = useQuery({
    queryKey: ["crm", "outbox"],
    queryFn: async () => (await crm.from("crm_outbox").select("*, deal:crm_deals(id, title)").order("created_at", { ascending: false }).limit(150)).data ?? [],
  });
  const [editar, setEditar] = useState<Automation | null>(null);
  const grupos = useMemo(() => {
    const m = new Map<string, Automation[]>();
    for (const a of lista) m.set(a.group_name, [...(m.get(a.group_name) ?? []), a]);
    return [...m.entries()];
  }, [lista]);
  const nomeDe = (id: string) => lista.find((a) => a.id === id)?.name ?? "";

  const alternar = async (a: Automation, enabled: boolean) => {
    const { error } = await crm.from("crm_automations").update({ enabled }).eq("id", a.id);
    if (error) toast.error(error.message); else qc.invalidateQueries({ queryKey: ["crm", "automations"] });
  };
  const ligadas = settings?.automacoes_ativas === true;

  return (
    <DashboardLayout title="Vendas">
      <div className="max-w-5xl space-y-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Automações</h1>
          <p className="text-muted-foreground">As mesmas regras do Pipedrive: cadência de entrada, No Show, resgate, disparos e webhooks. As datas "Entrou em" agora são automáticas.</p>
        </div>
        {!ligadas && (
          <Alert><Zap className="h-4 w-4" /><AlertDescription>As automações estão desligadas no geral enquanto o Pipedrive segue em uso. Ligue em Vendas &gt; Configurações no dia da virada.</AlertDescription></Alert>
        )}
        <Tabs defaultValue="regras">
          <TabsList>
            <TabsTrigger value="regras">Regras ({lista.length})</TabsTrigger>
            <TabsTrigger value="historico">Histórico</TabsTrigger>
            <TabsTrigger value="fila">Fila de envio</TabsTrigger>
          </TabsList>
          <TabsContent value="regras" className="space-y-4">
            {grupos.map(([g, autos]) => (
              <Card key={g}>
                <CardHeader className="pb-2"><CardTitle className="text-base">{g}</CardTitle></CardHeader>
                <CardContent className="divide-y p-0">
                  {autos.map((a) => (
                    <div key={a.id} className="flex items-start gap-3 px-6 py-3">
                      <Switch checked={a.enabled} onCheckedChange={(c) => alternar(a, c)} className="mt-0.5" />
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{a.name}</div>
                        <div className="text-xs text-muted-foreground">
                          Quando: {describeTrigger(a.trigger, meta?.fields ?? [], meta?.stages ?? [])}
                          {a.conditions.length ? ` · ${a.conditions.length} condição(ões)` : ""}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {a.actions.map((x, i) => <Badge key={i} variant="secondary" className="font-normal">{resumoAcao(x)}</Badge>)}
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" onClick={() => setEditar(a)}><Pencil className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </CardContent>
              </Card>
            ))}
          </TabsContent>
          <TabsContent value="historico">
            <Card><CardContent className="divide-y p-0 text-sm">
              {(log as LogRow[]).map((l) => (
                <div key={l.id} className="flex items-center gap-3 px-4 py-2">
                  <Badge variant={l.ok ? "secondary" : "destructive"}>{l.ok ? "OK" : "Erro"}</Badge>
                  <span className="flex-1">{nomeDe(l.automation_id)}{l.deal ? ` · ${l.deal.title}` : ""}{l.detail ? ` · ${l.detail}` : ""}</span>
                  <span className="text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString("pt-BR")}</span>
                </div>
              ))}
              {!log.length && <p className="p-4 text-muted-foreground">Nenhuma execução ainda.</p>}
            </CardContent></Card>
          </TabsContent>
          <TabsContent value="fila">
            <p className="mb-2 text-sm text-muted-foreground">Templates do WhatsApp ficam aqui até o número oficial estar ligado ao CRM. Webhooks mostram o que foi enviado ao n8n.</p>
            <Card><CardContent className="divide-y p-0 text-sm">
              {(fila as OutboxRow[]).map((o) => (
                <div key={o.id} className="flex items-center gap-3 px-4 py-2">
                  <Badge variant={o.status === "enviado" ? "secondary" : o.status === "pendente" ? "outline" : "destructive"}>{o.status}</Badge>
                  <span className="flex-1">{o.channel === "whatsapp_template" ? `WhatsApp: ${o.payload?.template} para ${o.payload?.to ?? "sem telefone"}` : `Webhook ${o.payload?.setting ?? o.payload?.url ?? ""}`}{o.deal ? ` · ${o.deal.title}` : ""}{o.error ? ` · ${o.error}` : ""}</span>
                  <span className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("pt-BR")}</span>
                </div>
              ))}
              {!fila.length && <p className="p-4 text-muted-foreground">Fila vazia.</p>}
            </CardContent></Card>
          </TabsContent>
        </Tabs>
      </div>
      <EditDialog automation={editar} onClose={() => setEditar(null)} onSaved={() => qc.invalidateQueries({ queryKey: ["crm", "automations"] })} />
    </DashboardLayout>
  );
}

/** Edita textos e prazos das ações. A estrutura completa fica no modo avançado (JSON). */
function EditDialog({ automation, onClose, onSaved }: { automation: Automation | null; onClose: () => void; onSaved: () => void }) {
  const [nome, setNome] = useState("");
  const [acoes, setAcoes] = useState<Action[]>([]);
  const [avancado, setAvancado] = useState(false);
  const [json, setJson] = useState("");
  useEffect(() => {
    if (!automation) return;
    setNome(automation.name);
    setAcoes(automation.actions.map((a) => ({ ...a })));
    setAvancado(false);
    setJson(JSON.stringify({ trigger: automation.trigger, conditions: automation.conditions, actions: automation.actions }, null, 2));
  }, [automation]);
  if (!automation) return null;
  const set = (i: number, patch: Partial<Action>) => setAcoes((l) => l.map((a, j) => (j === i ? { ...a, ...patch } : a)));
  const salvar = async () => {
    let patch: Record<string, unknown> = { name: nome, actions: acoes };
    if (avancado) {
      try {
        const p = JSON.parse(json);
        if (!p.trigger?.event || !Array.isArray(p.conditions) || !Array.isArray(p.actions)) throw new Error("Precisa de trigger, conditions e actions");
        patch = { name: nome, trigger: p.trigger, conditions: p.conditions, actions: p.actions };
      } catch (e) { toast.error(`JSON inválido: ${(e as Error).message}`); return; }
    }
    const { error } = await crm.from("crm_automations").update(patch).eq("id", automation.id);
    if (error) { toast.error(error.message); return; }
    toast.success("Automação salva");
    onSaved(); onClose();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader><DialogTitle>Editar automação</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div><Label>Nome</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} /></div>
          {!avancado ? acoes.map((a, i) => (
            <Card key={i}><CardContent className="space-y-2 pt-4">
              <div className="text-sm font-semibold">{i + 1}. {ACTION_LABEL[a.type] ?? a.type}</div>
              {a.type === "create_activity" && (
                <>
                  <div><Label>Assunto</Label><Input value={a.subject ?? ""} onChange={(e) => set(i, { subject: e.target.value })} /></div>
                  <div><Label>Mensagem / anotação</Label><Textarea rows={6} value={a.note ?? ""} onChange={(e) => set(i, { note: e.target.value })} />
                    <p className="mt-1 text-xs text-muted-foreground">Use {"{{person.first_name}}"} para o primeiro nome do lead.</p></div>
                  <div className="flex items-end gap-3">
                    <div className="w-32"><Label>Prazo (dias)</Label><Input type="number" value={a.due_days ?? 0} onChange={(e) => set(i, { due_days: Number(e.target.value) })} /></div>
                    <label className="flex items-center gap-2 pb-2 text-sm"><Switch checked={!!a.skip_weekends} onCheckedChange={(c) => set(i, { skip_weekends: c })} />Só dias úteis</label>
                  </div>
                </>
              )}
              {a.type === "wait" && <div className="w-40"><Label>Minutos</Label><Input type="number" value={a.minutes ?? 0} onChange={(e) => set(i, { minutes: Number(e.target.value) })} /></div>}
              {a.type === "whatsapp_template" && (
                <div className="grid grid-cols-2 gap-2">
                  <div><Label>Nome do template</Label><Input value={a.template ?? ""} onChange={(e) => set(i, { template: e.target.value })} /></div>
                  <div><Label>ID do template na Meta</Label><Input value={a.template_id ?? ""} onChange={(e) => set(i, { template_id: e.target.value })} /></div>
                </div>
              )}
              {a.type === "add_note" && <Textarea rows={3} value={a.text ?? ""} onChange={(e) => set(i, { text: e.target.value })} />}
              {!["create_activity", "wait", "whatsapp_template", "add_note"].includes(a.type) && <p className="text-xs text-muted-foreground">{resumoAcao(a)}. Para mudar, use o modo avançado.</p>}
            </CardContent></Card>
          )) : (
            <Textarea rows={20} className="font-mono text-xs" value={json} onChange={(e) => setJson(e.target.value)} />
          )}
          <Button variant="link" className="px-0" onClick={() => setAvancado((v) => !v)}>{avancado ? "Voltar ao modo simples" : "Modo avançado (gatilho, condições e ações em JSON)"}</Button>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancelar</Button>
          <Button onClick={salvar}>Salvar</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
