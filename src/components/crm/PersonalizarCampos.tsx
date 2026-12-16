import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ChevronDown, ChevronUp, Eye, EyeOff, Plus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { crm } from "@/hooks/useCrm";
import { cn } from "@/lib/utils";
import { chaveCampo, moverCampo, moverGrupo, trocarGrupo, type CrmField, type CrmFieldType } from "@/lib/crm";

const TIPOS_CAMPO: { value: CrmFieldType; label: string }[] = [
  { value: "text", label: "Texto" }, { value: "textarea", label: "Texto longo" }, { value: "select", label: "Opção única" },
  { value: "multiselect", label: "Várias opções" }, { value: "number", label: "Número" }, { value: "money", label: "Dinheiro" },
  { value: "date", label: "Data" }, { value: "time", label: "Hora" }, { value: "phone", label: "Telefone" },
  { value: "email", label: "E-mail" }, { value: "url", label: "Link" },
];
const NOVO_GRUPO = "__novo__";

/**
 * Campos do negócio como no Pipedrive: criar, esconder (os dados ficam guardados), reordenar e trocar de grupo.
 * Só admin altera a estrutura do CRM (regra do banco).
 */
export function PersonalizarCampos({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const qc = useQueryClient();
  const { data: campos = [], refetch } = useQuery({
    queryKey: ["crm", "fields-todos"],
    enabled: open,
    queryFn: async () => {
      const { data, error } = await crm.from("crm_fields").select("*").order("position");
      if (error) throw error;
      return data as CrmField[];
    },
  });
  const [salvando, setSalvando] = useState(false);
  const editaveis = campos.filter((f) => !f.system);
  const grupos = useMemo(() => {
    const g: string[] = [];
    for (const f of editaveis) if (!g.includes(f.group_name)) g.push(f.group_name);
    return g;
  }, [editaveis]);

  const recarregar = async () => {
    await refetch();
    qc.invalidateQueries({ queryKey: ["crm", "meta"] });
  };
  const gravar = async (mud: { key: string; position: number; group_name: string }[]) => {
    if (!mud.length) return;
    setSalvando(true);
    const erros = (await Promise.all(mud.map((m) => crm.from("crm_fields").update({ position: m.position, group_name: m.group_name }).eq("key", m.key))))
      .filter((r) => r.error);
    setSalvando(false);
    if (erros.length) toast.error(erros[0].error!.message);
    await recarregar();
  };
  const alternar = async (f: CrmField) => {
    const { error } = await crm.from("crm_fields").update({ active: !f.active }).eq("key", f.key);
    if (error) { toast.error(error.message); return; }
    toast.success(f.active ? `"${f.label}" escondido. Os valores ficam guardados.` : `"${f.label}" voltou a aparecer.`);
    await recarregar();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Personalizar campos do negócio</DialogTitle>
          <DialogDescription>Vale para todos os negócios. Esconder um campo não apaga o que já foi preenchido.</DialogDescription>
        </DialogHeader>

        <NovoCampo grupos={grupos} existentes={campos.map((c) => c.key)} ultimaPosicao={Math.max(0, ...campos.map((c) => c.position))} onCriado={recarregar} />

        <div className={cn("space-y-3", salvando && "pointer-events-none opacity-60")}>
          {grupos.map((g, gi) => {
            const doGrupo = editaveis.filter((f) => f.group_name === g);
            return (
              <section key={g} className="rounded-lg border">
                <div className="flex items-center gap-2 border-b bg-muted/30 px-3 py-2">
                  <span className="flex-1 text-sm font-semibold">{g} <span className="ml-1 text-xs font-normal text-muted-foreground">{doGrupo.filter((f) => f.active).length} visíveis</span></span>
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={gi === 0} onClick={() => gravar(moverGrupo(campos, g, -1))} aria-label="Subir grupo"><ChevronUp className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" className="h-7 w-7" disabled={gi === grupos.length - 1} onClick={() => gravar(moverGrupo(campos, g, 1))} aria-label="Descer grupo"><ChevronDown className="h-4 w-4" /></Button>
                </div>
                <div className="divide-y">
                  {doGrupo.map((f, i) => (
                    <div key={f.key} className={cn("flex items-center gap-2 px-3 py-1.5", !f.active && "opacity-50")}>
                      <Button size="icon" variant="ghost" className="h-7 w-7 shrink-0" onClick={() => alternar(f)} title={f.active ? "Esconder" : "Mostrar"} aria-label={f.active ? `Esconder ${f.label}` : `Mostrar ${f.label}`}>
                        {f.active ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                      </Button>
                      <span className="min-w-0 flex-1 truncate text-sm">{f.label}</span>
                      <span className="hidden text-xs text-muted-foreground sm:inline">{TIPOS_CAMPO.find((t) => t.value === f.type)?.label ?? f.type}</span>
                      <Select value={f.group_name} onValueChange={(v) => void gravar(trocarGrupo(campos, f.key, v))}>
                        <SelectTrigger className="h-7 w-40 text-xs" aria-label={`Grupo de ${f.label}`}><SelectValue /></SelectTrigger>
                        <SelectContent>{grupos.map((x) => <SelectItem key={x} value={x}>{x}</SelectItem>)}</SelectContent>
                      </Select>
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === 0} onClick={() => gravar(moverCampo(campos, f.key, -1))} aria-label="Subir"><ChevronUp className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" disabled={i === doGrupo.length - 1} onClick={() => gravar(moverCampo(campos, f.key, 1))} aria-label="Descer"><ChevronDown className="h-4 w-4" /></Button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function NovoCampo({ grupos, existentes, ultimaPosicao, onCriado }: { grupos: string[]; existentes: string[]; ultimaPosicao: number; onCriado: () => void }) {
  const [aberto, setAberto] = useState(false);
  const [nome, setNome] = useState("");
  const [tipo, setTipo] = useState<CrmFieldType>("text");
  const [grupo, setGrupo] = useState("");
  const [grupoNovo, setGrupoNovo] = useState("");
  const [opcoes, setOpcoes] = useState("");
  const [salvando, setSalvando] = useState(false);
  const comOpcoes = tipo === "select" || tipo === "multiselect";
  const grupoFinal = grupo === NOVO_GRUPO ? grupoNovo.trim() : grupo || grupos[0] || "Outros";
  const lista = opcoes.split("\n").map((x) => x.trim()).filter(Boolean);
  const ok = nome.trim() && grupoFinal && (!comOpcoes || lista.length > 0);

  const criar = async () => {
    if (!ok) return;
    setSalvando(true);
    const { error } = await crm.from("crm_fields").insert({
      key: chaveCampo(nome, existentes), label: nome.trim(), type: tipo, options: comOpcoes ? lista : [], group_name: grupoFinal,
      position: ultimaPosicao + 10, active: true, system: false, show_in_card: false, show_in_add: false,
    });
    setSalvando(false);
    if (error) { toast.error(error.message); return; }
    toast.success(`Campo "${nome.trim()}" criado.`);
    setNome(""); setOpcoes(""); setTipo("text"); setGrupoNovo(""); setAberto(false);
    onCriado();
  };

  if (!aberto) return <Button variant="outline" className="w-fit" onClick={() => setAberto(true)}><Plus className="mr-1 h-4 w-4" /> Novo campo</Button>;
  return (
    <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="sm:col-span-3"><Label>Nome do campo</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: Segmento" autoFocus /></div>
        <div>
          <Label>Tipo</Label>
          <Select value={tipo} onValueChange={(v) => setTipo(v as CrmFieldType)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{TIPOS_CAMPO.map((t) => <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>)}</SelectContent>
          </Select>
        </div>
        <div className={grupo === NOVO_GRUPO ? "" : "sm:col-span-2"}>
          <Label>Grupo</Label>
          <Select value={grupo || grupos[0] || NOVO_GRUPO} onValueChange={setGrupo}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              {grupos.map((g) => <SelectItem key={g} value={g}>{g}</SelectItem>)}
              <SelectItem value={NOVO_GRUPO}>Novo grupo...</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {grupo === NOVO_GRUPO && <div><Label>Nome do grupo</Label><Input value={grupoNovo} onChange={(e) => setGrupoNovo(e.target.value)} /></div>}
      </div>
      {comOpcoes && <div><Label>Opções</Label><Textarea rows={4} value={opcoes} onChange={(e) => setOpcoes(e.target.value)} placeholder="Uma opção por linha" /></div>}
      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => setAberto(false)}>Cancelar</Button>
        <Button disabled={!ok || salvando} onClick={criar}>{salvando ? "Criando..." : "Criar campo"}</Button>
      </div>
    </div>
  );
}
