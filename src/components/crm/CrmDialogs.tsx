import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import SearchSelect from "@/components/SearchSelect";
import { FieldInput } from "@/components/crm/FieldInput";
import { ActivityForm } from "@/components/crm/ActivityForm";
import { crm, useCrmInvalidate, useCrmMeta, useCrmPeople, useSaveActivity } from "@/hooks/useCrm";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { ACTIVITY_TYPES, OUTCOMES, emailLink, hojeSP, htmlToText, type ProgramaEmail, missingRequired, type CrmActivity, type CrmActivityType } from "@/lib/crm";

/** Novo negócio, com pessoa nova ou existente. */
export function NewDealDialog({ open, onOpenChange, pipelineId, stageId, pessoa }: {
  open: boolean; onOpenChange: (o: boolean) => void; pipelineId: number | null; stageId?: number | null;
  /** Negócio novo para uma pessoa já conhecida (página da pessoa). */
  pessoa?: { id: number; name: string } | null;
}) {
  const { data: meta } = useCrmMeta();
  const nav = useNavigate();
  const inv = useCrmInvalidate();
  const [busca, setBusca] = useState("");
  const { data: people = [] } = useCrmPeople(busca);
  const [personId, setPersonId] = useState("");
  const [nome, setNome] = useState("");
  const [telefone, setTelefone] = useState("");
  const [email, setEmail] = useState("");
  const [title, setTitle] = useState("");
  const [value, setValue] = useState("");
  const [pipe, setPipe] = useState<number | null>(pipelineId);
  const [stage, setStage] = useState<number | null>(stageId ?? null);
  const [fields, setFields] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const pessoaId = pessoa?.id ?? null;

  useEffect(() => {
    if (!open) return;
    setPersonId(pessoaId ? String(pessoaId) : ""); setNome(""); setTelefone(""); setEmail(""); setTitle(""); setValue(""); setFields({}); setBusca("");
    setPipe(pipelineId); setStage(stageId ?? null);
  }, [open, pipelineId, stageId, pessoaId]);

  const stages = useMemo(() => (meta?.stages ?? []).filter((s) => s.pipeline_id === pipe), [meta, pipe]);
  useEffect(() => { if (stages.length && !stages.some((s) => s.id === stage)) setStage(stages[0].id); }, [stages, stage]);
  const stAtual = stages.find((s) => s.id === stage);
  // No cadastro aparecem os campos marcados "No cadastro" e os obrigatórios da etapa escolhida.
  const addFields = (meta?.fields ?? []).filter((f) => !f.system && (f.show_in_add || stAtual?.required_fields.includes(f.key)));

  const salvar = async () => {
    if (!pipe || !stage) return;
    if (!personId && !nome.trim()) { toast.error("Informe a pessoa"); return; }
    const st = stages.find((s) => s.id === stage);
    const falta = missingRequired({ fields, value: Number(value) || 0, title, person_id: personId ? 1 : nome ? 1 : null }, st, meta?.fields ?? []);
    if (falta.length) { toast.error(`Preencha: ${falta.join(", ")}`); return; }
    setSaving(true);
    try {
      const user = (await supabase.auth.getUser()).data.user;
      let pid = personId ? Number(personId) : null;
      if (!pid) {
        const { data, error } = await crm.from("crm_people").insert({ name: nome.trim(), phone: telefone.trim() || null, phones: telefone.trim() ? [telefone.trim()] : [], email: email.trim() || null, owner_id: user?.id }).select("id").single();
        if (error) throw error;
        pid = data.id;
      }
      const personName = pessoa && personId === String(pessoa.id) ? pessoa.name : personId ? people.find((p) => String(p.id) === personId)?.name : nome.trim();
      const { data, error } = await crm.from("crm_deals").insert({
        title: title.trim() || personName || "Novo negócio", person_id: pid, pipeline_id: pipe, stage_id: stage, value: Number(value) || 0,
        fields, owner_id: user?.id, created_by: user?.id, origin: "manual",
      }).select("id").single();
      if (error) throw error;
      inv(data.id);
      onOpenChange(false);
      nav(`/vendas/negocio/${data.id}`);
    } catch (e) {
      toast.error((e as { message?: string }).message ?? "Erro ao salvar");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader><DialogTitle>Novo negócio</DialogTitle></DialogHeader>
        <div className="space-y-3">
          {pessoa ? (
            <div><Label>Pessoa</Label><p className="mt-1 rounded-md border bg-muted/30 px-3 py-2 text-sm font-medium">{pessoa.name}</p></div>
          ) : (
          <div>
            <Label>Pessoa já cadastrada</Label>
            <Input placeholder="Buscar por nome, telefone ou e-mail" value={busca} onChange={(e) => setBusca(e.target.value)} className="mb-2" />
            <SearchSelect
              options={people.map((p) => ({ value: String(p.id), label: p.name, hint: p.phone }))}
              value={personId} onChange={setPersonId} allowEmpty emptyLabel="Cadastrar pessoa nova" placeholder="Cadastrar pessoa nova"
            />
          </div>
          )}
          {!personId && (
            <div className="grid grid-cols-2 gap-2">
              <div className="col-span-2"><Label>Nome</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} /></div>
              <div><Label>Telefone</Label><Input value={telefone} onChange={(e) => setTelefone(e.target.value)} placeholder="(11) 99999-9999" /></div>
              <div><Label>E-mail</Label><Input value={email} onChange={(e) => setEmail(e.target.value)} /></div>
            </div>
          )}
          <div><Label>Título do negócio</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Se ficar vazio, usa o nome da pessoa" /></div>
          <div className="grid grid-cols-3 gap-2">
            <div>
              <Label>Funil</Label>
              <Select value={pipe ? String(pipe) : ""} onValueChange={(v) => setPipe(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{(meta?.pipelines ?? []).map((p) => <SelectItem key={p.id} value={String(p.id)}>{p.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <Label>Etapa</Label>
              <Select value={stage ? String(stage) : ""} onValueChange={(v) => setStage(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{stages.map((s) => <SelectItem key={s.id} value={String(s.id)}>{s.name}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div><Label>Valor</Label><Input type="number" value={value} onChange={(e) => setValue(e.target.value)} /></div>
          </div>
          {addFields.map((f) => (
            <div key={f.key}>
              <Label>{f.label}{stAtual?.required_fields.includes(f.key) && <span className="text-destructive"> *</span>}</Label>
              <FieldInput field={f} value={fields[f.key]} onCommit={(v) => setFields((cur) => { const n = { ...cur }; if (v === null || v === "" || (Array.isArray(v) && !v.length)) delete n[f.key]; else n[f.key] = v; return n; })} />
            </div>
          ))}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button onClick={salvar} disabled={saving}>{saving ? "Salvando..." : "Criar negócio"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Agendar ou editar atividade (ligação, reunião, tarefa...), no mesmo formulário da aba Atividade do negócio. */
export function ActivityDialog({ open, onOpenChange, dealId, personId, activity, inicial }: {
  open: boolean; onOpenChange: (o: boolean) => void; dealId: number | null; personId?: number | null; activity?: CrmActivity | null;
  inicial?: { date?: string; time?: string } | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl">
        <DialogHeader><DialogTitle>{activity ? "Editar atividade" : "Agendar atividade"}</DialogTitle></DialogHeader>
        {open && <ActivityForm dealId={dealId} personId={personId} activity={activity} inicial={inicial} onDone={() => onOpenChange(false)} onCancel={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

/** Entradas para os campos obrigatórios que faltam (Valor incluído). Pessoa só pode ser vinculada no negócio. */
export function CamposObrigatorios({ keys, vals, setVals }: { keys: string[]; vals: Record<string, unknown>; setVals: (f: (c: Record<string, unknown>) => Record<string, unknown>) => void }) {
  const { data: meta } = useCrmMeta();
  if (!keys.length) return null;
  return (
    <div className="space-y-3">
      {keys.map((k) => {
        if (k === "person") return <p key={k} className="text-sm text-amber-600">Vincule uma pessoa ao negócio antes.</p>;
        const f = k === "value" ? { key: "value", label: "Valor", type: "money" as const, options: [] } : meta?.fields.find((x) => x.key === k);
        if (!f) return null;
        return (
          <div key={k}>
            <Label>{f.label} <span className="text-destructive">*</span></Label>
            <FieldInput field={f} value={vals[k]} onCommit={(v) => setVals((c) => ({ ...c, [k]: v }))} />
          </div>
        );
      })}
    </div>
  );
}

const preenchido = (v: unknown) => !(v === null || v === undefined || v === "" || (Array.isArray(v) && !v.length));
/** Rótulos dos campos que ainda faltam no diálogo. */
function faltandoNoDialogo(keys: string[], vals: Record<string, unknown>, labels: Map<string, string>): string[] {
  return keys.filter((k) => k === "person" || !preenchido(vals[k])).map((k) => (k === "value" ? "Valor" : k === "person" ? "Pessoa" : labels.get(k) ?? k));
}

/** Pede os campos obrigatórios antes de mover de etapa ou marcar ganho, como no Pipedrive. */
export function RequiredDialog({ open, titulo, botao, keys, onCancel, onConfirm }: {
  open: boolean; titulo: string; botao: string; keys: string[]; onCancel: () => void; onConfirm: (vals: Record<string, unknown>) => void;
}) {
  const { data: meta } = useCrmMeta();
  const [vals, setVals] = useState<Record<string, unknown>>({});
  const assinatura = keys.join(",");
  useEffect(() => { if (open) setVals({}); }, [open, assinatura]);
  const labels = useMemo(() => new Map((meta?.fields ?? []).map((f) => [f.key, f.label])), [meta]);
  const confirmar = () => {
    const faltam = faltandoNoDialogo(keys, vals, labels);
    if (faltam.length) { toast.error(`Preencha: ${faltam.join(", ")}`); return; }
    onConfirm(vals);
  };
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader><DialogTitle>{titulo}</DialogTitle></DialogHeader>
        <p className="text-sm text-muted-foreground">Estes campos são obrigatórios nesta etapa.</p>
        <CamposObrigatorios keys={keys} vals={vals} setVals={setVals} />
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>Cancelar</Button>
          <Button onClick={confirmar}>{botao}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Marcar como perdido com motivo. Com `campos`, pede também os obrigatórios para perder
 * (em massa, o valor escolhido só entra nos negócios em que o campo está vazio).
 */
export function LostDialog({ open, onOpenChange, onConfirm, campos = [], emMassa }: {
  open: boolean; onOpenChange: (o: boolean) => void; onConfirm: (reason: string, vals: Record<string, unknown>) => void; campos?: string[]; emMassa?: boolean;
}) {
  const { data: meta } = useCrmMeta();
  const [reason, setReason] = useState("");
  const [vals, setVals] = useState<Record<string, unknown>>({});
  useEffect(() => { if (open) { setReason(""); setVals({}); } }, [open]);
  const labels = useMemo(() => new Map((meta?.fields ?? []).map((f) => [f.key, f.label])), [meta]);
  const keys = campos.filter((k) => k !== "person");
  const confirmar = () => {
    const faltam = faltandoNoDialogo(keys, vals, labels);
    if (faltam.length) { toast.error(`Preencha: ${faltam.join(", ")}`); return; }
    onConfirm(reason, vals);
    onOpenChange(false);
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-sm overflow-y-auto">
        <DialogHeader><DialogTitle>Marcar como perdido</DialogTitle></DialogHeader>
        <Label>Motivo da perda</Label>
        <Select value={reason} onValueChange={setReason}>
          <SelectTrigger><SelectValue placeholder="Escolha o motivo" /></SelectTrigger>
          <SelectContent>{(meta?.lostReasons ?? []).map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}</SelectContent>
        </Select>
        {keys.length > 0 && emMassa && <p className="text-xs text-muted-foreground">Os campos abaixo só são gravados nos negócios em que estão vazios.</p>}
        <CamposObrigatorios keys={keys} vals={vals} setVals={setVals} />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button variant="destructive" disabled={!reason} onClick={confirmar}>Perdido</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Escreve um e-mail no Gmail, no Outlook ou no programa padrão e registra o envio como atividade concluída do negócio. */
export function EmailDialog({ open, onOpenChange, dealId, personId, para }: {
  open: boolean; onOpenChange: (v: boolean) => void; dealId: number; personId: number | null; para: string;
}) {
  const save = useSaveActivity();
  const [dest, setDest] = useState(para);
  const [assunto, setAssunto] = useState("");
  const [corpo, setCorpo] = useState("");
  useEffect(() => { if (open) { setDest(para); setAssunto(""); setCorpo(""); } }, [open, para]);
  const abrir = (programa: ProgramaEmail) => {
    if (!dest.includes("@")) { toast.error("Informe um e-mail válido"); return; }
    window.open(emailLink(programa, dest.trim(), assunto, corpo), programa === "padrao" ? "_self" : "_blank", "noopener");
    save.mutate({
      deal_id: dealId, person_id: personId, type: "email", done: true, done_at: new Date().toISOString(), due_date: hojeSP(),
      subject: `E-mail: ${assunto || "(sem assunto)"}`, note: [`Para: ${dest.trim()}`, corpo].filter(Boolean).join("\n\n"),
    }, { onSuccess: () => { toast.success("E-mail registrado no negócio"); onOpenChange(false); } });
  };
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader><DialogTitle>Enviar e-mail</DialogTitle></DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1"><Label>Para</Label><Input value={dest} onChange={(e) => setDest(e.target.value)} /></div>
          <div className="space-y-1"><Label>Assunto</Label><Input value={assunto} onChange={(e) => setAssunto(e.target.value)} /></div>
          <div className="space-y-1"><Label>Mensagem</Label><Textarea rows={8} value={corpo} onChange={(e) => setCorpo(e.target.value)} /></div>
          <p className="text-xs text-muted-foreground">O e-mail abre pronto no seu programa; é lá que você confere e envia. O CRM guarda o registro no histórico do negócio.</p>
        </div>
        <DialogFooter className="flex-wrap gap-2 sm:justify-start">
          <Button onClick={() => abrir("gmail")} disabled={save.isPending}>Abrir no Gmail</Button>
          <Button variant="outline" onClick={() => abrir("outlook")} disabled={save.isPending}>Abrir no Outlook</Button>
          <Button variant="ghost" onClick={() => abrir("padrao")} disabled={save.isPending}>Programa do computador</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
