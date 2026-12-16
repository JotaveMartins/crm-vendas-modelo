import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Textarea } from "@/components/ui/textarea";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { invokeFn } from "@/hooks/useCrmIntegracoes";
import { Button } from "@/components/ui/button";
import { Check, CheckCheck, ExternalLink, FileText, AlertCircle, Send, LayoutTemplate } from "lucide-react";
import { crm, useCrmMeta } from "@/hooks/useCrm";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { phoneKey, whatsappLink, type CrmWhatsappMessage } from "@/lib/crm";

const ORIGEM: Record<string, string> = { celular: "Celular", automacao: "Automação", crm: "CRM" };

function useConversa(chaves: string[]) {
  return useQuery({
    queryKey: ["crm", "whatsapp", chaves],
    enabled: chaves.length > 0,
    refetchInterval: 15_000,
    queryFn: async () => {
      const { data, error } = await crm.from("crm_whatsapp_messages").select("*").in("contact_key", chaves)
        .order("sent_at", { ascending: false }).limit(500);
      if (error) throw error;
      const msgs = ((data ?? []) as CrmWhatsappMessage[]).reverse();
      const paths = msgs.map((m) => m.media_path).filter((p): p is string => !!p);
      const urls: Record<string, string> = {};
      if (paths.length) {
        const { data: signed } = await supabase.storage.from("crm-whatsapp").createSignedUrls(paths, 60 * 60);
        for (const s of signed ?? []) if (s.path && s.signedUrl) urls[s.path] = s.signedUrl;
      }
      return { msgs, urls };
    },
  });
}

function Midia({ m, url }: { m: CrmWhatsappMessage; url?: string }) {
  if (!m.media_path) return m.type !== "text" && !m.body ? <p className="italic opacity-70">[{m.type}]</p> : null;
  if (!url) return <p className="italic opacity-70">Carregando mídia...</p>;
  if (m.type === "image" || m.type === "sticker") return <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="" className="mb-1 max-h-64 rounded-md" /></a>;
  if (m.type === "audio") return <audio controls src={url} className="mb-1 h-10 max-w-full" />;
  if (m.type === "video") return <video controls src={url} className="mb-1 max-h-64 rounded-md" />;
  return <a href={url} target="_blank" rel="noreferrer" className="mb-1 flex items-center gap-2 underline"><FileText className="h-4 w-4" />{m.media_name ?? "Documento"}</a>;
}

function Status({ m }: { m: CrmWhatsappMessage }) {
  if (m.direction !== "out") return null;
  if (m.status === "failed") return <span title={m.error ?? "Falhou"}><AlertCircle className="h-3.5 w-3.5 text-red-300" /></span>;
  if (m.status === "read") return <CheckCheck className="h-3.5 w-3.5 text-sky-300" />;
  if (m.status === "delivered") return <CheckCheck className="h-3.5 w-3.5 opacity-70" />;
  return <Check className="h-3.5 w-3.5 opacity-70" />;
}

/** Espelho da conversa do WhatsApp oficial (número oficial) com a pessoa. Só leitura. */
type Modelo = { id: string; nome: string; categoria: string; texto: string };

function useModelos(abrir: boolean) {
  return useQuery({
    queryKey: ["crm", "whatsapp-modelos"],
    enabled: abrir,
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const r = await invokeFn<{ ok: boolean; erro?: string; modelos?: Modelo[] }>("crm-worker", { acao: "whatsapp_modelos" });
      if (!r.ok) throw new Error(r.erro ?? "Não consegui carregar os modelos.");
      return r.modelos ?? [];
    },
  });
}

export function WhatsappConversa({ telefones, nome }: { telefones: (string | null | undefined)[]; nome?: string | null }) {
  const qc = useQueryClient();
  const { data: meta } = useCrmMeta();
  const [texto, setTexto] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [abrirModelos, setAbrirModelos] = useState(false);
  const modelos = useModelos(abrirModelos);
  const chaves = useMemo(() => [...new Set(telefones.map(phoneKey).filter((k): k is string => !!k))], [telefones]);
  const { data, isLoading } = useConversa(chaves);
  const caixa = useRef<HTMLDivElement>(null);
  const total = data?.msgs.length ?? 0;
  // Rola só a caixa da conversa até a última mensagem, sem mexer na página.
  useEffect(() => { if (caixa.current) caixa.current.scrollTop = caixa.current.scrollHeight; }, [total]);
  const wa = whatsappLink(telefones.find(Boolean));
  const ultimaDoLead = [...(data?.msgs ?? [])].reverse().find((m) => m.direction === "in");
  const janelaAberta = !!ultimaDoLead && Date.now() - new Date(ultimaDoLead.sent_at).getTime() < 24 * 3600 * 1000;

  const destino = telefones.find(Boolean) ?? null;
  const primeiroNome = (nome ?? "").trim().split(/\s+/)[0] || "tudo bem";
  const quem = (uid?: string | null) => meta?.users.find((u) => u.id === uid)?.full_name?.split(" ")[0] ?? null;
  const enviar = async (corpo: { texto?: string; template_id?: string }) => {
    if (!destino) return;
    setEnviando(true);
    try {
      const r = await invokeFn<{ ok: boolean; erro?: string }>("crm-worker", { acao: "whatsapp_responder", to: destino, nome, ...corpo });
      if (!r.ok) throw new Error(r.erro ?? "Não enviou.");
      if (corpo.texto) setTexto("");
      setAbrirModelos(false);
      toast.success("Mensagem enviada pelo número oficial.");
      await qc.invalidateQueries({ queryKey: ["crm", "whatsapp"] });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setEnviando(false);
    }
  };

  let dia = "";
  return (
    <div className="flex flex-col">
      <div ref={caixa} className="h-[420px] space-y-1.5 overflow-y-auto rounded-lg bg-[hsl(220_13%_9%)] p-3">
        {!chaves.length && <p className="p-6 text-center text-sm text-muted-foreground">A pessoa não tem telefone cadastrado.</p>}
        {chaves.length > 0 && !isLoading && total === 0 && (
          <p className="p-6 text-center text-sm text-muted-foreground">Nenhuma conversa com o número oficial desde que o espelho foi ligado.</p>
        )}
        {(data?.msgs ?? []).map((m) => {
          const d = new Date(m.sent_at);
          const diaMsg = d.toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
          const sep = diaMsg !== dia;
          dia = diaMsg;
          const sai = m.direction === "out";
          return (
            <div key={m.id}>
              {sep && <div className="my-3 text-center"><span className="rounded-full bg-muted px-3 py-0.5 text-[11px] text-slate-400">{diaMsg}</span></div>}
              <div className={cn("flex", sai ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[78%] rounded-2xl px-3 py-2 text-[14px] leading-snug", sai ? "rounded-br-md bg-[#2563eb] text-white" : "rounded-bl-md bg-[hsl(220_13%_18%)] text-slate-100")}>
                  <Midia m={m} url={m.media_path ? data?.urls[m.media_path] : undefined} />
                  {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                  <div className={cn("mt-1 flex items-center justify-end gap-1 text-[11px]", sai ? "text-blue-100/80" : "text-slate-400")}>
                    {sai && ORIGEM[m.origem] && <span>{ORIGEM[m.origem]}{m.origem === "crm" && quem(m.sent_by) ? ` (${quem(m.sent_by)})` : ""} ·</span>}
                    <span>{d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</span>
                    <Status m={m} />
                  </div>
                  {m.status === "failed" && <p className="mt-1 border-t border-white/20 pt-1 text-[11px] text-red-200">Não entregue{m.error?.includes("ecosystem") ? ": a Meta segurou para não sobrecarregar o lead com mensagens de marketing" : m.error ? `: ${m.error}` : ""}</p>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {destino && (
        <div className="mt-2 space-y-2">
          {janelaAberta ? (
            <div className="flex items-end gap-2">
              <Textarea rows={2} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escreva a resposta pelo número oficial..."
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void enviar({ texto }); } }} className="min-h-[44px] flex-1 resize-none" />
              <Button disabled={!texto.trim() || enviando} onClick={() => void enviar({ texto })}><Send className="mr-1 h-4 w-4" />{enviando ? "Enviando..." : "Enviar"}</Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">{total > 0 ? "Fora da janela de 24 horas desde a última mensagem do lead" : "O lead ainda não respondeu"}: a Meta só aceita modelo aprovado.</p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <Popover open={abrirModelos} onOpenChange={setAbrirModelos}>
              <PopoverTrigger asChild>
                <Button size="sm" variant={janelaAberta ? "outline" : "default"} className={janelaAberta ? "" : "bg-emerald-600 hover:bg-emerald-700"}><LayoutTemplate className="mr-1 h-4 w-4" />Enviar modelo</Button>
              </PopoverTrigger>
              <PopoverContent align="start" className="max-h-96 w-[420px] overflow-y-auto p-2">
                {modelos.isLoading && <p className="p-2 text-sm text-muted-foreground">Carregando modelos aprovados...</p>}
                {modelos.error && <p className="p-2 text-sm text-destructive">{(modelos.error as Error).message}</p>}
                {(modelos.data ?? []).map((m) => (
                  <button key={m.id} disabled={enviando} className="block w-full rounded-md p-2 text-left hover:bg-muted"
                    onClick={() => { if (confirm(`Enviar o modelo ${m.nome} para ${nome ?? "o lead"}?`)) void enviar({ template_id: m.id }); }}>
                    <span className="text-sm font-medium">{m.nome}</span> <span className="text-[11px] text-muted-foreground">{m.categoria.toLowerCase()}</span>
                    <span className="mt-0.5 line-clamp-3 block whitespace-pre-wrap text-xs text-muted-foreground">{m.texto.split("{nome}").join(primeiroNome)}</span>
                  </button>
                ))}
              </PopoverContent>
            </Popover>
            {wa && <Button variant="ghost" size="sm" asChild><a href={wa} target="_blank" rel="noreferrer"><ExternalLink className="mr-1 h-4 w-4" />Abrir no WhatsApp</a></Button>}
          </div>
        </div>
      )}
    </div>
  );
}
