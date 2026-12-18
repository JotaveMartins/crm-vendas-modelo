import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuth } from "@/contexts/AuthContext";
import { AgendadorConfig, IntegracoesAdmin, MinhaContaCard } from "@/components/crm/CrmIntegracoes";
import { useQueryClient } from "@tanstack/react-query";
import { DashboardLayout } from "@/components/DashboardLayout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Download, Plus, Settings2, Trash2 } from "lucide-react";
import { PersonalizarCampos } from "@/components/crm/PersonalizarCampos";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { crm, useCrmMeta, useCrmSettings, useCrmWebhooksEmUso } from "@/hooks/useCrm";
import { LABEL_COLORS, type CrmField, type CrmPipeline, type CrmStage } from "@/lib/crm";
import { cn } from "@/lib/utils";

export default function VendasConfig() {
  const qc = useQueryClient();
  const { data: meta } = useCrmMeta();
  const { data: settings } = useCrmSettings();
  const [importando, setImportando] = useState(false);
  const [personalizar, setPersonalizar] = useState(false);
  const { isAdmin } = useAuth();
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    const g = params.get("google");
    if (!g) return;
    const msgs: Record<string, string> = {
      ok: "Agenda Google conectada",
      cancelado: "Conexão com o Google cancelada",
      expirou: "O link expirou. Tente conectar de novo.",
      "sem-permissao-offline": "O Google não liberou o acesso contínuo. Desconecte o app em myaccount.google.com e conecte de novo.",
      erro: "Não foi possível conectar a agenda",
    };
    if (g === "ok") toast.success(msgs.ok); else toast.error(msgs[g] ?? msgs.erro);
    qc.invalidateQueries({ queryKey: ["crm", "google-status"] });
    params.delete("google");
    setParams(params, { replace: true });
  }, [params, setParams, qc]);
  const refresh = () => { qc.invalidateQueries({ queryKey: ["crm"] }); };

  const { data: webhooks = [] } = useCrmWebhooksEmUso();
  const setSetting = async (key: string, value: unknown) => {
    const { error } = await crm.from("crm_settings").upsert({ key, value, updated_at: new Date().toISOString() });
    if (error) toast.error(error.message); else { toast.success("Salvo"); refresh(); }
  };
  // Configurador: lê funis, etapas, campos, etiquetas e motivos de perda do Pipedrive.
  const [estrutura, setEstrutura] = useState<{
    resumo: string[]; usuarios: { nome: string; email: string }[]; aplicado: boolean; funis: { id: number; nome: string }[];
  } | null>(null);
  const [funisEscolhidos, setFunisEscolhidos] = useState<number[] | null>(null);
  const [lendo, setLendo] = useState(false);
  const lerEstrutura = async (aplicar: boolean, funis: number[] | null = funisEscolhidos) => {
    setLendo(true);
    try {
      const { data, error } = await supabase.functions.invoke("crm-import-pipedrive", {
        body: { estrutura: true, aplicar, ...(funis ? { funis } : {}) },
      });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "Falhou");
      setEstrutura({ resumo: data.resumo ?? [], usuarios: data.usuarios ?? [], aplicado: !!data.aplicado, funis: data.funis?.todos ?? [] });
      setFunisEscolhidos(data.funis?.escolhidos ?? null);
      if (aplicar) { toast.success("Estrutura copiada do Pipedrive"); refresh(); }
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setLendo(false);
    }
  };
  const importar = async (completo: boolean) => {
    setImportando(true);
    try {
      const { data, error } = await supabase.functions.invoke("crm-import-pipedrive", { body: { completo } });
      if (error) throw error;
      if (!data?.success) throw new Error(data?.error ?? "Falhou");
      toast.success(`Importado: ${data.people ?? 0} pessoas, ${data.deals ?? 0} negócios, ${data.activities ?? 0} atividades, ${data.notes ?? 0} anotações`);
      refresh();
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setImportando(false);
    }
  };

  return (
    <DashboardLayout title="Vendas">
      <div className="max-w-5xl space-y-4">
        <h1 className="text-3xl font-bold tracking-tight">Configurações de vendas</h1>
        {!isAdmin ? <MinhaContaCard /> : (
        <Tabs defaultValue="geral">
          <TabsList className="flex-wrap">
            <TabsTrigger value="geral">Geral e virada</TabsTrigger>
            <TabsTrigger value="integracoes">Integrações</TabsTrigger>
            <TabsTrigger value="agendador">Agendador</TabsTrigger>
            <TabsTrigger value="etapas">Funis e etapas</TabsTrigger>
            <TabsTrigger value="campos">Campos</TabsTrigger>
            <TabsTrigger value="etiquetas">Etiquetas e perdas</TabsTrigger>
          </TabsList>

          <TabsContent value="integracoes" className="space-y-4">
            <MinhaContaCard />
            <IntegracoesAdmin settings={settings} setSetting={setSetting} />
          </TabsContent>

          <TabsContent value="agendador" className="space-y-4">
            <AgendadorConfig />
          </TabsContent>

          <TabsContent value="geral" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">1. Estrutura do Pipedrive</CardTitle>
                <CardDescription>Lê funis, etapas, campos personalizados, etiquetas e motivos de perda. Primeiro confira o plano; depois copie. Pode rodar de novo: atualiza pelo id do Pipedrive. Nada é alterado no Pipedrive.</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => lerEstrutura(false)} disabled={lendo}>{lendo ? "Lendo..." : "Ver o que será copiado"}</Button>
                  <Button onClick={() => lerEstrutura(true)} disabled={lendo || !estrutura}>Copiar estrutura</Button>
                </div>
                {estrutura && estrutura.funis.length > 1 && (
                  <div className="rounded-md border p-3 text-sm">
                    <p className="mb-2 font-medium">Funis que vêm para o CRM</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {estrutura.funis.map((f) => {
                        const marcado = (funisEscolhidos ?? []).includes(f.id);
                        return (
                          <label key={f.id} className="flex items-center gap-2">
                            <Checkbox
                              checked={marcado}
                              disabled={lendo}
                              onCheckedChange={(v) => {
                                const atual = funisEscolhidos ?? [];
                                const prox = v ? [...atual, f.id] : atual.filter((x) => x !== f.id);
                                if (!prox.length) return;
                                setFunisEscolhidos(prox);
                                lerEstrutura(false, prox);
                              }}
                            />
                            {f.nome}
                          </label>
                        );
                      })}
                    </div>
                    <p className="mt-2 text-muted-foreground">Negócios, atividades e anotações dos funis desmarcados não são importados.</p>
                  </div>
                )}
                {estrutura && (
                  <div className="rounded-md border bg-muted/30 p-3 text-sm">
                    <p className="mb-1 font-medium">{estrutura.aplicado ? "Copiado:" : "Plano:"}</p>
                    {estrutura.resumo.map((l, i) => <p key={i} className="whitespace-pre-wrap">{l}</p>)}
                    {estrutura.usuarios.length > 0 && (
                      <p className="mt-2 text-muted-foreground">Usuários no Pipedrive: {estrutura.usuarios.map((u) => `${u.nome} (${u.email})`).join(", ")}. Crie cada um em Usuários com o mesmo e-mail para os negócios virem com o dono certo.</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">2. Importar do Pipedrive</CardTitle>
                <CardDescription>Copia pessoas, negócios, atividades e anotações. Pode rodar quantas vezes quiser: só atualiza o que mudou e não dispara automações.</CardDescription></CardHeader>
              <CardContent className="flex flex-wrap gap-2">
                <Button onClick={() => importar(false)} disabled={importando}><Download className="mr-1 h-4 w-4" />{importando ? "Importando..." : "Atualizar do Pipedrive"}</Button>
                <Button variant="outline" onClick={() => importar(true)} disabled={importando}>Importar tudo de novo</Button>
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Equipe comercial</CardTitle>
                <CardDescription>Quem aparece para escolher como proprietário de negócio, nos filtros e nos relatórios. Sem ninguém marcado, aparecem todos os usuários. Para a pessoa abrir o CRM, dê também a permissão "Funil e atividades" em Usuários.</CardDescription></CardHeader>
              <CardContent className="flex flex-wrap gap-x-6 gap-y-2">
                {(meta?.users ?? []).map((u) => {
                  const atual = Array.isArray(settings?.equipe_vendas) ? (settings?.equipe_vendas as string[]) : [];
                  return (
                    <label key={u.id} className="flex items-center gap-2 text-sm">
                      <Checkbox checked={atual.includes(u.id)} onCheckedChange={(c) => setSetting("equipe_vendas", c ? [...atual, u.id] : atual.filter((x) => x !== u.id))} />
                      {u.full_name ?? u.id.slice(0, 8)}
                    </label>
                  );
                })}
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Virada</CardTitle>
                <CardDescription>Deixe desligado enquanto o time usa o Pipedrive. No dia da virada: importe uma última vez, desligue as automações do Pipedrive e ligue a chave abaixo.</CardDescription></CardHeader>
              <CardContent className="space-y-4">
                <label className="flex items-start gap-3">
                  <Switch checked={settings?.automacoes_ativas === true} onCheckedChange={(c) => setSetting("automacoes_ativas", c)} />
                  <span><span className="font-medium">Automações ligadas</span><br /><span className="text-sm text-muted-foreground">Cadências, disparos e webhooks passam a rodar no CRM.</span></span>
                </label>
              </CardContent>
            </Card>
            {webhooks.length > 0 && (
            <Card>
              <CardHeader><CardTitle className="text-base">Webhooks do n8n</CardTitle>
                <CardDescription>Endereços chamados pelas automações ligadas (ex.: n8n). Vazio = não envia (fica registrado na fila).</CardDescription></CardHeader>
              <CardContent className="space-y-3">
                {webhooks.map(({ key, label }) => (
                  <UrlSetting key={key} label={label} value={String(settings?.[key] ?? "")} onSave={(v) => setSetting(key, v)} />
                ))}
              </CardContent>
            </Card>
            )}
          </TabsContent>

          <TabsContent value="etapas" className="space-y-4">
            {(meta?.pipelines ?? []).map((p) => (
              <Card key={p.id}>
                <CardHeader><CardTitle className="text-base">{p.name}</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {(meta?.stages ?? []).filter((s) => s.pipeline_id === p.id).map((s) => <StageRow key={s.id} stage={s} fields={meta?.fields ?? []} onSaved={refresh} />)}
                  <GanhoPerdidoRow pipeline={p} fields={meta?.fields ?? []} onSaved={refresh} />
                  <Button size="sm" variant="outline" onClick={async () => {
                    const pos = Math.max(0, ...(meta?.stages ?? []).filter((s) => s.pipeline_id === p.id).map((s) => s.position)) + 1;
                    const { error } = await crm.from("crm_stages").insert({ pipeline_id: p.id, name: "Nova etapa", position: pos });
                    if (error) toast.error(error.message); else refresh();
                  }}><Plus className="mr-1 h-4 w-4" />Etapa</Button>
                </CardContent>
              </Card>
            ))}
          </TabsContent>

          <TabsContent value="campos" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm text-muted-foreground">Aqui você renomeia, edita opções e escolhe o que aparece no card e no cadastro.</p>
              <Button variant="outline" onClick={() => setPersonalizar(true)}><Settings2 className="mr-1 h-4 w-4" />Novo campo, esconder e ordem</Button>
            </div>
            <Card><CardContent className="divide-y p-0">
              {(meta?.fields ?? []).map((f) => <FieldRow key={f.key} field={f} onSaved={refresh} />)}
            </CardContent></Card>
          </TabsContent>

          <TabsContent value="etiquetas" className="space-y-4">
            <Card>
              <CardHeader><CardTitle className="text-base">Etiquetas</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {(meta?.labels ?? []).map((l) => (
                  <div key={l.name} className="flex items-center gap-2">
                    <span className={cn("w-48 rounded border px-2 py-0.5 text-sm", LABEL_COLORS[l.color])}>{l.name}</span>
                    <Select value={l.color} onValueChange={async (color) => { await crm.from("crm_labels").update({ color }).eq("name", l.name); refresh(); }}>
                      <SelectTrigger className="h-8 w-32"><SelectValue /></SelectTrigger>
                      <SelectContent>{Object.keys(LABEL_COLORS).map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}</SelectContent>
                    </Select>
                    <Button size="icon" variant="ghost" onClick={async () => { if (confirm(`Apagar a etiqueta ${l.name}?`)) { await crm.from("crm_labels").delete().eq("name", l.name); refresh(); } }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <AddRow placeholder="Nova etiqueta" onAdd={async (name) => { const { error } = await crm.from("crm_labels").insert({ name, position: 200 }); if (error) toast.error(error.message); else refresh(); }} />
              </CardContent>
            </Card>
            <Card>
              <CardHeader><CardTitle className="text-base">Motivos de perda</CardTitle></CardHeader>
              <CardContent className="space-y-2">
                {(meta?.lostReasons ?? []).map((r) => (
                  <div key={r} className="flex items-center gap-2">
                    <span className="w-64 text-sm">{r}</span>
                    <Button size="icon" variant="ghost" onClick={async () => { await crm.from("crm_lost_reasons").update({ active: false }).eq("name", r); refresh(); }}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                ))}
                <AddRow placeholder="Novo motivo" onAdd={async (name) => { const { error } = await crm.from("crm_lost_reasons").upsert({ name, position: 100, active: true }); if (error) toast.error(error.message); else refresh(); }} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
        )}
      </div>
      <PersonalizarCampos open={personalizar} onOpenChange={setPersonalizar} />
    </DashboardLayout>
  );
}

function UrlSetting({ label, value, onSave }: { label: string; value: string; onSave: (v: string) => void }) {
  const [v, setV] = useState(value);
  useEffect(() => setV(value), [value]);
  return (
    <div>
      <Label>{label}</Label>
      <div className="flex gap-2"><Input value={v} onChange={(e) => setV(e.target.value)} placeholder="https://..." /><Button variant="outline" disabled={v === value} onClick={() => onSave(v.trim())}>Salvar</Button></div>
    </div>
  );
}

function AddRow({ placeholder, onAdd }: { placeholder: string; onAdd: (v: string) => void }) {
  const [v, setV] = useState("");
  return (
    <div className="flex gap-2">
      <Input className="w-64" value={v} placeholder={placeholder} onChange={(e) => setV(e.target.value)} />
      <Button variant="outline" disabled={!v.trim()} onClick={() => { onAdd(v.trim()); setV(""); }}><Plus className="h-4 w-4" /></Button>
    </div>
  );
}

/** Lista de campos com checkbox (obrigatórios ou importantes). */
function SeletorCampos({ rotulo, ajuda, keys, fields, onChange }: { rotulo: string; ajuda: string; keys: string[]; fields: CrmField[]; onChange: (k: string[]) => void }) {
  const opcoes = [{ key: "value", label: "Valor" }, { key: "person", label: "Pessoa" }, ...fields.filter((f) => !f.system).map((f) => ({ key: f.key, label: f.label }))];
  return (
    <Popover>
      <PopoverTrigger asChild><Button size="sm" variant="outline" className="h-8" title={keys.map((k) => opcoes.find((o) => o.key === k)?.label ?? k).join(", ")}>{rotulo}: {keys.length}</Button></PopoverTrigger>
      <PopoverContent className="max-h-80 w-64 overflow-y-auto p-2">
        <p className="px-2 pb-1 text-xs text-muted-foreground">{ajuda}</p>
        {opcoes.map((o) => (
          <label key={o.key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-accent">
            <Checkbox checked={keys.includes(o.key)} onCheckedChange={(c) => onChange(c ? [...keys, o.key] : keys.filter((x) => x !== o.key))} />{o.label}
          </label>
        ))}
      </PopoverContent>
    </Popover>
  );
}

function StageRow({ stage, fields, onSaved }: { stage: CrmStage; fields: CrmField[]; onSaved: () => void }) {
  const [name, setName] = useState(stage.name);
  const save = async (patch: Partial<CrmStage>) => {
    const { error } = await crm.from("crm_stages").update(patch).eq("id", stage.id);
    if (error) toast.error(error.message); else onSaved();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
      <Input className="h-8 w-48" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name !== stage.name && save({ name })} />
      <Input className="h-8 w-20" type="number" defaultValue={stage.position} title="Ordem" onBlur={(e) => Number(e.target.value) !== stage.position && save({ position: Number(e.target.value) })} />
      {stage.code && <Badge variant="outline">{stage.code}</Badge>}
      <SeletorCampos rotulo="Obrigatórios" ajuda="Exigidos para o negócio entrar nesta etapa (também ao criar o negócio nela)." keys={stage.required_fields ?? []} fields={fields}
        onChange={(k) => save({ required_fields: k })} />
      <SeletorCampos rotulo="Importantes" ajuda="Aparecem no bloco Preencher, no topo do negócio, enquanto vazios. Os obrigatórios desta etapa e da próxima já entram sozinhos." keys={stage.important_fields ?? []} fields={fields}
        onChange={(k) => save({ important_fields: k })} />
      <Button size="icon" variant="ghost" className="ml-auto h-8 w-8" title="Desativar etapa" onClick={() => confirm(`Desativar a etapa ${stage.name}?`) && save({ active: false })}><Trash2 className="h-4 w-4" /></Button>
    </div>
  );
}

/** Obrigatórios para marcar ganho ou perdido, por funil. */
function GanhoPerdidoRow({ pipeline, fields, onSaved }: { pipeline: CrmPipeline; fields: CrmField[]; onSaved: () => void }) {
  const save = async (patch: Partial<CrmPipeline>) => {
    const { error } = await crm.from("crm_pipelines").update(patch).eq("id", pipeline.id);
    if (error) toast.error(error.message); else onSaved();
  };
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-dashed p-2">
      <span className="w-48 text-sm font-medium">Marcar ganho ou perdido</span>
      <SeletorCampos rotulo="Para ganho" ajuda="Exigidos para marcar o negócio como ganho." keys={pipeline.won_required_fields ?? []} fields={fields} onChange={(k) => save({ won_required_fields: k })} />
      <SeletorCampos rotulo="Para perdido" ajuda="Exigidos para marcar o negócio como perdido." keys={pipeline.lost_required_fields ?? []} fields={fields} onChange={(k) => save({ lost_required_fields: k })} />
    </div>
  );
}

function FieldRow({ field, onSaved }: { field: CrmField; onSaved: () => void }) {
  const [label, setLabel] = useState(field.label);
  const [opts, setOpts] = useState(field.options.join("\n"));
  const save = async (patch: Partial<CrmField>) => {
    const { error } = await crm.from("crm_fields").update(patch).eq("key", field.key);
    if (error) toast.error(error.message); else onSaved();
  };
  const temOpcoes = field.type === "select" || field.type === "multiselect";
  return (
    <div className="grid gap-2 px-4 py-3 md:grid-cols-[220px_140px_1fr]">
      <div>
        <Input className="h-8" value={label} onChange={(e) => setLabel(e.target.value)} onBlur={() => label !== field.label && save({ label })} />
        <div className="mt-1 text-[11px] text-muted-foreground">{field.group_name} · {field.key}</div>
      </div>
      <div className="space-y-1 text-xs">
        <label className="flex items-center gap-2"><Checkbox checked={field.show_in_card} onCheckedChange={(c) => save({ show_in_card: !!c })} />No card do funil</label>
        <label className="flex items-center gap-2"><Checkbox checked={field.show_in_add} onCheckedChange={(c) => save({ show_in_add: !!c })} />No cadastro</label>
      </div>
      {temOpcoes ? (
        <Textarea rows={3} className="text-xs" value={opts} onChange={(e) => setOpts(e.target.value)} placeholder="Uma opção por linha"
          onBlur={() => { const n = opts.split("\n").map((x) => x.trim()).filter(Boolean); if (n.join("\n") !== field.options.join("\n")) save({ options: n }); }} />
      ) : <span className="text-xs text-muted-foreground">Tipo: {field.type}</span>}
    </div>
  );
}
