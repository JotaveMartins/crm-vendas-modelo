// Regras de senha compartilhadas entre as Edge Functions e o frontend.
// Nada aqui guarda ou registra senha: só gera e valida.

// Sem caracteres que se confundem ao ler ou ditar (0/O, 1/l/I).
const LETRAS = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";
const NUMEROS = "23456789";
const ALFABETO = LETRAS + NUMEROS;

export const SENHA_MINIMA = 8;

/** Senha provisória legível, com letras e números, gerada com aleatoriedade criptográfica. */
export function gerarSenhaProvisoria(tamanho = 12, random: (n: number) => Uint32Array = randomValues): string {
  const bytes = random(tamanho);
  const chars = Array.from(bytes, (b) => ALFABETO[b % ALFABETO.length]);
  // Garante ao menos um número e uma letra.
  if (!chars.some((c) => NUMEROS.includes(c))) chars[chars.length - 1] = NUMEROS[bytes[0] % NUMEROS.length];
  if (!chars.some((c) => LETRAS.includes(c))) chars[0] = LETRAS[bytes[1 % bytes.length] % LETRAS.length];
  // Separa em blocos de 4 para facilitar copiar e digitar.
  return chars.join("").replace(/(.{4})(?=.)/g, "$1-");
}

function randomValues(n: number): Uint32Array {
  const arr = new Uint32Array(n);
  crypto.getRandomValues(arr);
  return arr;
}

/** Retorna a mensagem de erro, ou null se a senha for aceitável. */
export function validarNovaSenha(senha: unknown): string | null {
  if (typeof senha !== "string" || senha.length < SENHA_MINIMA) {
    return `A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres.`;
  }
  if (senha.length > 72) return "A senha pode ter no máximo 72 caracteres.";
  if (!/[A-Za-z]/.test(senha) || !/[0-9]/.test(senha)) return "Use letras e números na senha.";
  return null;
}
