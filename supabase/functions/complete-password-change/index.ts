// O próprio usuário define a nova senha (primeiro acesso com senha provisória
// ou link de "Esqueci minha senha"). Troca a senha e tira a marca de troca obrigatória.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { validarNovaSenha } from "../_shared/password.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("authorization");
    if (!authHeader) return json({ error: "Não autorizado" }, 401);

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const callerClient = createClient(supabaseUrl, supabaseKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user } } = await callerClient.auth.getUser();
    if (!user) return json({ error: "Sessão expirada. Entre de novo ou peça um novo link." }, 401);

    const { password } = await req.json();
    const problema = validarNovaSenha(password);
    if (problema) return json({ error: problema }, 400);

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { must_change_password: _antiga, ...resto } = (user.app_metadata ?? {}) as Record<string, unknown>;
    const { error } = await adminClient.auth.admin.updateUserById(user.id, {
      password,
      app_metadata: { ...resto, must_change_password: false },
    });
    if (error) return json({ error: error.message }, 400);

    return json({ success: true });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
