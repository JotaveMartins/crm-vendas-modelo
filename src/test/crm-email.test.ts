import { describe, expect, it } from "vitest";
import { emailLink } from "@/lib/crm";

describe("emailLink", () => {
  it("monta o link de cada programa com assunto e mensagem", () => {
    expect(emailLink("gmail", "ana@x.com", "Proposta", "Olá, Ana & equipe"))
      .toBe("https://mail.google.com/mail/?view=cm&fs=1&to=ana%40x.com&su=Proposta&body=Ol%C3%A1%2C%20Ana%20%26%20equipe");
    expect(emailLink("outlook", "ana@x.com", "Oi")).toBe("https://outlook.office.com/mail/deeplink/compose?to=ana%40x.com&subject=Oi&body=");
    expect(emailLink("padrao", "ana@x.com")).toBe("mailto:ana@x.com");
    expect(emailLink("padrao", "ana@x.com", "Oi", "Tudo bem?")).toBe("mailto:ana@x.com?subject=Oi&body=Tudo%20bem%3F");
  });
});
