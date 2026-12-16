import { useState } from "react";
import { Pin, PinOff, StickyNote } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { crm } from "@/hooks/useCrm";
import { cn } from "@/lib/utils";
import { sanitizeHtml, type CrmNote } from "@/lib/crm";

/** Anotação com a formatação original (negrito, listas, links) e o botão de fixar no topo do negócio. */
export function NotaCard({ nota, autor, onChange, recolher }: { nota: CrmNote; autor?: string | null; onChange?: () => void; recolher?: boolean }) {
  const longa = (nota.content ?? "").length > 500;
  const [aberta, setAberta] = useState(!recolher || !longa);
  const fixar = async () => {
    const { error } = await crm.from("crm_notes").update({ pinned: !nota.pinned }).eq("id", nota.id);
    if (error) toast.error(error.message); else onChange?.();
  };
  return (
    <div className={cn("group rounded-lg border p-3 text-sm", nota.pinned ? "border-amber-400/60 bg-amber-500/10" : "border-amber-500/30 bg-amber-500/5")}>
      <div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground">
        <StickyNote className="h-3 w-3" />{new Date(nota.created_at).toLocaleString("pt-BR")}{autor ? ` · ${autor}` : ""}
        {nota.pinned && <span className="rounded bg-amber-500/20 px-1.5 text-[10px] font-semibold uppercase text-amber-300">Fixada</span>}
        <Button size="icon" variant="ghost" className="ml-auto h-6 w-6 opacity-60 group-hover:opacity-100" title={nota.pinned ? "Desafixar" : "Fixar no topo"} onClick={() => void fixar()}>
          {nota.pinned ? <PinOff className="h-3.5 w-3.5" /> : <Pin className="h-3.5 w-3.5" />}
        </Button>
      </div>
      <div className={cn("nota-html break-words", !aberta && "max-h-32 overflow-hidden [mask-image:linear-gradient(to_bottom,black_60%,transparent)]", "leading-relaxed [&_a]:text-primary [&_a]:underline [&_li]:ml-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_ul]:pl-1 [&_b]:font-semibold [&_strong]:font-semibold [&_p]:mb-1")}
        dangerouslySetInnerHTML={{ __html: sanitizeHtml(nota.content) }} />
      {longa && recolher && <button className="mt-1 text-xs font-medium text-primary hover:underline" onClick={() => setAberta(!aberta)}>{aberta ? "Ver menos" : "Ver mais"}</button>}
    </div>
  );
}
