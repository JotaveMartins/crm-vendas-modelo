import { describe, expect, it } from "vitest";
import { colunasDisponiveis, normalizarColunas, ordenarPorColuna, type CrmCard, type CrmField } from "@/lib/crm";

const campo = (key: string, type: CrmField["type"], extra: Partial<CrmField> = {}) =>
  ({ key, label: key.toUpperCase(), type, options: [], group_name: "", position: 1, show_in_card: false, show_in_add: false, system: false, active: true, pipedrive_key: null, ...extra }) as unknown as CrmField;
const card = (id: number, extra: Partial<CrmCard>) => ({ id, title: `N${id}`, value: 0, labels: [], fields: {}, stage_id: 1, owner_id: null, person_name: null, stage_changed_at: new Date().toISOString(), ...extra }) as CrmCard;
const ctx = { etapa: () => undefined, dono: () => null };

describe("colunas da lista do funil", () => {
  it("inclui os campos personalizados ativos e ignora os de sistema e inativos", () => {
    const keys = colunasDisponiveis([campo("fat", "text"), campo("x", "text", { system: true }), campo("y", "text", { active: false }), campo("ticket", "money")]).map((c) => c.key);
    expect(keys).toContain("campo:fat");
    expect(keys).toContain("campo:ticket");
    expect(keys).not.toContain("campo:x");
    expect(keys).not.toContain("campo:y");
  });
  it("normaliza a escolha salva: título primeiro, sem repetidas nem colunas que sumiram", () => {
    const disp = colunasDisponiveis([campo("fat", "text")]);
    expect(normalizarColunas(["valor", "campo:sumiu", "titulo", "valor", "campo:fat"], disp)).toEqual(["titulo", "valor", "campo:fat"]);
  });
  it("ordena por campo numérico e deixa os vazios no fim", () => {
    const cs = [card(1, { fields: { n: "10" } }), card(2, { fields: {} }), card(3, { fields: { n: 2 } })];
    expect(ordenarPorColuna(cs, "campo:n", "asc", ctx).map((c) => c.id)).toEqual([3, 1, 2]);
    expect(ordenarPorColuna(cs, "campo:n", "desc", ctx).map((c) => c.id)).toEqual([1, 3, 2]);
  });
  it("ordena por valor", () => {
    const cs = [card(1, { value: 500 }), card(2, { value: 1997 }), card(3, { value: 0 })];
    expect(ordenarPorColuna(cs, "valor", "desc", ctx).map((c) => c.id)).toEqual([2, 1, 3]);
  });
});
