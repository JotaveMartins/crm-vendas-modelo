import { describe, expect, it } from "vitest";
import { chaveCampo, moverCampo, moverGrupo, trocarGrupo } from "@/lib/crm";

const fs = [
  { key: "a", group_name: "G1", position: 1 },
  { key: "b", group_name: "G1", position: 2 },
  { key: "c", group_name: "G2", position: 3 },
  { key: "d", group_name: "G1", position: 4 },
];
const aplicar = (base: typeof fs, mud: { key: string; position: number; group_name: string }[]) =>
  base.map((f) => ({ ...f, ...mud.find((m) => m.key === f.key) })).sort((x, y) => x.position - y.position);

describe("personalizar campos", () => {
  it("gera chave sem acento e sem repetir", () => {
    expect(chaveCampo("Investiu em Tráfego?", [])).toBe("investiu_em_trafego");
    expect(chaveCampo("SDR", ["sdr", "sdr_2"])).toBe("sdr_3");
  });
  it("move dentro do grupo pulando campos de outro grupo", () => {
    const r = aplicar(fs, moverCampo(fs, "d", -1));
    expect(r.filter((f) => f.group_name === "G1").map((f) => f.key)).toEqual(["a", "d", "b"]);
    expect(moverCampo(fs, "a", -1)).toEqual([]);
  });
  it("troca de grupo levando para o fim do grupo destino", () => {
    const r = aplicar(fs, trocarGrupo(fs, "a", "G2"));
    expect(r.find((f) => f.key === "a")!.group_name).toBe("G2");
    expect(r.filter((f) => f.group_name === "G2").map((f) => f.key)).toEqual(["c", "a"]);
  });
  it("move o grupo inteiro", () => {
    const r = aplicar(fs, moverGrupo(fs, "G2", -1));
    expect(r.map((f) => f.group_name)).toEqual(["G2", "G1", "G1", "G1"]);
  });
});
