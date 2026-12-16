import { useState } from "react";
import { Link } from "react-router-dom";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Calendar, CheckSquare, Clock, Copy, Flag, Mail, MessageCircle, Phone, PlayCircle, Utensils, Video, ChevronDown, ChevronUp, Pencil } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { callViaApi4com, useMyCrmUserSettings } from "@/hooks/useCrmIntegracoes";
import { activityTypeLabel, formatDateBR, hojeSP, htmlToText, whatsappLink, whatsappMessage, type CrmActivity } from "@/lib/crm";

const ICONS = { call: Phone, meeting: Video, task: CheckSquare, deadline: Flag, email: Mail, lunch: Utensils, whatsapp: MessageCircle } as const;

export function ActivityIcon({ type, className }: { type: string; className?: string }) {
  const I = ICONS[type as keyof typeof ICONS] ?? Calendar;
  return <I className={cn("h-4 w-4", className)} />;
}

/** Uma atividade com os atalhos do dia a dia do SDR: concluir, mandar o WhatsApp pronto, ligar e ouvir a gravação. */
export function ActivityItem({ activity, personName, personPhone, dealTitle, dealId, onToggle, onEdit, compact }: {
  activity: CrmActivity; personName?: string | null; personPhone?: string | null; dealTitle?: string | null; dealId?: number | null;
  onToggle: (done: boolean) => void; onEdit?: () => void; compact?: boolean;
}) {
  const [open, setOpen] = useState(!compact && !activity.done);
  const today = hojeSP();
  const atrasada = !activity.done && !!activity.due_date && activity.due_date < today;
  const texto = htmlToText(activity.note);
  const msg = whatsappMessage(activity.note, personName);
  const wa = whatsappLink(personPhone, msg || undefined);
  const tel = personPhone ? `tel:${personPhone.replace(/[^\d+]/g, "")}` : null;
  const { data: mine } = useMyCrmUserSettings();
  const ramal = !!mine?.api4com_extension;

  return (
    <div className={cn("rounded-lg border bg-card p-3", activity.done && "opacity-70")}>
      <div className="flex items-start gap-3">
        <Checkbox className="mt-0.5" checked={activity.done} onCheckedChange={(c) => onToggle(!!c)} />
        <ActivityIcon type={activity.type} className="mt-0.5 text-muted-foreground" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("font-medium", activity.done && "line-through")}>{activity.subject}</span>
            {activity.source === "automacao" && <Badge variant="outline" className="text-[10px]">Cadência</Badge>}
            {activity.outcome && <Badge variant="secondary" className="text-[10px]">{activity.outcome}</Badge>}
            {activity.google_event_id && <Badge variant="outline" className="text-[10px]">No Google Agenda</Badge>}
            {activity.sync_error && <Badge variant="destructive" className="text-[10px]" title={activity.sync_error}>Erro na agenda</Badge>}
          </div>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className={cn("inline-flex items-center gap-1", atrasada && "font-semibold text-destructive")}>
              <Clock className="h-3 w-3" />
              {activity.due_date ? (activity.due_date === today ? "Hoje" : formatDateBR(activity.due_date)) : "Sem data"}
              {activity.due_time ? ` às ${activity.due_time.slice(0, 5)}` : ""}
            </span>
            <span>{activityTypeLabel(activity.type)}</span>
            {dealTitle && dealId && <Link to={`/vendas/negocio/${dealId}`} className="font-medium text-primary hover:underline">{dealTitle}</Link>}
            {personName && !dealTitle && <span>{personName}</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {wa && !activity.done && (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-emerald-600" asChild>
                <a href={wa} target="_blank" rel="noreferrer"><MessageCircle className="h-4 w-4" /></a>
              </Button>
            </TooltipTrigger><TooltipContent>Abrir WhatsApp com a mensagem</TooltipContent></Tooltip>
          )}
          {msg && !activity.done && (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { navigator.clipboard.writeText(msg); toast.success("Mensagem copiada"); }}><Copy className="h-4 w-4" /></Button>
            </TooltipTrigger><TooltipContent>Copiar mensagem</TooltipContent></Tooltip>
          )}
          {tel && !activity.done && (ramal ? (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8 text-sky-600" onClick={() => callViaApi4com(personPhone!, dealId ?? activity.deal_id)}><Phone className="h-4 w-4" /></Button>
            </TooltipTrigger><TooltipContent>Ligar pela API4com</TooltipContent></Tooltip>
          ) : (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" asChild><a href={tel}><Phone className="h-4 w-4" /></a></Button>
            </TooltipTrigger><TooltipContent>Ligar</TooltipContent></Tooltip>
          ))}
          {activity.meet_url && (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" asChild><a href={activity.meet_url} target="_blank" rel="noreferrer"><Video className="h-4 w-4" /></a></Button>
            </TooltipTrigger><TooltipContent>Entrar na reunião</TooltipContent></Tooltip>
          )}
          {activity.recording_url && (
            <Tooltip><TooltipTrigger asChild>
              <Button size="icon" variant="ghost" className="h-8 w-8" asChild><a href={activity.recording_url} target="_blank" rel="noreferrer"><PlayCircle className="h-4 w-4" /></a></Button>
            </TooltipTrigger><TooltipContent>Ouvir gravação</TooltipContent></Tooltip>
          )}
          {onEdit && <Button size="icon" variant="ghost" className="h-8 w-8" onClick={onEdit}><Pencil className="h-4 w-4" /></Button>}
          {texto && (
            <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setOpen((o) => !o)}>
              {open ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </Button>
          )}
        </div>
      </div>
      {open && texto && <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-sm">{texto.length > 1500 ? texto.slice(0, 1500) + "..." : texto}</p>}
    </div>
  );
}
