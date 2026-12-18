import { describe, expect, it } from "vitest";
import {
  api4comNumber, buildSlots, googleEventBody, guestList, isSlotFree, meetLinkFromEvent, plainText, safeEqual, spInstant, waPhone, whatsappTemplateBody,
  type SchedulerConfig,
} from "../../supabase/functions/_shared/crm-integracoes";
import { dayLabel, rangesToText, slotTimeSP, textToRanges, viradaPassos, periodoPreVendas, taxa, webhooksEmUso } from "@/lib/crm";

const cfg: SchedulerConfig = {
  duration_min: 30, slot_step_min: 30, buffer_min: 0, min_notice_hours: 2, days_ahead: 2,
  weekly_hours: { 1: [["09:00", "11:00"]], 2: [["09:00", "10:00"], ["14:00", "15:00"]] },
};
// Segunda-feira, 21/12/2026, 08:00 em São Paulo.
const now = spInstant("2026-12-21", "08:00");

describe("Agendador: horários livres", () => {
  it("respeita a antecedência mínima e as faixas do dia", () => {
    const days = buildSlots(cfg, [], now);
    expect(days.map((d) => d.date)).toEqual(["2026-12-21", "2026-12-22"]);
    expect(days[0].slots.map(slotTimeSP)).toEqual(["10:00", "10:30"]);
    expect(days[1].slots.map(slotTimeSP)).toEqual(["09:00", "09:30", "14:00", "14:30"]);
  });

  it("esconde horários ocupados e aplica a folga entre reuniões", () => {
    const busy = [{ start: "2026-12-22T12:00:00Z", end: "2026-12-22T12:30:00Z" }]; // 09:00 às 09:30 em SP
    expect(buildSlots(cfg, busy, now)[1].slots.map(slotTimeSP)).toEqual(["09:30", "14:00", "14:30"]);
    const comFolga = buildSlots({ ...cfg, buffer_min: 15 }, busy, now)[1].slots.map(slotTimeSP);
    expect(comFolga).toEqual(["14:00", "14:30"]);
  });

  it("confere se o horário escolhido continua livre", () => {
    const livre = new Date(spInstant("2026-12-22", "14:00")).toISOString();
    expect(isSlotFree(cfg, [], now, livre)).toBe(true);
    expect(isSlotFree(cfg, [{ start: livre, end: spInstant("2026-12-22", "14:30") }], now, livre)).toBe(false);
    expect(isSlotFree(cfg, [], now, "2026-12-22T14:10:00-03:00")).toBe(false);
  });
});

describe("Google Agenda", () => {
  it("monta o evento com horário de Brasília, convidado e Meet", () => {
    const ev = googleEventBody(
      { id: 7, subject: "Análise Estratégica Gratuita", note: "<p>Faturamento: <b>50 mil</b></p>", due_date: "2026-12-22", due_time: "23:45:00", duration_min: 30, deal_id: 99 },
      { name: "Ana Lima", email: "ana@x.com", phone: "11977776666" },
      { appUrl: "https://os.exemplo.com/", withMeet: true },
    ) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(ev.summary).toBe("Análise Estratégica Gratuita | Ana Lima");
    expect(ev.start).toEqual({ dateTime: "2026-12-22T23:45:00", timeZone: "America/Sao_Paulo" });
    expect(ev.end).toEqual({ dateTime: "2026-12-23T00:15:00", timeZone: "America/Sao_Paulo" });
    expect(ev.attendees).toEqual([{ email: "ana@x.com", displayName: "Ana Lima" }]);
    expect(ev.description).toContain("https://os.exemplo.com/vendas/negocio/99");
    expect(ev.description).toContain("Faturamento: 50 mil");
    expect(ev.conferenceData.createRequest.conferenceSolutionKey.type).toBe("hangoutsMeet");
  });

  it("inclui os convidados fixos sem repetir o lead", () => {
    const ev = googleEventBody({ id: 2, subject: "Análise", due_date: "2026-12-22", due_time: "10:00" }, { name: "Ana", email: "ana@x.com" },
      { withMeet: true, extraGuests: guestList("agenda@avanzo.com, ANA@x.com; invalido") }) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(ev.attendees).toEqual([{ email: "ana@x.com", displayName: "Ana" }, { email: "agenda@avanzo.com" }]);
    const so = googleEventBody({ id: 3, subject: "Interna", due_date: "2026-12-22" }, null, { withMeet: false, extraGuests: ["agenda@avanzo.com"] }) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(so.attendees).toEqual([{ email: "agenda@avanzo.com" }]);
  });

  it("reunião sem horário vira evento de dia inteiro e sem e-mail não tem convidado", () => {
    const ev = googleEventBody({ id: 1, subject: "Retorno", due_date: "2026-12-31" }, { name: "Bia", email: "invalido" }, { withMeet: false }) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(ev.start).toEqual({ date: "2026-12-31" });
    expect(ev.end).toEqual({ date: "2027-01-01" });
    expect(ev.attendees).toBeUndefined();
    expect(ev.conferenceData).toBeUndefined();
  });

  it("acha o link do Meet", () => {
    expect(meetLinkFromEvent({ hangoutLink: "https://meet.google.com/a" })).toBe("https://meet.google.com/a");
    expect(meetLinkFromEvent({ conferenceData: { entryPoints: [{ entryPointType: "phone", uri: "tel:1" }, { entryPointType: "video", uri: "https://meet.google.com/b" }] } })).toBe("https://meet.google.com/b");
    expect(meetLinkFromEvent({})).toBeNull();
  });

  it("converte o HTML das anotações em texto", () => {
    expect(plainText("<p>Oi&nbsp;Ana</p><p>Tudo &amp; mais<br>linha</p>")).toBe("Oi Ana\nTudo & mais\nlinha");
  });
});

describe("WhatsApp oficial", () => {
  it("normaliza o telefone", () => {
    expect(waPhone("(11) 98888-7777")).toBe("5511988887777");
    expect(waPhone("+55 11 8888-7777")).toBe("551188887777");
    expect(waPhone("123")).toBeNull();
    expect(api4comNumber("11 98888-7777")).toBe("+5511988887777");
  });

  it("preenche as variáveis do corpo e a mídia do cabeçalho", () => {
    const tpl = { name: "boas_vindas", language: "pt_BR", components: [{ type: "HEADER", format: "IMAGE" }, { type: "BODY", text: "Oi {{1}}, tudo bem? {{1}}" }] };
    const msg = whatsappTemplateBody("5511988887777", tpl, ["Ana"], "https://img/x.png") as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(msg.template.name).toBe("boas_vindas");
    expect(msg.template.components).toEqual([
      { type: "header", parameters: [{ type: "image", image: { link: "https://img/x.png" } }] },
      { type: "body", parameters: [{ type: "text", text: "Ana" }] },
    ]);
    expect(() => whatsappTemplateBody("5511988887777", tpl, ["Ana"], null)).toThrow(/cabeçalho/);
    const semVar = whatsappTemplateBody("55119", { name: "x", language: "pt_BR", components: [{ type: "BODY", text: "Olá" }] }, []) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(semVar.template.components).toBeUndefined();
    // Modelos com variáveis nomeadas, como os da Avanzo ({{var_1}}).
    const nomeado = whatsappTemplateBody("55119", { name: "newlead1", language: "pt_BR", components: [{ type: "BODY", text: "Oi {{var_1}}, tudo bem? {{var_1}}" }] }, ["Ana"]) as Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(nomeado.template.components).toEqual([{ type: "body", parameters: [{ type: "text", parameter_name: "var_1", text: "Ana" }] }]);
  });

  it("compara segredos sem vazar tamanho", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("", "")).toBe(false);
  });
});

describe("Edição dos horários do Agendador", () => {
  it("converte texto em faixas e volta", () => {
    expect(textToRanges("9:00-12:00, 14:00 - 18:30")).toEqual([["09:00", "12:00"], ["14:00", "18:30"]]);
    expect(textToRanges("")).toEqual([]);
    expect(textToRanges("12:00-09:00")).toBeNull();
    expect(textToRanges("manhã")).toBeNull();
    expect(rangesToText([["09:00", "12:00"], ["14:00", "18:00"]])).toBe("09:00-12:00, 14:00-18:00");
    expect(dayLabel("2026-12-21")).toBe("segunda-feira, 21/12");
  });
});

describe("Passo a passo da virada", () => {
  it("marca os automáticos pelo estado e os manuais pelo checklist", () => {
    const base = { importado: true, conferido: false, agendas: 2, ramais: 0, webhooks: 1, webhooksTotal: 1, automacoes: false, google: false, whatsapp: false, paineis: false, manual: { estrutura: true } };
    const p = viradaPassos(base);
    const por = Object.fromEntries(p.map((x) => [x.key, x]));
    expect(p[0].key).toBe("estrutura");
    expect(p[p.length - 1].key).toBe("whatsapp");
    expect(por.importado.feito && por.agendas.feito && por.webhooks.feito).toBe(true);
    expect(por.conferido.feito || por.ramais.feito || por.automacoes.feito).toBe(false);
    expect(por.estrutura).toMatchObject({ auto: false, feito: true });
    expect(p.findIndex((x) => x.key === "estrutura")).toBeLessThan(p.findIndex((x) => x.key === "importado"));
    expect(por.pipedrive_off.feito).toBe(false);
    expect(por.whatsapp.opcional).toBe(true);
    expect(p.findIndex((x) => x.key === "pipedrive_off")).toBeLessThan(p.findIndex((x) => x.key === "automacoes"));
  });
});

describe("Relatório de pré-vendas", () => {
  it("calcula os períodos em São Paulo", () => {
    expect(periodoPreVendas("7d", "2026-12-15")).toEqual({ from: "2026-12-09", to: "2026-12-15" });
    expect(periodoPreVendas("ontem", "2026-03-01")).toEqual({ from: "2026-02-28", to: "2026-02-28" });
    expect(periodoPreVendas("mes", "2026-12-15")).toEqual({ from: "2026-12-01", to: "2026-12-15" });
    expect(periodoPreVendas("mes_passado", "2026-01-10")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(periodoPreVendas("30d", "2026-12-15").from).toBe("2026-11-16");
    expect(taxa(5, 8)).toBe("63%");
    expect(taxa(0, 0)).toBe("-");
  });
});

describe("Webhooks em uso", () => {
  it("lista só as chaves das automações ligadas e some o passo da virada quando não há nenhuma", () => {
    const auts = [
      { name: "Agendador", enabled: true, actions: [{ type: "webhook", setting: "webhook_agendador" }] },
      { name: "Ganho", enabled: false, actions: [{ type: "webhook", setting: "webhook_novo_cliente" }] },
      { name: "Tarefa", enabled: true, actions: [{ type: "create_activity" }] },
    ];
    expect(webhooksEmUso(auts)).toEqual([{ key: "webhook_agendador", label: "Agendador" }]);
    const base = { importado: false, conferido: false, agendas: 0, ramais: 0, webhooks: 0, automacoes: false, google: false, whatsapp: false, paineis: false, manual: {} };
    expect(viradaPassos({ ...base, webhooksTotal: 0 }).some((p) => p.key === "webhooks")).toBe(false);
    expect(viradaPassos({ ...base, webhooksTotal: 2 }).some((p) => p.key === "webhooks")).toBe(true);
  });
});
