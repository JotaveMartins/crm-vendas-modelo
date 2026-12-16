import { describe, expect, it } from "vitest";
import { diasPorEtapa, sanitizeHtml } from "@/lib/crm";

const D = 86_400_000;
describe("dias por etapa", () => {
  it("soma o tempo de cada etapa pelo histórico", () => {
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    const ev = [
      { kind: "stage", from_value: null, to_value: "1", created_at: new Date(t0).toISOString() },
      { kind: "stage", from_value: "1", to_value: "2", created_at: new Date(t0 + 2 * D).toISOString() },
      { kind: "stage", from_value: "2", to_value: "3", created_at: new Date(t0 + 2.5 * D).toISOString() },
    ];
    const r = diasPorEtapa(ev, { stage_id: 3, created_at: new Date(t0).toISOString(), stage_changed_at: null, status: "open" }, t0 + 6 * D);
    expect(r).toEqual({ 1: 2, 2: 0, 3: 3 });
  });
  it("sem histórico usa a data em que entrou na etapa atual", () => {
    const t0 = Date.parse("2026-12-01T12:00:00Z");
    expect(diasPorEtapa([], { stage_id: 5, created_at: "2026-11-01T00:00:00Z", stage_changed_at: new Date(t0).toISOString(), status: "open" }, t0 + 4 * D)).toEqual({ 5: 4 });
  });
});

describe("HTML das anotações", () => {
  it("mantém formatação e links, remove scripts e atributos", () => {
    const h = sanitizeHtml('<b onclick="x()">Oi</b><script>alert(1)</script><a href="https://x.com" style="a">link</a><a href="javascript:alert(1)">mau</a><img src=x onerror=1>');
    expect(h).toContain("<b>Oi</b>");
    expect(h).not.toContain("script");
    expect(h).not.toContain("onclick");
    expect(h).toContain('href="https://x.com"');
    expect(h).not.toContain("javascript");
    expect(h).not.toContain("<img");
  });
  it("texto puro vira texto com quebras", () => {
    expect(sanitizeHtml("a < b\nc")).toBe("a &lt; b<br>c");
  });
});
