import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ArrowLeft, CalendarCheck, ChevronLeft, ChevronRight, Clock, Loader2, Video } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { type CrmSchedulerQuestion } from "@/lib/crm";

type Info = { title: string; description: string | null; duration_min: number; questions: (CrmSchedulerQuestion & { options?: string[] })[] };
type Day = { date: string; slots: string[] };

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("crm-agendador", { body });
  if (error) {
    let msg = "Não foi possível carregar a agenda.";
    try {
      const ctx = (error as { context?: Response }).context;
      const j = ctx ? await ctx.json() : null;
      if (j?.error) msg = j.error;
    } catch { /* sem corpo */ }
    throw new Error(msg);
  }
  return data as T;
}

// Mesmo visual do agendador das VSLs do site: calendário do mês ao lado dos horários do dia.
const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const DIAS_LONGOS = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
/** Dias do mês (AAAA-MM) para a grade do calendário, com vazios antes do dia 1. */
function monthGrid(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first).fill(null);
  for (let d = 1; d <= total; d++) cells.push(`${month}-${String(d).padStart(2, "0")}`);
  return cells;
}
const shiftMonth = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
};
const longDay = (date: string) => `${DIAS_LONGOS[new Date(`${date}T12:00:00Z`).getUTCDay()]}, ${date.slice(8, 10)}/${date.slice(5, 7)}`;
/** Horário de Brasília (UTC-3) de um instante ISO. */
const hourSP = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(11, 16);
const dateSP = (iso: string) => new Date(Date.parse(iso) - 3 * 3_600_000).toISOString().slice(0, 10);

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").slice(0, 11);
  if (d.length <= 2) return d;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

/** UTMs do link, para o negócio chegar no CRM com a origem. */
function tracking() {
  const q = new URLSearchParams(window.location.search);
  const t: Record<string, string> = {};
  for (const k of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"]) {
    const v = q.get(k);
    if (v) t[k] = v;
  }
  return t;
}

/** Página pública do Agendador: o lead escolhe o dia e o horário e confirma com nome e WhatsApp. */
export default function Agendar() {
  const { slug = "" } = useParams();
  const [info, setInfo] = useState<Info | null>(null);
  const [days, setDays] = useState<Day[] | null>(null);
  const [mes, setMes] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [dia, setDia] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", website: "" });
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [enviando, setEnviando] = useState(false);
  const [feito, setFeito] = useState<{ start: string; meet_url: string | null } | null>(null);
  const timesRef = useRef<HTMLDivElement>(null);

  const carregar = async () => {
    try {
      const [i, s] = await Promise.all([call<Info>({ action: "info", slug }), call<{ days: Day[] }>({ action: "slots", slug })]);
      setInfo(i);
      const livres = s.days.filter((d) => d.slots.length > 0);
      setDays(livres);
      setMes((m) => m ?? livres[0]?.date.slice(0, 7) ?? null);
    } catch (e) {
      setErro((e as Error).message);
    }
  };
  useEffect(() => { void carregar(); }, [slug]); // eslint-disable-line react-hooks/exhaustive-deps
  // No celular os horários ficam abaixo do calendário: rola até eles ao escolher o dia.
  useEffect(() => {
    if (dia && window.matchMedia("(max-width: 719px)").matches) timesRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [dia]);

  const confirmar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!slot) return;
    setEnviando(true);
    setErro(null);
    try {
      const r = await call<{ ok: boolean; start: string; meet_url: string | null }>({ action: "book", slug, start: slot, ...form, answers, tracking: tracking() });
      setFeito({ start: r.start ?? slot, meet_url: r.meet_url ?? null });
    } catch (e) {
      setErro((e as Error).message);
      setSlot(null);
      void carregar();
    } finally {
      setEnviando(false);
    }
  };

  const atual = days?.find((d) => d.date === dia);
  return (
    <div className="flex min-h-screen items-start justify-center bg-muted/30 p-4 sm:p-10">
      <div className="w-full max-w-3xl rounded-2xl border bg-card p-5 shadow-sm sm:p-8">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{info?.title ?? "Agendar reunião"}</h1>
        {info?.description && <p className="mt-1 text-muted-foreground">{info.description}</p>}
        <p className="mt-2 flex items-center gap-1.5 text-sm text-muted-foreground"><Clock className="h-4 w-4" />{info?.duration_min ?? 30} minutos, online pelo Google Meet. Horários de Brasília.</p>

        <div className="mt-6">
          {feito ? (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-8 text-center" role="status">
              <CalendarCheck className="h-10 w-10 text-emerald-500" />
              <h2 className="text-xl font-semibold">Reunião confirmada!</h2>
              <p>{longDay(dateSP(feito.start))} às {hourSP(feito.start)}.</p>
              <p className="text-sm text-muted-foreground">O convite vai para o seu e-mail e a gente confirma pelo WhatsApp.</p>
              {feito.meet_url && <Button asChild className="mt-2"><a href={feito.meet_url} target="_blank" rel="noreferrer"><Video className="mr-1 h-4 w-4" />Link da reunião</a></Button>}
            </div>
          ) : !days && !erro ? (
            <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground" aria-live="polite"><Loader2 className="h-6 w-6 animate-spin" />Carregando horários...</div>
          ) : (
            <>
              {erro && <p className="mb-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive" role="alert">{erro}</p>}
              {days && days.length === 0 && <p className="text-muted-foreground">Não há horários livres nos próximos dias. Fale com a gente pelo WhatsApp.</p>}
              {days && days.length > 0 && !slot && mes && (
                <div className={cn("grid gap-6", atual ? "md:grid-cols-[minmax(0,1fr)_220px]" : "")}>
                  <div className="mx-auto w-full max-w-md">
                    <div className="mb-3 flex items-center justify-between">
                      <Button type="button" size="icon" variant="ghost" aria-label="Mês anterior" disabled={mes <= days[0].date.slice(0, 7)} onClick={() => setMes(shiftMonth(mes, -1))}><ChevronLeft className="h-5 w-5" /></Button>
                      <strong className="text-base capitalize">{MESES[Number(mes.slice(5, 7)) - 1]} {mes.slice(0, 4)}</strong>
                      <Button type="button" size="icon" variant="ghost" aria-label="Próximo mês" disabled={mes >= days[days.length - 1].date.slice(0, 7)} onClick={() => setMes(shiftMonth(mes, 1))}><ChevronRight className="h-5 w-5" /></Button>
                    </div>
                    <div className="grid grid-cols-7 gap-1.5 text-center" role="grid" aria-label="Escolha o dia">
                      {DIAS.map((d, i) => <span key={i} className="pb-1 text-xs font-medium text-muted-foreground" aria-hidden="true">{d}</span>)}
                      {monthGrid(mes).map((date, i) => {
                        if (!date) return <span key={`v${i}`} />;
                        const livre = days.some((d) => d.date === date);
                        return (
                          <button key={date} type="button" disabled={!livre} aria-pressed={date === dia} aria-label={longDay(date)} onClick={() => setDia(date)}
                            className={cn("aspect-square rounded-full text-sm transition",
                              date === dia ? "bg-primary font-semibold text-primary-foreground"
                                : livre ? "bg-primary/10 font-semibold text-primary hover:bg-primary/20"
                                : "cursor-default text-muted-foreground/50")}>
                            {Number(date.slice(8, 10))}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  {atual ? (
                    <div ref={timesRef}>
                      <p className="mb-3 font-medium first-letter:uppercase">{longDay(atual.date)}</p>
                      <div className="grid max-h-80 grid-cols-3 gap-2 overflow-y-auto pr-1 md:grid-cols-1">
                        {atual.slots.map((s) => (
                          <Button key={s} type="button" variant="outline" className="border-primary/40 font-semibold text-primary hover:bg-primary hover:text-primary-foreground" onClick={() => setSlot(s)}>
                            {hourSP(s)}
                          </Button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="text-center text-sm text-muted-foreground">Escolha um dia em destaque para ver os horários.</p>
                  )}
                </div>
              )}
              {slot && (
                <form onSubmit={confirmar} className="mx-auto max-w-md space-y-3">
                  <button type="button" className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground" onClick={() => setSlot(null)}><ArrowLeft className="h-4 w-4" />Trocar horário</button>
                  <p className="text-lg font-semibold first-letter:uppercase">{longDay(dateSP(slot))} às {hourSP(slot)}</p>
                  <div className="space-y-1"><Label htmlFor="nome">Nome</Label><Input id="nome" required autoComplete="name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
                  <div className="space-y-1"><Label htmlFor="wa">WhatsApp com DDD</Label><Input id="wa" required inputMode="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: maskPhone(e.target.value) })} placeholder="(11) 98888-7777" /></div>
                  <div className="space-y-1"><Label htmlFor="email">E-mail (para receber o convite)</Label><Input id="email" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></div>
                  {(info?.questions ?? []).map((q) => (
                    <div key={q.key} className="space-y-1">
                      <Label>{q.label}</Label>
                      {q.options?.length ? (
                        <select required={!!q.required} className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })}>
                          <option value="" disabled>Selecione</option>
                          {q.options.map((o) => <option key={o} value={o}>{o}</option>)}
                        </select>
                      ) : (
                        <Input required={!!q.required} maxLength={120} placeholder={q.key === "instagram" ? "@suaempresa" : undefined} value={answers[q.key] ?? ""} onChange={(e) => setAnswers({ ...answers, [q.key]: e.target.value })} />
                      )}
                    </div>
                  ))}
                  <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} />
                  <Button type="submit" className="w-full" size="lg" disabled={enviando}>{enviando ? "Confirmando..." : "Confirmar reunião"}</Button>
                </form>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
