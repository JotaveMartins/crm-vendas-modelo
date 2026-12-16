import { describe, expect, it } from "vitest";
import { colunasDoDia, diasDaSemana } from "@/lib/crm";

describe("diasDaSemana", () => {
  it("começa na segunda e termina no domingo", () => {
    const d = diasDaSemana("2026-12-15"); // terça
    expect(d[0]).toBe("2026-12-14");
    expect(d[6]).toBe("2026-12-20");
  });
  it("domingo pertence à semana que começou na segunda anterior", () => {
    expect(diasDaSemana("2026-12-20")[0]).toBe("2026-12-14");
  });
});

describe("colunasDoDia", () => {
  it("coloca lado a lado só o que se sobrepõe", () => {
    const r = colunasDoDia([
      { id: 1, due_time: "09:00:00", duration_min: 60 },
      { id: 2, due_time: "09:30:00", duration_min: 30 },
      { id: 3, due_time: "11:00:00", duration_min: null },
      { id: 4, due_time: null, duration_min: 30 },
    ]);
    const por = Object.fromEntries(r.map((e) => [e.item.id, e]));
    expect(r).toHaveLength(3);
    expect([por[1].col, por[1].cols]).toEqual([0, 2]);
    expect([por[2].col, por[2].cols]).toEqual([1, 2]);
    expect([por[3].col, por[3].cols, por[3].fim - por[3].ini]).toEqual([0, 1, 30]);
  });
});
