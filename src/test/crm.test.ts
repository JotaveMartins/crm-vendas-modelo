import { describe, expect, it } from "vitest";
import { activityBucket, camposPreencher, describeTrigger, missingKeys, filtrarCards, htmlToText, missingRequired, phoneDigits, totaisPorEtapa, whatsappLink, whatsappMessage } from "@/lib/crm";

describe("CRM de vendas", () => {
  it("mensagem de WhatsApp da cadência: tira a instrução e troca LEAD pelo primeiro nome", () => {
    const note = "<div>Fazer ligação tentando reagendar</div><div><br></div><div>-- WhatsApp 👇</div><div><br></div><div>Bom dia, <strong>LEAD</strong>! Tudo bem? 😁</div>";
    expect(whatsappMessage(note, "MARIA souza")).toBe("Bom dia, Maria! Tudo bem? 😁");
    const traco = "Fazer ligação\n\n----------------------------------\n\nLEAD, tenho certeza";
    expect(whatsappMessage(traco, "ana")).toBe("Ana, tenho certeza");
    expect(whatsappMessage("<div>Olá, LEAD!</div>", null)).toBe("Olá, LEAD!");
  });

  it("html das notas vira texto", () => {
    expect(htmlToText('<div>a</div><div><br></div><div>b &amp; c</div>')).toBe("a\n\nb & c");
  });

  it("link do WhatsApp com DDI", () => {
    expect(phoneDigits("(61) 99620-9308")).toBe("5561996209308");
    expect(phoneDigits("+55 61 99620-9308")).toBe("5561996209308");
    expect(whatsappLink("61996209308", "Oi João")).toBe("https://wa.me/5561996209308?text=Oi%20Jo%C3%A3o");
    expect(whatsappLink("", "x")).toBeNull();
  });

  it("campos obrigatórios da etapa", () => {
    const fields = [{ key: "plano", label: "Plano" }, { key: "data_reuniao", label: "Data da reunião" }];
    const stage = { required_fields: ["plano", "data_reuniao", "value", "person"] };
    expect(missingRequired({ fields: { plano: "MFI" }, value: 0, title: "x", person_id: null }, stage, fields)).toEqual(["Data da reunião", "Valor", "Pessoa"]);
    expect(missingRequired({ fields: { plano: "MFI", data_reuniao: "2026-12-20" }, value: 10, title: "x", person_id: 1 }, stage, fields)).toEqual([]);
  });

  it("bloco Preencher: obrigatórios e importantes da etapa, obrigatórios da próxima e, no fim, os de ganho", () => {
    const stages = [
      { id: 1, position: 1, required_fields: ["canal"], important_fields: ["sql"] },
      { id: 2, position: 2, required_fields: ["canal", "iniciar_atendimento"], important_fields: [] },
      { id: 3, position: 3, required_fields: ["value"], important_fields: [] },
    ];
    const deal = { fields: { canal: "Mídia Paga" }, value: 0, title: "x", person_id: 1 };
    expect(camposPreencher(deal, stages, 1)).toEqual(["sql", "iniciar_atendimento"]);
    expect(camposPreencher(deal, stages, 3, ["email", "value"])).toEqual(["value", "email"]);
    expect(missingKeys({ ...deal, value: 100 }, ["value", "canal", "person", "email"])).toEqual(["email"]);
  });

  it("agrupa atividades por prazo", () => {
    expect(activityBucket({ due_date: "2026-12-14" }, "2026-12-15")).toBe("atrasadas");
    expect(activityBucket({ due_date: "2026-12-15" }, "2026-12-15")).toBe("hoje");
    expect(activityBucket({ due_date: "2026-12-16" }, "2026-12-15")).toBe("amanha");
    expect(activityBucket({ due_date: "2026-12-31" }, "2026-12-15")).toBe("proximas");
    expect(activityBucket({ due_date: null }, "2026-12-15")).toBe("sem_data");
  });

  it("totais e busca do funil", () => {
    const cards = [
      { stage_id: 1, value: 100, title: "Foto Ana", person_name: "Ana", person_phone: "61 99999-1234", labels: ["MQL"] },
      { stage_id: 1, value: 50, title: "Buffet", person_name: "Bia", person_phone: null, labels: [] },
      { stage_id: 2, value: 0, title: "Decor", person_name: null, person_phone: null, labels: ["LEAD"] },
    ];
    expect(totaisPorEtapa(cards).get(1)).toEqual({ count: 2, value: 150 });
    expect(filtrarCards(cards, "mql").length).toBe(1);
    expect(filtrarCards(cards, "9999-1234")[0].title).toBe("Foto Ana");
    expect(filtrarCards(cards, "bia")[0].title).toBe("Buffet");
  });

  it("descreve gatilhos", () => {
    const stages = [{ code: "C", name: "Contrato Enviado" }];
    expect(describeTrigger({ event: "deal_updated", field: "stage", to: "C" }, [], stages)).toBe("Etapa mudou para Contrato Enviado");
    expect(describeTrigger({ event: "deal_updated", field: "labels", to: "DISPARO1" }, [], stages)).toBe("Etiqueta DISPARO1 adicionada");
    expect(describeTrigger({ event: "deal_updated", field: "f.no_show", to: "Sim" }, [{ key: "no_show", label: "No Show" }], stages)).toBe("No Show mudou para Sim");
  });
});

describe("equipe de vendas e avatar", () => {
  it("filtra a equipe só quando configurada", async () => {
    const { equipeVendas, iniciais } = await import("@/lib/crm");
    const users = [{ id: "a", full_name: "João Baldez" }, { id: "b", full_name: "Isaac" }, { id: "c", full_name: "Arthur" }];
    expect(equipeVendas(users, null)).toHaveLength(3);
    expect(equipeVendas(users, []).length).toBe(3);
    expect(equipeVendas(users, ["a", "b"]).map((u) => u.id)).toEqual(["a", "b"]);
    expect(iniciais("João Baldez")).toBe("JB");
    expect(iniciais("Isaac")).toBe("I");
    expect(iniciais(null)).toBe("");
  });
});

describe("períodos das atividades", () => {
  it("segue a semana de segunda a domingo", async () => {
    const { noPeriodo } = await import("@/lib/crm");
    const hoje = "2026-12-15"; // terça
    expect(noPeriodo("2026-12-14", hoje, "vencido")).toBe(true);
    expect(noPeriodo("2026-12-15", hoje, "hoje")).toBe(true);
    expect(noPeriodo("2026-12-16", hoje, "amanha")).toBe(true);
    expect(noPeriodo("2026-12-14", hoje, "esta_semana")).toBe(true);
    expect(noPeriodo("2026-12-20", hoje, "esta_semana")).toBe(true);
    expect(noPeriodo("2026-12-21", hoje, "esta_semana")).toBe(false);
    expect(noPeriodo("2026-12-21", hoje, "proxima_semana")).toBe(true);
    expect(noPeriodo("2026-12-27", hoje, "proxima_semana")).toBe(true);
    expect(noPeriodo(null, hoje, "vencido")).toBe(false);
    expect(noPeriodo(null, hoje, "todas")).toBe(true);
  });
});

describe("ordem do funil", () => {
  it("próxima atividade põe atrasadas no topo e sem atividade no fim", async () => {
    const { ordenarCards } = await import("@/lib/crm");
    const base = { created_at: "2026-01-01", value: 0, title: "x", stage_changed_at: "2026-01-01", next_time: null };
    const cards = [{ ...base, id: 1, next_date: null }, { ...base, id: 2, next_date: "2026-12-20" }, { ...base, id: 3, next_date: "2026-12-01" }];
    expect(ordenarCards(cards, "proxima").map((c) => c.id)).toEqual([3, 2, 1]);
    expect(ordenarCards([{ ...base, id: 1, value: 10, next_date: null }, { ...base, id: 2, value: 50, next_date: null }], "valor")[0].id).toBe(2);
  });
});
