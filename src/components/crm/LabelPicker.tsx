import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Input } from "@/components/ui/input";
import { Check, Plus, Search, X } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { crm, useCrmMeta } from "@/hooks/useCrm";
import { LABEL_BAR, LABEL_COLORS } from "@/lib/crm";

const CORES = ["green", "yellow", "red", "blue", "purple", "pink", "gray", "dark-gray"];

/** Etiquetas do negócio como no Pipedrive: buscar, marcar e criar uma nova sem sair do negócio. */
export function LabelPicker({ selected, onChange }: { selected: string[]; onChange: (labels: string[]) => void }) {
  const { data: meta } = useCrmMeta();
  const { isAdmin } = useAuth();
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [cor, setCor] = useState("gray");
  const [criando, setCriando] = useState(false);
  const labels = useMemo(() => meta?.labels ?? [], [meta]);
  const cls = (name: string) => LABEL_COLORS[labels.find((l) => l.name === name)?.color ?? "gray"] ?? LABEL_COLORS.gray;
  const q = busca.trim();
  const visiveis = useMemo(() => labels.filter((l) => l.name.toLowerCase().includes(q.toLowerCase())), [labels, q]);
  const existe = labels.some((l) => l.name.toLowerCase() === q.toLowerCase());
  const alternar = (name: string) => onChange(selected.includes(name) ? selected.filter((x) => x !== name) : [...selected, name]);

  const criar = async () => {
    if (!q || existe) return;
    setCriando(true);
    const position = Math.max(0, ...labels.map((l) => l.position)) + 1;
    const { error } = await crm.from("crm_labels").insert({ name: q, color: cor, position });
    setCriando(false);
    if (error) { toast.error(error.message); return; }
    await qc.invalidateQueries({ queryKey: ["crm", "meta"] });
    onChange([...selected, q]);
    setBusca("");
    toast.success(`Etiqueta ${q} criada`);
  };

  return (
    <div className="flex flex-wrap items-center gap-1 py-0.5">
      {selected.map((l) => (
        <span key={l} className={cn("inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-semibold", cls(l))}>
          {l}
          <button type="button" onClick={() => alternar(l)} className="opacity-60 hover:opacity-100" aria-label={`Tirar ${l}`}><X className="h-3 w-3" /></button>
        </span>
      ))}
      <Popover onOpenChange={(o) => { if (!o) setBusca(""); }}>
        <PopoverTrigger asChild>
          <button type="button" className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[12px] text-slate-400 hover:bg-muted hover:text-slate-200">
            <Plus className="h-3 w-3" />{selected.length ? "" : "Etiqueta"}
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64 p-2" align="start">
          <div className="relative">
            <Search className="absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
            <Input autoFocus value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Buscar etiquetas" className="h-8 pl-7 text-sm"
              onKeyDown={(e) => { if (e.key === "Enter") { if (visiveis.length === 1) alternar(visiveis[0].name); else if (isAdmin && !existe) void criar(); } }} />
          </div>
          <div className="mt-2 max-h-64 space-y-0.5 overflow-y-auto">
            {visiveis.map((l) => (
              <button key={l.name} type="button" onClick={() => alternar(l.name)} className="flex w-full items-center justify-between rounded px-2 py-1.5 hover:bg-accent">
                <span className={cn("rounded border px-1.5 py-0.5 text-[11px] font-semibold", cls(l.name))}>{l.name}</span>
                {selected.includes(l.name) && <Check className="h-4 w-4 text-primary" />}
              </button>
            ))}
            {visiveis.length === 0 && !q && <p className="px-2 py-1 text-xs text-muted-foreground">Nenhuma etiqueta.</p>}
          </div>
          {q && !existe && (
            <div className="mt-2 space-y-2 border-t pt-2">
              {isAdmin ? (
                <>
                  <div className="flex flex-wrap gap-1.5">
                    {CORES.map((c) => (
                      <button key={c} type="button" onClick={() => setCor(c)} aria-label={c}
                        className={cn("h-5 w-5 rounded-full ring-offset-2 ring-offset-popover", LABEL_BAR[c], cor === c && "ring-2 ring-primary")} />
                    ))}
                  </div>
                  <button type="button" disabled={criando} onClick={() => void criar()} className="flex w-full items-center gap-1.5 rounded px-2 py-1.5 text-sm text-primary hover:bg-accent">
                    <Plus className="h-4 w-4" />Criar etiqueta <span className={cn("rounded border px-1.5 text-[11px] font-semibold", LABEL_COLORS[cor])}>{q}</span>
                  </button>
                </>
              ) : <p className="px-2 text-xs text-muted-foreground">Só o administrador cria etiquetas novas.</p>}
            </div>
          )}
          <p className="mt-2 px-1 text-[11px] text-muted-foreground">Etiquetas de disparo enviam o template do WhatsApp quando as automações estão ligadas.</p>
        </PopoverContent>
      </Popover>
    </div>
  );
}
