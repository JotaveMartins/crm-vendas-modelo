import { describe, expect, it } from "vitest";
import { aplicarFiltro, camposDeFiltro, filtraStatus, somarDias } from "@/lib/crmFiltros";
import type { CrmCard } from "@/lib/crm";

const card = (o: Partial<CrmCard>): CrmCard => ({
  id: 1, title: "x", person_id: 1, pipeline_id: 1, stage_id: 1, status: "open", lost_reason: null, value: 0, currency: "BRL", owner_id: null,
  labels: [], fields: {}, stage_changed_at: "2026-12-01T10:00:00Z", won_at: null, lost_at: null, created_at: "2026-12-01T10:00:00Z", updated_at: "",
  person_name: null, person_phone: null, next_date: null, next_time: null, next_subject: null, open_activities: 0, overdue: false, ...o,
});
const campos = camposDeFiltro({
  fields: [
    { key: "faturamento", label: "Faturamento", type: "select", options: ["Até 10 Mil", "Acima de 50 Mil"], group_name: "Q", active: true },
    { key: "sdr", label: "SDR", type: "multiselect", options: ["João", "Isaac"], group_name: "Q", active: true },
    { key: "data_reuniao", label: "Data", type: "date", options: [], group_name: "R", active: true },
  ],
  labels: [{ name: "MQL" }, { name: "LEAD+" }, { name: "LEAD" }], stages: [{ id: 1, name: "Entrada" }], team: [], lostReasons: [],
});

describe("filtros do funil", () => {
  const cards = [
    card({ id: 1, labels: ["MQL"], fields: { faturamento: "Acima de 50 Mil", sdr: ["Isaac"] } }),
    card({ id: 2, labels: ["LEAD+"], value: 1500, fields: { data_reuniao: "2026-12-14" } }),
    card({ id: 3, labels: ["LEAD"], status: "won", fields: { sdr: ["João"] } }),
    card({ id: 4, labels: [] }),
  ];
  const ids = (r: Parameters<typeof aplicarFiltro>[1]) => aplicarFiltro(cards, r, campos, "2026-12-16").map((c) => c.id);

  it("etiqueta com várias opções na mesma condição (MQL e Médio)", () => {
    expect(ids({ todas: [{ campo: "labels", op: "has_any", valor: ["MQL", "LEAD+"] }], qualquer: [] })).toEqual([1, 2]);
    expect(ids({ todas: [{ campo: "labels", op: "has_none", valor: ["MQL", "LEAD+"] }], qualquer: [] })).toEqual([3, 4]);
    expect(ids({ todas: [{ campo: "labels", op: "empty" }], qualquer: [] })).toEqual([4]);
  });

  it("E com OU, campos personalizados, valor e datas relativas", () => {
    expect(ids({ todas: [{ campo: "status", op: "in", valor: ["open"] }], qualquer: [{ campo: "f.sdr", op: "has_any", valor: ["Isaac"] }, { campo: "value", op: "gt", valor: "1000" }] })).toEqual([1, 2]);
    expect(ids({ todas: [{ campo: "f.faturamento", op: "in", valor: ["acima de 50 mil"] }], qualquer: [] })).toEqual([1]);
    expect(ids({ todas: [{ campo: "f.data_reuniao", op: "last_days", valor: "7" }], qualquer: [] })).toEqual([2]);
    expect(ids({ todas: [{ campo: "title", op: "contains", valor: "" }], qualquer: [] })).toEqual([1, 2, 3, 4]);
  });

  it("condições incompletas ou campos removidos não filtram", () => {
    expect(ids({ todas: [{ campo: "", op: "in" }, { campo: "f.apagado", op: "not_empty" }], qualquer: [] })).toEqual([1, 2, 3, 4]);
  });

  it("status no filtro e datas", () => {
    expect(filtraStatus({ todas: [{ campo: "status", op: "in", valor: ["won"] }], qualquer: [] })).toBe(true);
    expect(filtraStatus({ todas: [{ campo: "status", op: "in", valor: [] }], qualquer: [] })).toBe(false);
    expect(somarDias("2026-12-31", 1)).toBe("2027-01-01");
  });
});
