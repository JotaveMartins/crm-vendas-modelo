import { useEffect, useMemo, useState } from "react";
import DatePickerField from "@/components/DatePickerField";
import { useQuery } from "@tanstack/react-query";
import { Briefcase, CheckSquare, Clock, Flag, Mail, MessageCircle, Phone, Trash2, Users, Utensils, Video, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useAuth } from "@/contexts/AuthContext";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { crm, useCrmMeta, useDeleteActivity, useSaveActivity } from "@/hooks/useCrm";
import { cn } from "@/lib/utils";
import { ACTIVITY_TYPES, OUTCOMES, hojeSP, htmlToText, type CrmActivity, type CrmActivityType } from "@/lib/crm";

const ICONES: Record<CrmActivityType, typeof Phone> = {
  call: Phone, whatsapp: MessageCircle, meeting: Users, task: CheckSquare, deadline: Flag, email: Mail, lunch: Utensils,
};

const somarDias = (data: string, n: number) => {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const proximaSegunda = (hoje: string) => {
  const d = new Date(`${hoje}T12:00:00Z`);
  const falta = ((8 - d.getUTCDay()) % 7) || 7;
  return somarDias(hoje, falta);
};
const paraMin = (h: string) => { const [a, b] = h.split(":").map(Number); return a * 60 + (b || 0); };
const deMin = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

type ItemAgenda = Pick<CrmActivity, "id" | "subject" | "type" | "due_time" | "duration_min" | "done">;

/** Reuniões do responsável no dia escolhido, para não marcar por cima. Tarefas e ligações ficam de fora. */
function useAgendaDia(owner: string, data: string) {
  return useQuery({
    queryKey: ["crm", "activities", "agenda-dia", owner, data],
    enabled: !!owner && !!data,
    queryFn: async () => {
      const { data: rows, error } = await crm.from("crm_activities").select("id, subject, type, due_time, duration_min, done")
        .eq("owner_id", owner).eq("due_date", data).eq("type", "meeting").is("deleted_at", null).order("due_time", { nullsFirst: true });
      if (error) throw error;
      return (rows ?? []) as ItemAgenda[];
    },
  });
}

function AgendaDia({ itens, novo, editandoId }: { itens: ItemAgenda[]; novo: { inicio: number; fim: number; assunto: string } | null; editandoId?: number }) {
  const HORA = 36;
  const inicioDia = 7 * 60;
  const horas = Array.from({ length: 15 }, (_, i) => 7 + i);
  const semHora = itens.filter((i) => !i.due_time && i.id !== editandoId).slice(0, 3);
  const comHora = itens.filter((i) => i.due_time && i.id !== editandoId);
  const top = (m: number) => ((m - inicioDia) / 60) * HORA;
  return (
    <div className="flex h-full flex-col">
      {semHora.length > 0 && (
        <div className="mb-2 space-y-1">
          {semHora.map((i) => <div key={i.id} className={cn("truncate rounded bg-muted px-2 py-0.5 text-[11px] text-slate-300", i.done && "line-through opacity-60")}>{i.subject}</div>)}
        </div>
      )}
      <div className="relative flex-1 overflow-y-auto" style={{ maxHeight: 360 }}>
        <div className="relative" style={{ height: horas.length * HORA }}>
          {horas.map((h, i) => (
            <div key={h} className="absolute inset-x-0 border-t border-border/60 text-[10px] text-slate-500" style={{ top: i * HORA }}>
              <span className="-mt-2 inline-block bg-card pr-1">{String(h).padStart(2, "0")}:00</span>
            </div>
          ))}
          {comHora.map((i) => {
            const ini = paraMin(i.due_time!.slice(0, 5));
            const alt = Math.max(18, ((i.duration_min || 30) / 60) * HORA);
            return (
              <div key={i.id} className={cn("absolute left-10 right-1 overflow-hidden rounded bg-sky-700/70 px-1.5 text-[11px] leading-[18px] text-white", i.done && "opacity-50")}
                style={{ top: top(ini), height: alt }} title={i.subject}>
                {i.due_time!.slice(0, 5)} {i.subject}
              </div>
            );
          })}
          {novo && (
            <div className="absolute left-10 right-1 overflow-hidden rounded border-2 border-dashed border-primary bg-primary/20 px-1.5 text-[11px] leading-[18px] text-white"
              style={{ top: top(novo.inicio), height: Math.max(18, ((novo.fim - novo.inicio) / 60) * HORA) }}>
              {deMin(novo.inicio)} {novo.assunto || "Nova atividade"}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Formulário de atividade no estilo do Pipedrive: tipo em ícones, data rápida, horário de início e fim e a agenda do dia ao lado. */
export function ActivityForm({ dealId, personId, activity, onDone, onCancel, compacto, inicial }: {
  dealId: number | null; personId?: number | null; activity?: CrmActivity | null; onDone?: () => void; onCancel?: () => void; compacto?: boolean;
  /** Data e hora já escolhidas (clique num horário do calendário). */
  inicial?: { date?: string; time?: string } | null;
}) {
  const save = useSaveActivity();
  const apagar = useDeleteActivity();
  const [confirmarApagar, setConfirmarApagar] = useState(false);
  const { user } = useAuth();
  const { data: meta } = useCrmMeta();
  const hoje = hojeSP();
  const [type, setType] = useState<CrmActivityType>("call");
  const [subject, setSubject] = useState("");
  const [date, setDate] = useState(hoje);
  const [inicio, setInicio] = useState("");
  const [fim, setFim] = useState("");
  const [note, setNote] = useState("");
  const [meet, setMeet] = useState("");
  const [owner, setOwner] = useState("");
  const [done, setDone] = useState(false);
  const [outcome, setOutcome] = useState("");
  const [vinculo, setVinculo] = useState<DealEscolhido | null>(null);
  const escolherNegocio = !activity && !dealId;

  const limpar = () => {
    setType(activity?.type ?? "call");
    setSubject(activity?.subject ?? "");
    setDate(activity?.due_date ?? inicial?.date ?? hoje);
    const ini = activity?.due_time?.slice(0, 5) ?? (activity ? "" : inicial?.time ?? "");
    setInicio(ini);
    setFim(ini ? deMin(paraMin(ini) + (activity ? activity.duration_min ?? 0 : 30)) : "");
    if (activity && !activity.duration_min) setFim("");
    setVinculo(null);
    setNote(htmlToText(activity?.note));
    setMeet(activity?.meet_url ?? "");
    setOwner(activity?.owner_id ?? user?.id ?? "");
    setDone(activity?.done ?? false);
    setOutcome(activity?.outcome ?? "");
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(limpar, [activity, user?.id, inicial?.date, inicial?.time]);

  const { data: agenda = [] } = useAgendaDia(owner, date);
  const duracao = inicio && fim && paraMin(fim) > paraMin(inicio) ? paraMin(fim) - paraMin(inicio) : null;
  const conflito = useMemo(() => {
    if (!inicio) return null;
    const a = paraMin(inicio), b = a + (duracao ?? 30);
    return agenda.find((i) => i.id !== activity?.id && !i.done && i.due_time && paraMin(i.due_time.slice(0, 5)) < b && paraMin(i.due_time.slice(0, 5)) + (i.duration_min || 30) > a) ?? null;
  }, [agenda, inicio, duracao, activity?.id]);

  const mudarInicio = (v: string) => {
    const antes = inicio && fim ? paraMin(fim) - paraMin(inicio) : 30;
    setInicio(v);
    if (v) setFim(deMin(paraMin(v) + (antes > 0 ? antes : 30)));
  };

  const salvar = () => {
    const assunto = subject.trim() || ACTIVITY_TYPES.find((t) => t.value === type)?.label || "Atividade";
    if (fim && inicio && !duracao) { toast.error("O fim precisa ser depois do início."); return; }
    save.mutate({
      id: activity?.id, deal_id: activity?.deal_id ?? dealId ?? vinculo?.id ?? null,
      person_id: activity?.person_id ?? personId ?? vinculo?.person_id ?? null, type, subject: assunto,
      due_date: date || null, due_time: inicio || null, duration_min: duracao, note: note.trim() || null,
      meet_url: meet || null, owner_id: owner || undefined, done, outcome: done ? outcome || null : null,
    }, {
      onSuccess: () => {
        toast.success(activity ? "Atividade salva." : done ? "Atividade registrada." : "Atividade agendada.");
        if (!activity) { setSubject(""); setNote(""); setInicio(""); setFim(""); setDone(false); setOutcome(""); }
        onDone?.();
      },
    });
  };

  const atalhos: [string, string][] = [["Hoje", hoje], ["Amanhã", somarDias(hoje, 1)], ["Em 3 dias", somarDias(hoje, 3)], ["Próx. semana", proximaSegunda(hoje)]];
  const rotuloTipo = ACTIVITY_TYPES.find((t) => t.value === type)?.label ?? "Atividade";

  return (
    <div className={cn("grid gap-4", !compacto && "lg:grid-cols-[1fr_260px]")}>
      <div className="space-y-3">
        <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder={rotuloTipo} className="h-10 text-[15px] font-medium" />
        <div className="flex flex-wrap gap-1">
          {ACTIVITY_TYPES.map((t) => {
            const Icone = ICONES[t.value];
            return (
              <Tooltip key={t.value}>
                <TooltipTrigger asChild>
                  <Button type="button" size="icon" variant={type === t.value ? "default" : "outline"} className="h-9 w-9" onClick={() => setType(t.value)} aria-label={t.label}>
                    <Icone className="h-4 w-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent>{t.label}</TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DatePickerField value={date} onChange={setDate} allowClear={false} className="h-9 w-48" />
          <Clock className="ml-1 h-4 w-4 text-slate-400" />
          <Input type="time" value={inicio} onChange={(e) => mudarInicio(e.target.value)} className="h-9 w-28" aria-label="Início" />
          <span className="text-slate-500">até</span>
          <Input type="time" value={fim} onChange={(e) => setFim(e.target.value)} className="h-9 w-28" aria-label="Fim" disabled={!inicio} />
          {duracao && <span className="text-xs text-slate-400">{duracao} min</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {atalhos.map(([rot, d]) => (
            <button key={rot} type="button" onClick={() => setDate(d)}
              className={cn("rounded-full px-2.5 py-0.5 text-[12px]", date === d ? "bg-primary text-primary-foreground" : "bg-muted/60 text-slate-300 hover:bg-muted")}>{rot}</button>
          ))}
        </div>
        {conflito && <p className="text-xs text-amber-500">Choca com a reunião "{conflito.subject}" às {conflito.due_time?.slice(0, 5)}.</p>}
        {type === "meeting" && (
          <div className="flex items-center gap-2">
            <Video className="h-4 w-4 text-slate-400" />
            <Input value={meet} onChange={(e) => setMeet(e.target.value)} placeholder="Link da reunião (vazio: o Google Agenda cria o Meet, se estiver ligado)" className="h-9" />
          </div>
        )}
        {escolherNegocio && <EscolherNegocio valor={vinculo} onChange={setVinculo} />}
        <Textarea rows={4} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anotações da atividade"
          className="border-amber-500/30 bg-amber-500/5" />
        <div className="flex flex-wrap items-center gap-2">
          <Select value={owner || "__"} onValueChange={(v) => setOwner(v === "__" ? "" : v)}>
            <SelectTrigger className="h-9 w-52"><SelectValue placeholder="Responsável" /></SelectTrigger>
            <SelectContent>
              {!owner && <SelectItem value="__">Responsável</SelectItem>}
              {(meta?.team ?? []).map((u) => <SelectItem key={u.id} value={u.id}>{u.full_name ?? u.id}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-wrap items-center gap-3 border-t pt-3">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} className="h-4 w-4" /> Marcar como concluída</label>
          {done && (
            <Select value={outcome || "__"} onValueChange={(v) => setOutcome(v === "__" ? "" : v)}>
              <SelectTrigger className="h-8 w-56"><SelectValue placeholder="Resultado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="__">Sem resultado</SelectItem>
                {OUTCOMES.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
              </SelectContent>
            </Select>
          )}
          <div className="ml-auto flex gap-2">
            {activity && (
              <Button variant="ghost" className="text-destructive hover:text-destructive" onClick={() => setConfirmarApagar(true)} disabled={apagar.isPending}>
                <Trash2 className="mr-1 h-4 w-4" />Apagar
              </Button>
            )}
            {onCancel && <Button variant="outline" onClick={() => { limpar(); onCancel(); }}>Cancelar</Button>}
            <Button onClick={salvar} disabled={save.isPending}>{save.isPending ? "Salvando..." : "Salvar"}</Button>
          </div>
        </div>
      </div>
      {activity && (
        <AlertDialog open={confirmarApagar} onOpenChange={setConfirmarApagar}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Apagar {activity.type === "meeting" ? "reunião" : "atividade"}?</AlertDialogTitle>
              <AlertDialogDescription>
                "{activity.subject}" sai do negócio e da agenda.
                {activity.google_event_id && !String(activity.google_event_id).startsWith("ext:") ? " O evento também é removido do Google Agenda e os convidados recebem o cancelamento." : ""}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Voltar</AlertDialogCancel>
              <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                onClick={() => apagar.mutate(activity, { onSuccess: () => { toast.success(activity.type === "meeting" ? "Reunião apagada." : "Atividade apagada."); onDone?.(); } })}>
                Apagar
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
      {!compacto && (
        <div className="rounded-lg border bg-card/60 p-2">
          <p className="mb-2 text-[12px] font-medium text-slate-300">
            Reuniões de {meta?.users.find((u) => u.id === owner)?.full_name?.split(" ")[0] ?? "responsável"} em {date.split("-").reverse().join("/")}
          </p>
          <AgendaDia itens={agenda} editandoId={activity?.id}
            novo={inicio ? { inicio: paraMin(inicio), fim: paraMin(inicio) + (duracao ?? 30), assunto: subject } : null} />
        </div>
      )}
    </div>
  );
}

type DealEscolhido = { id: number; title: string; person_id: number | null; person_name: string | null };

/** Liga a atividade a um negócio aberto, buscando pelo nome do negócio ou da pessoa. Opcional. */
function EscolherNegocio({ valor, onChange }: { valor: DealEscolhido | null; onChange: (d: DealEscolhido | null) => void }) {
  const [q, setQ] = useState("");
  const termo = q.trim();
  const { data: achados = [], isFetching } = useQuery({
    queryKey: ["crm", "escolher-negocio", termo],
    enabled: termo.length >= 2 && !valor,
    queryFn: async () => {
      const { data, error } = await crm.from("crm_deals").select("id, title, person_id, person:crm_people(name)")
        .is("deleted_at", null).eq("status", "open").ilike("title", `%${termo}%`).order("updated_at", { ascending: false }).limit(8);
      if (error) throw error;
      return ((data ?? []) as { id: number; title: string; person_id: number | null; person: { name: string } | null }[])
        .map((d) => ({ id: d.id, title: d.title, person_id: d.person_id, person_name: d.person?.name ?? null }));
    },
  });
  if (valor) {
    return (
      <div className="flex items-center gap-2 rounded-md border bg-muted/30 px-3 py-1.5 text-sm">
        <Briefcase className="h-4 w-4 text-slate-400" />
        <span className="truncate font-medium">{valor.title}</span>
        {valor.person_name && valor.person_name !== valor.title && <span className="truncate text-slate-400">{valor.person_name}</span>}
        <button type="button" className="ml-auto text-slate-400 hover:text-slate-100" onClick={() => onChange(null)} aria-label="Tirar o negócio"><X className="h-4 w-4" /></button>
      </div>
    );
  }
  return (
    <div className="relative">
      <div className="flex items-center gap-2">
        <Briefcase className="h-4 w-4 text-slate-400" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Negócio (opcional): digite para buscar" className="h-9" />
      </div>
      {termo.length >= 2 && (
        <div className="absolute left-6 right-0 z-50 mt-1 max-h-60 overflow-y-auto rounded-md border bg-popover p-1 shadow-lg">
          {achados.map((d) => (
            <button key={d.id} type="button" onClick={() => { onChange(d); setQ(""); }}
              className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-sm hover:bg-muted">
              <span className="truncate font-medium">{d.title}</span>
              {d.person_name && d.person_name !== d.title && <span className="truncate text-xs text-slate-400">{d.person_name}</span>}
            </button>
          ))}
          {!achados.length && <p className="px-2 py-1.5 text-sm text-muted-foreground">{isFetching ? "Buscando..." : "Nenhum negócio aberto com esse nome."}</p>}
        </div>
      )}
    </div>
  );
}
