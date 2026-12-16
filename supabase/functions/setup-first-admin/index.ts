// Primeiro acesso de um projeto novo: cria o primeiro administrador.
// Só funciona enquanto não existe nenhum admin; depois disso recusa sempre.
import { createClient } from "npm:@supabase/supabase-js@2";
import { validarNovaSenha } from "../_shared/password.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  try {
    const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: existentes, error: e0 } = await admin.from("user_roles").select("id").eq("role", "admin").limit(1);
    if (e0) throw e0;
    if (existentes?.length) return json({ error: "O administrador já foi criado. Entre com e-mail e senha." }, 409);

    const body = await req.json().catch(() => ({}));
    const email = String(body?.email ?? "").trim().toLowerCase();
    const nome = String(body?.nome ?? "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ error: "E-mail inválido" }, 400);
    if (!nome) return json({ error: "Informe o nome" }, 400);
    const erroSenha = validarNovaSenha(body?.senha);
    if (erroSenha) return json({ error: erroSenha }, 400);

    const { data: criado, error: e1 } = await admin.auth.admin.createUser({
      email, password: String(body.senha), email_confirm: true, user_metadata: { full_name: nome },
    });
    if (e1 || !criado.user) return json({ error: e1?.message ?? "Não foi possível criar o usuário" }, 400);
    const id = criado.user.id;
    await admin.from("profiles").upsert({ id, email, full_name: nome });
    // Confere de novo: se outra pessoa criou um admin no mesmo instante, desfaz este.
    const { data: corrida } = await admin.from("user_roles").select("id").eq("role", "admin").limit(1);
    if (corrida?.length) {
      await admin.auth.admin.deleteUser(id);
      return json({ error: "O administrador já foi criado. Entre com e-mail e senha." }, 409);
    }
    const { error: e2 } = await admin.from("user_roles").insert({ user_id: id, role: "admin" });
    if (e2) throw e2;
    return json({ success: true });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : String(err) }, 500);
  }
});
