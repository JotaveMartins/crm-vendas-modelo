import { describe, expect, it } from "vitest";
import { gerarSenhaProvisoria, validarNovaSenha } from "../../supabase/functions/_shared/password";

describe("senha provisória", () => {
  it("gera 12 caracteres em blocos de 4, com letra e número, sem caracteres ambíguos", () => {
    for (let i = 0; i < 200; i++) {
      const s = gerarSenhaProvisoria();
      expect(s).toMatch(/^[A-Za-z2-9]{4}-[A-Za-z2-9]{4}-[A-Za-z2-9]{4}$/);
      expect(s).not.toMatch(/[01OIl]/);
      expect(s).toMatch(/[0-9]/);
      expect(s).toMatch(/[A-Za-z]/);
      expect(validarNovaSenha(s)).toBeNull();
    }
  });

  it("força número mesmo quando o sorteio só traz letras", () => {
    const s = gerarSenhaProvisoria(12, (n) => new Uint32Array(n).fill(0));
    expect(s).toMatch(/[2-9]/);
  });

  it("não repete senhas", () => {
    const set = new Set(Array.from({ length: 500 }, () => gerarSenhaProvisoria()));
    expect(set.size).toBe(500);
  });
});

describe("validação da nova senha", () => {
  it("exige tamanho mínimo, letras e números", () => {
    expect(validarNovaSenha("abc1")).toMatch(/pelo menos 8/);
    expect(validarNovaSenha("abcdefgh")).toMatch(/letras e números/);
    expect(validarNovaSenha("12345678")).toMatch(/letras e números/);
    expect(validarNovaSenha(undefined)).not.toBeNull();
    expect(validarNovaSenha("a".repeat(72) + "1")).toMatch(/72/);
    expect(validarNovaSenha("senhaBoa2026")).toBeNull();
  });
});
