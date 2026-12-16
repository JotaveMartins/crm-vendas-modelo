import { useEffect, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CalendarCheck, Copy, ExternalLink, Phone, Plus } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { crm, useCrmMeta } from "@/hooks/useCrm";
import {
  connectGoogle, invokeFn, useDisconnectGoogle, useGoogleStatus, useMyCrmUserSettings, useSaveExtension, useSaveScheduler, useSchedulers,
} from "@/hooks/useCrmIntegracoes";
import { rangesToText, textToRanges, WEEKDAYS, type CrmScheduler } from "@/lib/crm";

/** O que cada vendedor configura para si: agenda Google e ramal da API4com. */
export function MinhaContaCard() {
  const { user } = useAuth();
  const { data: google } = useGoogleStatus();
  const { data: mine } = useMyCrmUserSettings();
  const save = useSaveExtension();
  const disconnect = useDisconnectGoogle();
  const [ext, setExt] = useState("");
  const [abrindo, setAbrindo] = useState(false);
  useEffect(() => { setExt(mine?.api4com_extension ?? ""); }, [mine?.api4com_extension]);
  const acc = google?.find((g) => g.user_id === user?.id);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Minha agenda e meu ramal</CardTitle>
        <CardDescription>Com a agenda conectada, toda reunião marcada no CRM vai para o seu Google Agenda com link do Meet e convite para o lead.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="flex flex-wrap items-center gap-3">
          <CalendarCheck className="h-5 w-5 text-muted-foreground" />
          {acc ? (
            <>
              <span className="text-sm">Conectada: <span className="font-medium">{acc.email ?? "conta Google"}</span></span>
              {acc.last_error && <Badge variant="destructive">{acc.last_error}</Badge>}
              <Button variant="outline" size="sm" onClick={() => { setAbrindo(true); connectGoogle().catch((e) => { toast.error(e.message); setAbrindo(false); }); }} disabled={abrindo}>Conectar de novo</Button>
              <Button variant="ghost" size="sm" onClick={() => disconnect.mutate()} disabled={disconnect.isPending}>Desconectar</Button>
            </>
          ) : (
            <Button size="sm" onClick={() => { setAbrindo(true); connectGoogle().catch((e) => { toast.error(e.message); setAbrindo(false); }); }} disabled={abrindo}>
              {abrindo ? "Abrindo o Google..." : "Conectar minha agenda Google"}
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="ramal">Meu ramal na API4com</Label>
            <Input id="ramal" className="w-40" value={ext} onChange={(e) => setExt(e.target.value.replace(/\D/g, ""))} placeholder="Ex.: 1001" />
          </div>
          <Button size="sm" variant="outline" onClick={() => save.mutate(ext)} disabled={save.isPending}><Phone className="mr-1 h-4 w-4" />Salvar ramal</Button>
          <span className="text-xs text-muted-foreground">Com o ramal salvo, o botão de ligar das atividades disca pela API4com e a ligação entra sozinha no histórico.</span>
        </div>
      </CardContent>
    </Card>
  );
}

type TesteWhatsapp = {
  ok: boolean; erro?: string;
  numeros?: { canal: string; id?: string; ok: boolean; numero?: string; nome?: string; qualidade?: string; erro?: string }[];
  modelos?: { template_id: string; automacoes: string[]; ok: boolean; nome?: string; status?: string; erro?: string }[];
};

/** Integrações da empresa (só admin): Google Agenda, API4com e WhatsApp oficial. */
export function IntegracoesAdmin({ settings, setSetting }: { settings: Record<string, unknown> | undefined; setSetting: (k: string, v: unknown) => void }) {
  const { data: meta } = useCrmMeta();
  const { data: google } = useGoogleStatus();
  const [numeros, setNumeros] = useState<Record<string, string>>({});
  const [midias, setMidias] = useState<Record<string, string>>({});
  const [appUrl, setAppUrl] = useState("");
  const [convidados, setConvidados] = useState("");
  const [vinculo, setVinculo] = useState<string | null>(null);
  const [vinculando, setVinculando] = useState(false);
  const vincularGoogle = async () => {
    setVinculando(true);
    try {
      const r = await invokeFn<{ analisadas: number; vinculadas: number; de_outra_pessoa: number; sem_evento: string[]; erro?: string }>("crm-worker", { acao: "google_vincular" });
      if (r.erro) throw new Error(r.erro);
      setVinculo(`${r.analisadas} reuniões analisadas. ${r.vinculadas} vinculadas ao evento que já existia. ${r.de_outra_pessoa} são de outra pessoa e o CRM não vai mexer nelas.`
        + (r.sem_evento.length ? ` Sem evento no Google: ${r.sem_evento.join("; ")}.` : ""));
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setVinculando(false);
    }
  };
  const [api4, setApi4] = useState<string | null>(null);
  const [teste, setTeste] = useState<TesteWhatsapp | null>(null);
  const [testando, setTestando] = useState(false);
  const { data: usoWa } = useQuery({
    queryKey: ["crm", "whatsapp-canais"],
    queryFn: async () => {
      const { data } = await crm.from("crm_automations").select("name, actions");
      const canais: Record<string, string[]> = {};
      const modelos: Record<string, { nome: string; automacoes: string[] }> = {};
      for (const a of (data ?? []) as { name: string; actions: { type?: string; phone_number_id?: string; template_id?: string; template?: string }[] }[]) {
        for (const ac of a.actions ?? []) {
          if (ac.type !== "whatsapp_template") continue;
          if (ac.phone_number_id) canais[ac.phone_number_id] = [...(canais[ac.phone_number_id] ?? []), a.name];
          if (ac.template_id) modelos[ac.template_id] = { nome: modelos[ac.template_id]?.nome ?? ac.template ?? ac.template_id, automacoes: [...(modelos[ac.template_id]?.automacoes ?? []), a.name] };
        }
      }
      return { canais, modelos };
    },
  });
  const usoCanais = usoWa?.canais;
  const [testeModelo, setTesteModelo] = useState("");
  const [testeTel, setTesteTel] = useState("");
  const [enviando, setEnviando] = useState(false);
  const enviarTeste = async () => {
    setEnviando(true);
    try {
      const r = await invokeFn<{ ok: boolean; erro?: string; modelo?: string }>("crm-worker", { acao: "enviar_teste", template_id: testeModelo, to: testeTel, nome: "Teste" });
      if (r.ok) toast.success(`Modelo ${r.modelo} enviado. Confira no celular.`); else toast.error(r.erro ?? "Falhou");
    } catch (e) { toast.error((e as Error).message); } finally { setEnviando(false); }
  };
  const testarWhatsapp = async () => {
    setTestando(true);
    try { setTeste(await invokeFn<TesteWhatsapp>("crm-worker", { acao: "testar_whatsapp" })); } catch (e) { toast.error((e as Error).message); } finally { setTestando(false); }
  };
  useEffect(() => {
    setNumeros((settings?.whatsapp_numeros as Record<string, string>) ?? {});
    setMidias((settings?.whatsapp_midias as Record<string, string>) ?? {});
    setAppUrl(String(settings?.app_url ?? ""));
    setConvidados(String(settings?.google_convidados ?? ""));
  }, [settings]);
  const nome = (id: string) => meta?.users.find((u) => u.id === id)?.full_name ?? id.slice(0, 8);

  const api4com = async (action: string) => {
    try {
      const r = await invokeFn("crm-api4com", { action: action === "listar" ? "integracoes" : "registrar_webhook" });
      setApi4(JSON.stringify(r, null, 2));
      if (action !== "listar") toast.success("Webhook cadastrado na API4com");
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Endereço do CRM</CardTitle>
          <CardDescription>Usado no link do negócio que vai na descrição dos eventos do Google Agenda.</CardDescription>
        </CardHeader>
        <CardContent className="flex gap-2">
          <Input value={appUrl} onChange={(e) => setAppUrl(e.target.value)} placeholder={window.location.origin} />
          <Button variant="outline" onClick={() => setSetting("app_url", appUrl.trim() || window.location.origin)}>Salvar</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Google Agenda</CardTitle>
          <CardDescription>Cada vendedor conecta a própria agenda no card acima. Com a chave ligada, reuniões criadas, alteradas ou excluídas no CRM vão para o Google.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <label className="flex items-start gap-3">
            <Switch checked={settings?.google_agenda_ativa === true} onCheckedChange={(c) => setSetting("google_agenda_ativa", c)} />
            <span><span className="font-medium">Sincronizar reuniões com o Google Agenda</span><br />
              <span className="text-sm text-muted-foreground">Ligue só na virada: antes disso as reuniões continuam sendo marcadas pelo Pipedrive e ficariam duplicadas.</span></span>
          </label>
          <div className="space-y-1">
            <span className="text-sm font-medium">Convidar sempre</span>
            <div className="flex gap-2">
              <Input value={convidados} onChange={(e) => setConvidados(e.target.value)} placeholder="agenda@suaempresa.com.br" />
              <Button variant="outline" onClick={() => setSetting("google_convidados", convidados.trim())}>Salvar</Button>
            </div>
            <p className="text-xs text-muted-foreground">E-mails que entram como convidados em toda reunião do CRM, além do lead. Separe por vírgula. O link do Meet é criado sozinho.</p>
          </div>
          <div className="space-y-1">
            <Button variant="outline" size="sm" disabled={vinculando} onClick={() => void vincularGoogle()}>
              {vinculando ? "Vinculando..." : "Vincular reuniões que vieram do Pipedrive"}
            </Button>
            <p className="text-xs text-muted-foreground">Acha na agenda o evento que o Pipedrive já tinha criado, para uma remarcação no CRM alterar esse evento em vez de criar outro.</p>
            {vinculo && <p className="text-sm">{vinculo}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            {(google ?? []).length === 0 && <span className="text-sm text-muted-foreground">Nenhuma agenda conectada ainda.</span>}
            {(google ?? []).map((g) => (
              <Badge key={g.user_id} variant={g.last_error ? "destructive" : "secondary"}>{nome(g.user_id)}: {g.email ?? "conectada"}{g.last_error ? ` (${g.last_error})` : ""}</Badge>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">API4com</CardTitle>
          <CardDescription>Ligações encerradas entram sozinhas como atividade feita no negócio do lead, com a gravação. O webhook novo não mexe na integração atual com o Pipedrive.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => api4com("listar")}>Ver integrações da conta</Button>
            <Button size="sm" onClick={() => api4com("registrar")}>Cadastrar webhook do CRM</Button>
          </div>
          {api4 && <pre className="max-h-64 overflow-auto rounded-md bg-muted p-2 text-xs">{api4}</pre>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">WhatsApp oficial (modelos aprovados)</CardTitle>
          <CardDescription>Os disparos e a boas-vindas usam os mesmos modelos do Pipedrive. Informe o ID do número na Meta (Phone number ID) de cada número usado nas automações.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <label className="flex items-start gap-3">
            <Switch checked={settings?.whatsapp_envio_ativo === true} onCheckedChange={(c) => setSetting("whatsapp_envio_ativo", c)} />
            <span><span className="font-medium">Enviar modelos pelo WhatsApp oficial</span><br />
              <span className="text-sm text-muted-foreground">Desligado, as mensagens das automações ficam registradas como ignoradas e nada é enviado depois.</span></span>
          </label>
          <div className="space-y-2">
            {Object.keys(numeros).map((k) => (
              <div key={k} className="flex flex-wrap items-center gap-2">
                <span className="w-80 truncate text-xs text-muted-foreground" title={`${k}: ${(usoCanais?.[k] ?? []).join(", ")}`}>
                  Número do Pipedrive <span className="font-mono">{k.slice(0, 8)}</span>{usoCanais?.[k]?.length ? `, usado em ${usoCanais[k].join(", ")}` : ""}
                </span>
                <Input className="w-64" value={numeros[k] ?? ""} placeholder="Phone number ID da Meta" onChange={(e) => setNumeros({ ...numeros, [k]: e.target.value.replace(/\D/g, "") })} />
              </div>
            ))}
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setSetting("whatsapp_numeros", numeros)}>Salvar números</Button>
              <Button variant="outline" size="sm" disabled={testando} onClick={() => void testarWhatsapp()}>{testando ? "Testando..." : "Testar conexão"}</Button>
            </div>
            <p className="text-xs text-muted-foreground">O teste só consulta a Meta (token, números e modelos das automações). Não envia mensagem.</p>
            <div className="flex flex-wrap items-center gap-2 rounded-md border border-dashed p-3">
              <span className="text-sm font-medium">Enviar teste</span>
              <Select value={testeModelo} onValueChange={setTesteModelo}>
                <SelectTrigger className="w-56"><SelectValue placeholder="Modelo" /></SelectTrigger>
                <SelectContent>{Object.entries(usoWa?.modelos ?? {}).map(([id, m]) => <SelectItem key={id} value={id}>{m.nome}</SelectItem>)}</SelectContent>
              </Select>
              <Input className="w-48" value={testeTel} onChange={(e) => setTesteTel(e.target.value)} placeholder="Seu WhatsApp com DDD" />
              <Button size="sm" disabled={!testeModelo || !testeTel || enviando} onClick={() => void enviarTeste()}>{enviando ? "Enviando..." : "Enviar"}</Button>
              <span className="w-full text-xs text-muted-foreground">Manda o modelo escolhido para o número digitado, pelo número da automação. Funciona com o envio desligado e não mexe em negócio nenhum. O nome na mensagem vai como "Teste".</span>
            </div>
            {teste && (
              <div className="space-y-1 rounded-md border p-3 text-sm">
                {teste.erro && <p className="text-destructive">{teste.erro}</p>}
                {(teste.numeros ?? []).map((n) => (
                  <p key={n.canal} className={n.ok ? "text-emerald-500" : "text-destructive"}>
                    {n.ok ? "OK" : "Erro"}: número {n.numero ?? n.canal.slice(0, 8)}{n.nome ? ` (${n.nome})` : ""}{n.qualidade ? `, qualidade ${n.qualidade}` : ""}{n.erro ? `: ${n.erro}` : ""}
                  </p>
                ))}
                {(teste.modelos ?? []).map((m) => (
                  <p key={m.template_id} className={m.ok ? "text-emerald-500" : "text-destructive"}>
                    {m.ok ? "OK" : "Atenção"}: modelo {m.nome ?? m.template_id} {m.status ? `(${m.status})` : ""} em {m.automacoes.join(", ")}{m.erro ? `: ${m.erro}` : ""}
                  </p>
                ))}
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label>Imagem ou vídeo no topo da mensagem</Label>
            <p className="text-xs text-muted-foreground">Só para modelos que têm mídia no cabeçalho. Cole o link público da imagem ou do vídeo na linha do modelo. Modelos só de texto ficam em branco.</p>
            {Object.entries(usoWa?.modelos ?? {}).map(([id, m]) => (
              <div key={id} className="flex flex-wrap items-center gap-2">
                <span className="w-80 truncate text-xs text-muted-foreground" title={`${id}: ${m.automacoes.join(", ")}`}>
                  {m.nome}<span className="ml-1 opacity-70">({m.automacoes.join(", ")})</span>
                </span>
                <Input className="w-96" value={midias[id] ?? ""} placeholder="https://... (vazio se for só texto)" onChange={(e) => setMidias({ ...midias, [id]: e.target.value.trim() })} />
              </div>
            ))}
            <Button variant="outline" size="sm" onClick={() => setSetting("whatsapp_midias", Object.fromEntries(Object.entries(midias).filter(([, v]) => v)))}>Salvar mídias</Button>
          </div>
          <EspelhoWhatsapp />
        </CardContent>
      </Card>
    </div>
  );
}

type EspelhoResp = { ok: boolean; erro?: string; waba?: string; apps?: { app: string; id: string | null; aviso_no_crm: boolean; endereco_proprio: boolean }[]; app?: { campos?: string[]; endereco_crm?: boolean; tem_endereco?: boolean; erro?: string } | null };

/** Espelho das conversas do WhatsApp no CRM: só os números listados em whatsapp_espelho. */
function EspelhoWhatsapp() {
  const [r, setR] = useState<EspelhoResp | null>(null);
  const [rodando, setRodando] = useState<"" | "verificar" | "ativar">("");
  const chamar = async (acao: "verificar" | "ativar") => {
    if (acao === "ativar" && !confirm("Ligar o aviso de mensagens do número oficial para o CRM?")) return;
    setRodando(acao);
    try { setR(await invokeFn<EspelhoResp>("crm-worker", { acao: `espelho_${acao}` })); } catch (e) { toast.error((e as Error).message); } finally { setRodando(""); }
  };
  const ligado = r?.apps?.some((a) => a.aviso_no_crm);
  return (
    <div className="space-y-2 rounded-md border border-dashed p-3">
      <p className="text-sm font-medium">Espelho das conversas (número oficial)</p>
      <p className="text-xs text-muted-foreground">Mostra as conversas do número oficial na aba WhatsApp do negócio e da pessoa. Seu número não entra. Verificar só consulta a Meta.</p>
      <div className="flex gap-2">
        <Button variant="outline" size="sm" disabled={!!rodando} onClick={() => void chamar("verificar")}>{rodando === "verificar" ? "Verificando..." : "Verificar"}</Button>
        <Button size="sm" disabled={!!rodando} onClick={() => void chamar("ativar")}>{rodando === "ativar" ? "Ligando..." : "Ligar espelho"}</Button>
      </div>
      {r && (
        <div className="space-y-1 text-sm">
          {r.erro && <p className="text-destructive">{r.erro}</p>}
          {r.ok && <p className={ligado ? "text-emerald-500" : "text-amber-500"}>{ligado ? "Ligado: as mensagens do número oficial chegam no CRM." : "Ainda desligado para o CRM."}</p>}
          {r.app && (r.app.erro
            ? <p className="text-xs text-destructive">Nosso app: {r.app.erro}</p>
            : <p className="text-xs text-muted-foreground">Nosso app: campos assinados {r.app.campos?.length ? r.app.campos.join(", ") : "nenhum"}{r.app.tem_endereco ? (r.app.endereco_crm ? ", endereço do CRM" : ", endereço próprio mantido") : ", sem endereço"}.</p>)}
          {(r.apps ?? []).map((a) => (
            <p key={a.id ?? a.app} className="text-xs text-muted-foreground">App conectado: {a.app}{a.aviso_no_crm ? " (avisos vêm para o CRM)" : a.endereco_proprio ? " (avisos vão para outro endereço)" : ""}</p>
          ))}
        </div>
      )}
    </div>
  );
}

const NOVO: Partial<CrmScheduler> = {
  slug: "", title: "", description: "", meeting_subject: "", duration_min: 30, slot_step_min: 30, buffer_min: 0, min_notice_hours: 2,
  days_ahead: 14, weekly_hours: { 1: [["09:00", "18:00"]], 2: [["09:00", "18:00"]], 3: [["09:00", "18:00"]], 4: [["09:00", "18:00"]], 5: [["09:00", "18:00"]] },
  owner_id: null, pipeline_id: 1, stage_code: "RA", deal_fields: {}, questions: [], active: true,
};

/** Links públicos de agendamento (substituem o Agendador do Pipedrive). */
export function AgendadorConfig() {
  const { data: meta } = useCrmMeta();
  const { data: list } = useSchedulers();
  const save = useSaveScheduler();
  const [edit, setEdit] = useState<Partial<CrmScheduler> | null>(null);
  const [horas, setHoras] = useState<Record<string, string>>({});
  const [extra, setExtra] = useState({ fields: "{}", questions: "[]" });

  const abrir = (s: Partial<CrmScheduler>) => {
    setEdit(s);
    setHoras(Object.fromEntries(WEEKDAYS.map((_, i) => [String(i), rangesToText(s.weekly_hours?.[String(i)])])));
    setExtra({ fields: JSON.stringify(s.deal_fields ?? {}, null, 2), questions: JSON.stringify(s.questions ?? [], null, 2) });
  };
  const salvar = () => {
    if (!edit) return;
    const weekly: Record<string, [string, string][]> = {};
    for (const [d, t] of Object.entries(horas)) {
      const r = textToRanges(t);
      if (r === null) return toast.error(`Horário inválido em ${WEEKDAYS[Number(d)]}. Use 09:00-12:00, 14:00-18:00`);
      if (r.length) weekly[d] = r;
    }
    let deal_fields: Record<string, unknown>;
    let questions: CrmScheduler["questions"];
    try { deal_fields = JSON.parse(extra.fields || "{}"); questions = JSON.parse(extra.questions || "[]"); } catch { return toast.error("JSON inválido nos campos ou perguntas"); }
    if (!/^[a-z0-9-]{3,60}$/.test(edit.slug ?? "")) return toast.error("Endereço: só letras minúsculas, números e hífen");
    if (!edit.title?.trim()) return toast.error("Informe o título");
    save.mutate({ ...edit, meeting_subject: edit.meeting_subject?.trim() || edit.title, weekly_hours: weekly, deal_fields, questions }, { onSuccess: () => setEdit(null) });
  };
  const link = (slug: string) => `${window.location.origin}/agendar/${slug}`;
  const nome = (id: string | null) => (id ? meta?.users.find((u) => u.id === id)?.full_name ?? "?" : "sem proprietário");

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle className="text-base">Agendador</CardTitle>
            <CardDescription>O lead escolhe um horário livre da agenda do dono, o negócio vai para Reunião Agendada e a reunião é criada com Meet.</CardDescription>
          </div>
          <Button size="sm" onClick={() => abrir(NOVO)}><Plus className="mr-1 h-4 w-4" />Novo link</Button>
        </CardHeader>
        <CardContent className="space-y-2">
          {(list ?? []).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-3 rounded-md border p-3">
              <div className="min-w-0 flex-1">
                <div className="font-medium">{s.title} {!s.active && <Badge variant="outline">desligado</Badge>}</div>
                <div className="text-xs text-muted-foreground">{s.duration_min} min, proprietário: {nome(s.owner_id)}, etapa {s.stage_code}</div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(link(s.slug)); toast.success("Link copiado"); }}><Copy className="mr-1 h-4 w-4" />Copiar link</Button>
              <Button size="sm" variant="ghost" asChild><a href={link(s.slug)} target="_blank" rel="noreferrer"><ExternalLink className="h-4 w-4" /></a></Button>
              <Button size="sm" variant="outline" onClick={() => abrir(s)}>Editar</Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {edit && (
        <Card>
          <CardHeader><CardTitle className="text-base">{edit.id ? "Editar link" : "Novo link"}</CardTitle></CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1"><Label>Título</Label><Input value={edit.title ?? ""} onChange={(e) => setEdit({ ...edit, title: e.target.value })} /></div>
            <div className="space-y-1"><Label>Endereço (/agendar/...)</Label><Input value={edit.slug ?? ""} onChange={(e) => setEdit({ ...edit, slug: e.target.value.toLowerCase() })} /></div>
            <div className="space-y-1 md:col-span-2"><Label>Texto para o lead</Label><Textarea rows={2} value={edit.description ?? ""} onChange={(e) => setEdit({ ...edit, description: e.target.value })} /></div>
            <div className="space-y-1"><Label>Assunto da reunião no CRM</Label><Input value={edit.meeting_subject ?? ""} onChange={(e) => setEdit({ ...edit, meeting_subject: e.target.value })} /></div>
            <div className="space-y-1">
              <Label>Dono da agenda (closer)</Label>
              <Select value={edit.owner_id ?? ""} onValueChange={(v) => setEdit({ ...edit, owner_id: v || null })}>
                <SelectTrigger><SelectValue placeholder="Escolha" /></SelectTrigger>
                <SelectContent>{(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.id}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            {([["duration_min", "Duração (min)"], ["slot_step_min", "Intervalo entre horários (min)"], ["buffer_min", "Folga entre reuniões (min)"], ["min_notice_hours", "Antecedência mínima (horas)"], ["days_ahead", "Dias à frente"]] as const).map(([k, l]) => (
              <div key={k} className="space-y-1"><Label>{l}</Label><Input type="number" value={edit[k] ?? 0} onChange={(e) => setEdit({ ...edit, [k]: Number(e.target.value) })} /></div>
            ))}
            <div className="space-y-1">
              <Label>Etapa do negócio</Label>
              <Select value={edit.stage_code ?? "RA"} onValueChange={(v) => setEdit({ ...edit, stage_code: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(meta?.stages ?? []).filter((s) => s.pipeline_id === (edit.pipeline_id ?? 1) && s.code).map((s) => <SelectItem key={s.id} value={s.code!}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Horários por dia (ex.: 09:00-12:00, 14:00-18:00; vazio = sem atendimento)</Label>
              {WEEKDAYS.map((d, i) => (
                <div key={d} className="flex items-center gap-2"><span className="w-24 text-sm">{d}</span>
                  <Input value={horas[String(i)] ?? ""} onChange={(e) => setHoras({ ...horas, [String(i)]: e.target.value })} /></div>
              ))}
            </div>
            <div className="space-y-1"><Label>Campos do negócio criados pelo link (JSON)</Label>
              <Textarea rows={4} className="font-mono text-xs" value={extra.fields} onChange={(e) => setExtra({ ...extra, fields: e.target.value })} placeholder='{"canal": "Webinário"}' /></div>
            <div className="space-y-1"><Label>Perguntas (JSON; key = chave do campo)</Label>
              <Textarea rows={4} className="font-mono text-xs" value={extra.questions} onChange={(e) => setExtra({ ...extra, questions: e.target.value })} /></div>
            <label className="flex items-center gap-2"><Switch checked={edit.active !== false} onCheckedChange={(c) => setEdit({ ...edit, active: c })} />Link ativo</label>
            <div className="flex justify-end gap-2 md:col-span-2">
              <Button variant="ghost" onClick={() => setEdit(null)}>Cancelar</Button>
              <Button onClick={salvar} disabled={save.isPending}>Salvar</Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
