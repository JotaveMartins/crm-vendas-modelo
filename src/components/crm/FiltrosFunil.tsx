import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import SearchSelect from "@/components/SearchSelect";
import DatePickerField from "@/components/DatePickerField";
import { ChevronDown, Filter, Pencil, Pin, Plus, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { useCrmFiltros, useExcluirFiltro, useSalvarFiltro } from "@/hooks/useCrm";
import { OPS, semValor, totalCondicoes, valorEmLista, type FiltroCampo, type FiltroCondicao, type FiltroRegras, type FiltroSalvo } from "@/lib/crmFiltros";

export const SEM_FILTRO = "";
export const RASCUNHO = "rascunho";

/**
 * Barra de filtros do funil, como no Pipedrive: filtros fixados em um clique, lista de todos os salvos
 * e um editor com "todas estas condições" (E) e "qualquer destas condições" (OU).
 */
export function FiltrosFunil({ campos, ativo, setAtivo, rascunho, setRascunho }: {
  campos: FiltroCampo[]; ativo: string; setAtivo: (id: string) => void; rascunho: FiltroRegras; setRascunho: (r: FiltroRegras) => void;
}) {
  const { data: filtros = [] } = useCrmFiltros();
  const [editor, setEditor] = useState<{ filtro: Partial<FiltroSalvo> } | null>(null);
  const fixados = filtros.filter((f) => f.fixado);
  const atual = ativo === RASCUNHO ? null : filtros.find((f) => f.id === ativo);
  const nomeAtivo = ativo === RASCUNHO ? `Filtro sem nome (${totalCondicoes(rascunho)})` : atual?.nome;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Popover>
        <PopoverTrigger asChild>
          <Button variant={ativo ? "secondary" : "outline"} className="h-9 max-w-64">
            <Filter className="mr-1 h-4 w-4" /><span className="truncate">{nomeAtivo ?? "Filtros"}</span><ChevronDown className="ml-1 h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-80 p-2">
          <div className="max-h-72 overflow-y-auto">
            {filtros.length === 0 && <p className="px-2 py-1 text-sm text-muted-foreground">Nenhum filtro salvo ainda.</p>}
            {filtros.map((f) => (
              <div key={f.id} className={cn("group flex items-center gap-1 rounded px-2 py-1 text-sm hover:bg-accent", ativo === f.id && "bg-accent")}>
                <button className="min-w-0 flex-1 truncate text-left" onClick={() => setAtivo(f.id)}>{f.nome}</button>
                {f.compartilhado && <span className="text-[10px] text-muted-foreground">time</span>}
                {f.fixado && <Pin className="h-3 w-3 text-primary" />}
                <button className="opacity-0 group-hover:opacity-70" title="Editar" onClick={() => setEditor({ filtro: f })}><Pencil className="h-3.5 w-3.5" /></button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-2 border-t pt-2">
            <Button size="sm" className="flex-1" onClick={() => setEditor({ filtro: { nome: "", todas: [{ campo: "", op: "in" }], qualquer: [] } })}><Plus className="mr-1 h-4 w-4" />Novo filtro</Button>
            {ativo && <Button size="sm" variant="outline" onClick={() => setAtivo(SEM_FILTRO)}>Limpar</Button>}
          </div>
        </PopoverContent>
      </Popover>
      {fixados.length > 0 && <Pin className="ml-1 h-3.5 w-3.5 text-slate-500" />}
      {fixados.map((f) => (
        <button key={f.id} onClick={() => setAtivo(ativo === f.id ? SEM_FILTRO : f.id)}
          className={cn("rounded-md px-2.5 py-1 text-[13px] font-medium transition", ativo === f.id ? "bg-primary/20 text-primary" : "text-slate-300 hover:bg-muted")}>
          {f.nome}
        </button>
      ))}
      {ativo && (
        <Button size="sm" variant="ghost" className="h-8 text-[13px] text-slate-300" onClick={() => setEditor({ filtro: atual ?? { nome: "", ...rascunho } })}>
          <Pencil className="mr-1 h-3.5 w-3.5" />Editar condições
        </Button>
      )}
      {!ativo && (
        <Button size="sm" variant="ghost" className="h-8 text-[13px] text-slate-300" onClick={() => setEditor({ filtro: { nome: "", todas: [{ campo: "", op: "in" }], qualquer: [] } })}>
          <Plus className="mr-1 h-3.5 w-3.5" />Adicionar condição
        </Button>
      )}
      {editor && (
        <EditorFiltro campos={campos} inicial={editor.filtro} onClose={() => setEditor(null)}
          onAplicar={(r) => { setRascunho(r); setAtivo(RASCUNHO); setEditor(null); }}
          onSalvo={(id) => { setAtivo(id); setEditor(null); }}
          onExcluido={(id) => { if (ativo === id) setAtivo(SEM_FILTRO); setEditor(null); }} />
      )}
    </div>
  );
}

function EditorFiltro({ campos, inicial, onClose, onAplicar, onSalvo, onExcluido }: {
  campos: FiltroCampo[]; inicial: Partial<FiltroSalvo>; onClose: () => void;
  onAplicar: (r: FiltroRegras) => void; onSalvo: (id: string) => void; onExcluido: (id: string) => void;
}) {
  const { isAdmin, user } = useAuth();
  const salvar = useSalvarFiltro();
  const excluir = useExcluirFiltro();
  const [nome, setNome] = useState(inicial.nome ?? "");
  const [todas, setTodas] = useState<FiltroCondicao[]>(inicial.todas ?? []);
  const [qualquer, setQualquer] = useState<FiltroCondicao[]>(inicial.qualquer ?? []);
  const [fixado, setFixado] = useState(!!inicial.fixado);
  const [compartilhado, setCompartilhado] = useState(!!inicial.compartilhado);
  const podeEditar = !inicial.id || isAdmin || inicial.owner_id === user?.id;
  const regras = (): FiltroRegras => ({ todas: todas.filter((c) => c.campo), qualquer: qualquer.filter((c) => c.campo) });

  const gravar = async (comoNovo = false) => {
    if (!nome.trim()) { toast.error("Dê um nome ao filtro"); return; }
    const id = await salvar.mutateAsync({ ...(comoNovo ? {} : { id: inicial.id }), nome: nome.trim(), ...regras(), fixado, compartilhado: isAdmin && compartilhado });
    toast.success("Filtro salvo");
    onSalvo(id);
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader><DialogTitle>{inicial.id ? "Editar filtro" : "Novo filtro"}</DialogTitle></DialogHeader>
        <BlocoCondicoes titulo="Mostrar negócios que atendem a TODAS estas condições" campos={campos} lista={todas} setLista={setTodas} />
        <BlocoCondicoes titulo="E a PELO MENOS UMA destas condições" campos={campos} lista={qualquer} setLista={setQualquer} />
        <div className="grid gap-3 border-t pt-3 sm:grid-cols-[1fr_auto]">
          <div><Label>Nome do filtro</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Ex.: MQL e Médio" /></div>
          <div className="flex flex-col justify-end gap-1.5 text-sm">
            <label className="flex items-center gap-2"><Checkbox checked={fixado} onCheckedChange={(c) => setFixado(!!c)} />Fixar na barra do funil</label>
            {isAdmin && <label className="flex items-center gap-2"><Checkbox checked={compartilhado} onCheckedChange={(c) => setCompartilhado(!!c)} />Compartilhar com o time</label>}
          </div>
        </div>
        <DialogFooter className="flex-wrap gap-2 sm:justify-between">
          <div>
            {inicial.id && podeEditar && (
              <Button variant="ghost" className="text-destructive" onClick={async () => {
                if (!confirm(`Excluir o filtro ${inicial.nome}?`)) return;
                await excluir.mutateAsync(inicial.id!);
                onExcluido(inicial.id!);
              }}><Trash2 className="mr-1 h-4 w-4" />Excluir</Button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => onAplicar(regras())}>Aplicar sem salvar</Button>
            {inicial.id && <Button variant="outline" disabled={salvar.isPending} onClick={() => void gravar(true)}>Salvar como novo</Button>}
            {podeEditar && <Button disabled={salvar.isPending} onClick={() => void gravar()}>Salvar</Button>}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BlocoCondicoes({ titulo, campos, lista, setLista }: {
  titulo: string; campos: FiltroCampo[]; lista: FiltroCondicao[]; setLista: (l: FiltroCondicao[]) => void;
}) {
  const opcoesCampo = useMemo(() => campos.map((c) => ({ value: c.campo, label: c.label, hint: c.grupo })), [campos]);
  const muda = (i: number, c: FiltroCondicao) => setLista(lista.map((x, j) => (j === i ? c : x)));
  return (
    <div className="space-y-2 rounded-lg border p-3">
      <p className="text-sm font-medium">{titulo}</p>
      {lista.map((c, i) => {
        const campo = campos.find((x) => x.campo === c.campo);
        const ops = campo ? OPS[campo.tipo] : [];
        return (
          <div key={i} className="grid items-start gap-2 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)_minmax(0,1.3fr)_auto]">
            <SearchSelect options={opcoesCampo} value={c.campo} placeholder="Campo"
              onChange={(v) => { const t = campos.find((x) => x.campo === v); muda(i, { campo: v, op: t ? OPS[t.tipo][0].op : "eq" }); }} />
            <Select value={c.op} onValueChange={(op) => muda(i, { ...c, op: op as FiltroCondicao["op"], valor: valorEmLista(op as FiltroCondicao["op"]) === valorEmLista(c.op) ? c.valor : undefined })} disabled={!campo}>
              <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
              <SelectContent>{ops.map((o) => <SelectItem key={o.op} value={o.op}>{o.label}</SelectItem>)}</SelectContent>
            </Select>
            {campo && !semValor(c.op) ? <ValorCondicao campo={campo} cond={c} onChange={(valor) => muda(i, { ...c, valor })} /> : <span />}
            <Button size="icon" variant="ghost" className="h-9 w-9" onClick={() => setLista(lista.filter((_, j) => j !== i))} title="Remover condição"><X className="h-4 w-4" /></Button>
          </div>
        );
      })}
      <Button size="sm" variant="ghost" onClick={() => setLista([...lista, { campo: "", op: "in" }])}><Plus className="mr-1 h-4 w-4" />Adicionar condição</Button>
    </div>
  );
}

function ValorCondicao({ campo, cond, onChange }: { campo: FiltroCampo; cond: FiltroCondicao; onChange: (v: unknown) => void }) {
  if (valorEmLista(cond.op)) {
    const sel = Array.isArray(cond.valor) ? (cond.valor as string[]) : [];
    const nomes = sel.map((v) => campo.opcoes?.find((o) => o.value === v)?.label ?? v);
    return (
      <Popover>
        <PopoverTrigger asChild>
          <Button variant="outline" className="h-9 w-full justify-between font-normal"><span className="truncate">{nomes.length ? nomes.join(", ") : "Escolher"}</span><ChevronDown className="h-4 w-4 opacity-50" /></Button>
        </PopoverTrigger>
        <PopoverContent className="max-h-72 w-64 overflow-y-auto p-2">
          {(campo.opcoes ?? []).map((o) => (
            <label key={o.value} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent">
              <Checkbox checked={sel.includes(o.value)} onCheckedChange={(c) => onChange(c ? [...sel, o.value] : sel.filter((x) => x !== o.value))} />{o.label}
            </label>
          ))}
          {!campo.opcoes?.length && <p className="px-2 text-sm text-muted-foreground">Sem opções.</p>}
        </PopoverContent>
      </Popover>
    );
  }
  if (campo.tipo === "data" && cond.op !== "last_days" && cond.op !== "next_days") {
    return <DatePickerField className="h-9" value={typeof cond.valor === "string" ? cond.valor : ""} onChange={(v) => onChange(v || undefined)} />;
  }
  const tipo = campo.tipo === "data" && cond.op !== "last_days" && cond.op !== "next_days" ? "date" : campo.tipo === "hora" ? "time"
    : campo.tipo === "numero" || cond.op === "last_days" || cond.op === "next_days" ? "number" : "text";
  return (
    <Input className="h-9" type={tipo} value={cond.valor == null || Array.isArray(cond.valor) ? "" : String(cond.valor)}
      placeholder={cond.op === "last_days" || cond.op === "next_days" ? "Dias" : "Valor"} onChange={(e) => onChange(e.target.value)} />
  );
}
