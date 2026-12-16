import { describe, expect, it } from "vitest";
import { durationMinutes, horarioDeBrasilia, mapActivity, mapCustomFields, mapDeal, mapNote, mapPerson, matchOwners, labelColor, recordingUrl, toTime } from "../../supabase/functions/_shared/crm-pipedrive";

const fields = [
  { key: "faturamento", type: "select", pipedrive_key: "fat" },
  { key: "sdr", type: "multiselect", pipedrive_key: "sdr" },
  { key: "onboarding", type: "money", pipedrive_key: "onb" },
  { key: "horario_reuniao", type: "time", pipedrive_key: "hr" },
  { key: "data_reuniao", type: "date", pipedrive_key: "dr" },
  { key: "instagram", type: "url", pipedrive_key: "ig" },
  { key: "tempo_contrato", type: "number", pipedrive_key: "tc" },
];
const options = { fat: { "217": "Até 10 Mil" }, sdr: { "140": "João", "142": "Isaac" } };

describe("importação do Pipedrive", () => {
  it("campos personalizados viram rótulos com a chave do Avanzo OS", () => {
    const out = mapCustomFields(
      { fat: 217, sdr: [140, 142], onb: { value: 500, currency: "BRL" }, hr: { value: "14:00:00", timezone_id: 1 }, dr: "2026-11-24", ig: "", tc: 12, outro: 1 },
      { fields, options },
    );
    expect(out).toEqual({ faturamento: "Até 10 Mil", sdr: ["João", "Isaac"], onboarding: 500, horario_reuniao: "14:00", data_reuniao: "2026-11-24", tempo_contrato: 12 });
  });

  it("negócio com etiquetas, dono e status", () => {
    const d = mapDeal(
      { id: 4524, title: "Danilo", person_id: 4507, stage_id: 2, status: "lost", lost_reason: "Desqualificado", value: 0, currency: "BRL",
        owner_id: 25042074, label_ids: [124, 999], custom_fields: { fat: 217 }, add_time: "2026-12-13T23:07:37Z", lost_time: "2026-12-14T16:27:18Z",
        stage_change_time: "2026-12-14T16:26:50Z" },
      { fields, options, labels: { "124": "MQL" }, owners: { "25042074": "uuid-joao" } },
    );
    expect(d).toMatchObject({ id: 4524, person_id: 4507, stage_pipedrive_id: 2, status: "lost", lost_reason: "Desqualificado", owner_id: "uuid-joao",
      labels: ["MQL"], fields: { faturamento: "Até 10 Mil" }, lost_at: "2026-12-14T16:27:18Z", won_at: null, deleted_at: null });
  });

  it("pessoa com telefone principal", () => {
    expect(mapPerson({ id: 1, name: "Ana", phones: [{ value: "1", primary: false }, { value: "2", primary: true }], emails: [{ value: "a@b.c", primary: true }] }))
      .toMatchObject({ phone: "2", phones: ["1", "2"], email: "a@b.c" });
  });

  it("ligação da API4com guarda a gravação", () => {
    const note = 'Para acessar a gravação desta ligação <a href="https://listener.api4com.com/files/listen/abc.mp3" rel="x">clique aqui</a>';
    expect(recordingUrl(note)).toBe("https://listener.api4com.com/files/listen/abc.mp3");
    const a = mapActivity({ id: 9, type: "call", subject: "Ligação para (61) 9999", note, done: true, marked_as_done_time: "2026-12-15 13:37:00", deal_id: 5, owner_id: 1 }, { owners: { "1": "u" } });
    expect(a).toMatchObject({ source: "api4com", done_at: "2026-12-15T13:37:00Z", owner_id: "u", deal_id: 5 });
  });

  it("reunião com link do Meet e duração", () => {
    const a = mapActivity({ id: 10, type: "meeting", subject: "Alinhamento", location: { value: "https://meet.google.com/x" }, duration: "00:30", due_time: "14:00" }, { owners: {} });
    expect(a).toMatchObject({ meet_url: "https://meet.google.com/x", duration_min: 30, due_time: "14:00", source: "pipedrive" });
    expect(durationMinutes("01:15:00")).toBe(75);
    expect(toTime("9:05")).toBe("09:05");
  });

  it("hora da atividade sai de UTC para o horário de Brasília", () => {
    expect(horarioDeBrasilia("2026-12-16", "17:00")).toEqual({ due_date: "2026-12-16", due_time: "14:00" });
    expect(horarioDeBrasilia("2026-12-16", "01:30:00")).toEqual({ due_date: "2026-12-15", due_time: "22:30" });
    expect(horarioDeBrasilia("2027-01-01", "02:00")).toEqual({ due_date: "2026-12-31", due_time: "23:00" });
    expect(horarioDeBrasilia("2026-12-16", null)).toEqual({ due_date: "2026-12-16", due_time: null });
    expect(horarioDeBrasilia(null, "10:00")).toEqual({ due_date: null, due_time: "10:00" });
  });

  it("anotação e proprietário por e-mail ou nome completo", () => {
    expect(mapNote({ id: 3, deal_id: 4, content: "oi", add_time: "2026-12-01 10:00:00", pinned_to_deal_flag: true })).toMatchObject({ pinned: true, created_at: "2026-12-01T10:00:00Z" });
    const perfis = [{ id: "baldez", full_name: "João Baldez", email: "joaobaldez@x.com" }, { id: "joao", full_name: "joao@x.com", email: "Joao@x.com" }, { id: "b", full_name: "Ítalo Silva", email: null }];
    // Pelo e-mail, mesmo com outro João na equipe.
    expect(matchOwners([{ id: 1, name: "João Martins", email: "joao@x.com" }], perfis)).toEqual({ "1": "joao" });
    // Só o primeiro nome não basta.
    expect(matchOwners([{ id: 1, name: "João Martins" }, { id: 2, name: "Italo" }], perfis)).toEqual({});
    // Nome completo igual, sem acento.
    expect(matchOwners([{ id: 2, name: "Italo Silva" }], perfis)).toEqual({ "2": "b" });
    expect(labelColor("dark-gray")).toBe("dark-gray");
    expect(labelColor("brown")).toBe("gray");
  });
});
