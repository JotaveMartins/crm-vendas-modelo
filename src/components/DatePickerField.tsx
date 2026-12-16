import { useState } from "react";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { CalendarIcon, X } from "lucide-react";
import { Portal as PopoverPortal } from "@radix-ui/react-popover";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

/** "AAAA-MM-DD" como data local (sem pular um dia pelo fuso). */
const parseLocalDate = (v: string) => {
  const [y, m, d] = v.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};

type Props = {
  value: string; // AAAA-MM-DD
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  disabled?: boolean;
  allowClear?: boolean;
  id?: string;
  /** Já abre o calendário (edição em linha) e avisa quando fecha. */
  defaultOpen?: boolean;
  onClose?: () => void;
};

/** Seletor de data no padrão do CRM: calendário em português, com "Hoje" e "Limpar". */
export default function DatePickerField({ value, onChange, placeholder = "Selecione a data", className, disabled, allowClear = true, id, defaultOpen, onClose }: Props) {
  const [open, setOpenState] = useState(!!defaultOpen);
  const setOpen = (o: boolean) => { setOpenState(o); if (!o) onClose?.(); };
  const selected = value ? parseLocalDate(value) : undefined;
  const toIso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
  const pick = (date: Date | undefined) => {
    onChange(date ? toIso(date) : "");
    setOpen(false);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          disabled={disabled}
          className={cn("w-full justify-start bg-muted text-left font-normal", !value && "text-muted-foreground", className)}
        >
          <CalendarIcon className="mr-2 h-4 w-4" />
          {selected ? format(selected, "EEE, dd/MM/yyyy", { locale: ptBR }) : <span>{placeholder}</span>}
        </Button>
      </PopoverTrigger>
      {/* Portal: o calendário não é cortado pela rolagem do modal */}
      <PopoverPortal>
        <PopoverContent
          className="max-h-[var(--radix-popover-content-available-height)] w-auto overflow-y-auto overscroll-contain p-0"
          align="start"
          side="bottom"
          sticky="always"
          collisionPadding={12}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
        >
          <Calendar mode="single" locale={ptBR} selected={selected} defaultMonth={selected} onSelect={pick} initialFocus className="pointer-events-auto p-3" />
          <div className="flex justify-between border-t p-2">
            <Button type="button" variant="ghost" size="sm" className="h-7 text-xs" onClick={() => pick(new Date())}>Hoje</Button>
            {allowClear && (
              <Button type="button" variant="ghost" size="sm" className="h-7 text-xs text-muted-foreground hover:text-foreground" onClick={() => pick(undefined)}>
                <X className="mr-1 h-3 w-3" />Limpar data
              </Button>
            )}
          </div>
        </PopoverContent>
      </PopoverPortal>
    </Popover>
  );
}
