import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { assinaturaValida, lerWebhook, phoneKey, textoModelo } from "../../supabase/functions/_shared/crm-whatsapp-espelho";

const ISAAC = "930100206860875";
const JOAO = "443347214084134";
const change = (phoneId: string, field: string, value: Record<string, unknown>) => ({
  entry: [{ changes: [{ field, value: { messaging_product: "whatsapp", metadata: { phone_number_id: phoneId, display_phone_number: "556198741269" }, ...value } }] }],
});

describe("espelho do WhatsApp", () => {
  it("grava mensagem recebida do lead com nome e chave do telefone", () => {
    const r = lerWebhook(change(ISAAC, "messages", {
      contacts: [{ wa_id: "5561993146687", profile: { name: "Vinicius" } }],
      messages: [{ id: "wamid.1", from: "5561993146687", timestamp: "1765828800", type: "text", text: { body: "Quanto tempo leva?" } }],
    }), [ISAAC]);
    expect(r.mensagens).toHaveLength(1);
    expect(r.mensagens[0]).toMatchObject({ direction: "in", origem: "cliente", body: "Quanto tempo leva?", contact_name: "Vinicius", contact_key: "6193146687" });
    expect(r.mensagens[0].sent_at).toBe(new Date(1765828800 * 1000).toISOString());
  });

  it("ignora por completo o número que não está no espelho", () => {
    const r = lerWebhook(change(JOAO, "messages", { messages: [{ id: "wamid.2", from: "5561900000000", type: "text", text: { body: "sigilo" } }], statuses: [{ id: "wamid.2", status: "read" }] }), [ISAAC]);
    expect(r).toEqual({ mensagens: [], status: [] });
  });

  it("lê mensagens enviadas pelo celular (coexistência) e mídia", () => {
    const r = lerWebhook(change(ISAAC, "smb_message_echoes", {
      message_echoes: [{ id: "wamid.3", from: "556198741269", to: "5561993146687", timestamp: "1765828900", type: "image", image: { id: "m1", mime_type: "image/jpeg", caption: "Proposta" } }],
    }), [ISAAC]);
    expect(r.mensagens[0]).toMatchObject({ direction: "out", origem: "celular", type: "image", body: "Proposta", media_id: "m1", contact_phone: "5561993146687" });
  });

  it("lê status com erro", () => {
    const r = lerWebhook(change(ISAAC, "messages", { statuses: [{ id: "wamid.4", status: "failed", recipient_id: "55619", errors: [{ title: "Re-engagement", error_data: { details: "fora da janela" } }] }] }), [ISAAC]);
    expect(r.status[0]).toMatchObject({ wamid: "wamid.4", status: "failed", error: "Re-engagement: fora da janela" });
  });

  it("monta o texto do modelo com variáveis nomeadas e numéricas", () => {
    expect(textoModelo({ name: "x", components: [{ type: "BODY", text: "Oi {{var_1}}, tudo bem? {{var_1}}" }] }, ["Ana"])).toBe("Oi Ana, tudo bem? Ana");
    expect(textoModelo({ name: "x", components: [{ type: "BODY", text: "{{2}} e {{1}}" }] }, ["a", "b"])).toBe("b e a");
    expect(textoModelo({ name: "disparo1" }, [])).toBe("Modelo: disparo1");
  });

  it("confere a assinatura da Meta", async () => {
    const corpo = '{"a":1}';
    const sig = "sha256=" + createHmac("sha256", "segredo").update(corpo).digest("hex");
    expect(await assinaturaValida(corpo, sig, "segredo")).toBe(true);
    expect(await assinaturaValida(corpo, sig, "outro")).toBe(false);
    expect(await assinaturaValida(corpo, null, "segredo")).toBe(false);
  });

  it("chave do telefone igual à do banco", () => {
    expect(phoneKey("+55 (61) 99314-6687")).toBe("6193146687");
    expect(phoneKey("6133061009")).toBe("6133061009");
    expect(phoneKey("123")).toBeNull();
  });
});
