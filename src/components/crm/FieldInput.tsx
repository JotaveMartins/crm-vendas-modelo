import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { ChevronDown, Pencil } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CrmField } from "@/lib/crm";
import DatePickerField from "@/components/DatePickerField";

const VAZIO = "__vazio__";

/** Campo personalizado editável. Grava ao sair do campo (texto) ou ao escolher (listas e datas). */
export function FieldInput({ field, value, onCommit, disabled, autoOpen, onDone }: {
  field: Pick<CrmField, "type" | "options" | "label">; value: unknown; onCommit: (v: unknown) => void; disabled?: boolean;
  /** Edição em linha: já abre a lista ou foca o campo, e avisa em onDone quando o usuário sai. */
  autoOpen?: boolean; onDone?: () => void;
}) {
  const [draft, setDraft] = useState<string>(value == null ? "" : String(value));
  useEffect(() => setDraft(value == null ? "" : String(value)), [value]);
  const commitText = () => {
    const cur = value == null ? "" : String(value);
    if (draft === cur) return;
    if (field.type === "number" || field.type === "money") onCommit(draft === "" ? null : Number(draft.replace(",", ".")));
    else onCommit(draft.trim() === "" ? null : draft.trim());
  };

  if (field.type === "select") {
    const opts = Array.from(new Set([...(field.options ?? []), ...(value ? [String(value)] : [])]));
    return (
      <Select value={value ? String(value) : VAZIO} onValueChange={(v) => onCommit(v === VAZIO ? null : v)} disabled={disabled}
        defaultOpen={autoOpen} onOpenChange={(o) => { if (!o) onDone?.(); }}>
        <SelectTrigger className="h-8"><SelectValue placeholder="Escolher" /></SelectTrigger>
        <SelectContent>
          <SelectItem value={VAZIO}>Nenhum</SelectItem>
          {opts.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
        </SelectContent>
      </Select>
    );
  }
  if (field.type === "multiselect") {
    const cur = Array.isArray(value) ? (value as string[]) : value ? [String(value)] : [];
    return (
      <Popover defaultOpen={autoOpen} onOpenChange={(o) => { if (!o) onDone?.(); }}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="h-8 w-full justify-between font-normal" disabled={disabled}>
            <span className="truncate">{cur.length ? cur.join(", ") : "Escolher"}</span>
            <ChevronDown className="h-4 w-4 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-56 p-2">
          {field.options.map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-accent">
              <Checkbox checked={cur.includes(o)} onCheckedChange={(c) => onCommit(c ? [...cur, o] : cur.filter((x) => x !== o))} />
              {o}
            </label>
          ))}
        </PopoverContent>
      </Popover>
    );
  }
  if (field.type === "textarea") {
    return <Textarea className="min-h-[60px] text-sm" autoFocus={autoOpen} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={() => { commitText(); onDone?.(); }} disabled={disabled} />;
  }
  if (field.type === "date") {
    return (
      <DatePickerField value={value ? String(value).slice(0, 10) : ""} disabled={disabled} defaultOpen={autoOpen} onClose={onDone}
        className="h-8 bg-transparent text-sm" placeholder="Escolher data" onChange={(v) => onCommit(v || null)} />
    );
  }
  const type = field.type === "time" ? "time" : field.type === "number" || field.type === "money" ? "number" : field.type === "email" ? "email" : "text";
  return (
    <Input
      className="h-8 text-sm"
      type={type}
      value={draft}
      disabled={disabled}
      autoFocus={autoOpen}
      onChange={(e) => { setDraft(e.target.value); if (type === "time") onCommit(e.target.value || null); }}
      onBlur={() => { if (type !== "time") commitText(); onDone?.(); }}
      onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); if (e.key === "Escape") { setDraft(value == null ? "" : String(value)); onDone?.(); } }}
    />
  );
}

/** Linha "rótulo: valor" como no Pipedrive. Clique no valor para editar. */
export function InlineField({ label, field, value, onCommit, required, display, disabled }: {
  label: string; field: Pick<CrmField, "type" | "options" | "label">; value: unknown; onCommit: (v: unknown) => void;
  required?: boolean; display?: React.ReactNode; disabled?: boolean;
}) {
  const [editando, setEditando] = useState(false);
  const texto = display ?? textoDoCampo(value, field.type);
  return (
    <div className="grid min-h-[32px] grid-cols-[150px_1fr] items-center gap-2">
      <span className="truncate text-[13px] text-slate-400" title={label}>{label}{required ? <span className="text-destructive"> *</span> : null}</span>
      {editando && !disabled ? (
        <FieldInput field={field} value={value} autoOpen onCommit={(v) => { onCommit(v); if (field.type !== "multiselect") setEditando(false); }} onDone={() => setEditando(false)} />
      ) : (
        <button type="button" disabled={disabled} onClick={() => setEditando(true)}
          className="group flex min-h-[28px] min-w-0 items-center justify-between gap-2 rounded px-2 text-left text-[13px] text-slate-100 hover:bg-muted/60 disabled:cursor-default disabled:hover:bg-transparent">
          <span className={cn("min-w-0 break-words", !texto && "text-slate-500")}>{texto || "-"}</span>
          {!disabled && <Pencil className="h-3 w-3 shrink-0 opacity-0 transition group-hover:opacity-60" />}
        </button>
      )}
    </div>
  );
}

function textoDoCampo(v: unknown, type: string): string {
  if (v === null || v === undefined || v === "") return "";
  if (Array.isArray(v)) return v.join(", ");
  if (type === "date") { const [a, m, d] = String(v).slice(0, 10).split("-"); return d ? `${d}/${m}/${a}` : String(v); }
  if (type === "money") return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(v) || 0);
  if (type === "time") return String(v).slice(0, 5);
  return String(v);
}
