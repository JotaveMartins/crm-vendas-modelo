import { beforeEach, describe, expect, it } from "vitest";
import { backTo, rememberOrigin } from "@/lib/back-to";

describe("voltar do projeto", () => {
  beforeEach(() => sessionStorage.clear());
  it("volta para o Dashboard quando o projeto foi aberto de lá", () => {
    rememberOrigin("/operacao", "/operacao", "/operacao/clientes/abc");
    expect(backTo()).toEqual({ path: "/operacao", label: "Dashboard" });
  });
  it("trocar de aba dentro do projeto não muda a origem", () => {
    rememberOrigin("/operacao/tarefas", "/operacao/tarefas", "/operacao/clientes/abc");
    rememberOrigin("/operacao/clientes/abc", "/operacao/clientes/abc", "/operacao/clientes/abc/tarefas");
    expect(backTo()).toEqual({ path: "/operacao/tarefas", label: "Minhas tarefas" });
  });
  it("sem origem, volta para Projetos", () => {
    expect(backTo()).toEqual({ path: "/operacao/projetos", label: "Projetos" });
  });
});
