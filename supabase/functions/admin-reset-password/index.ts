// Admin gera uma senha provisória para um usuário. A senha volta uma única vez
// na resposta para o admin copiar; não é gravada em nenhuma tabela nem em log.
// O usuário fica marcado (app_metadata.must_change_password) e precisa trocar no próximo acesso.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { gerarSenhaProvisoria } from "../_shared/password.ts";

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
    const { data: { user: caller } } = await callerClient.auth.getUser();
    if (!caller) return json({ error: "Não autorizado" }, 401);

    const { data: callerRoles } = await callerClient.from("user_roles").select("role").eq("user_id", caller.id);
    if (!callerRoles?.some((r) => r.role === "admin")) {
      return json({ error: "Apenas admins podem gerar senha" }, 403);
    }

    const { user_id } = await req.json();
    if (typeof user_id !== "string" || !user_id) return json({ error: "Usuário inválido" }, 400);
    if (user_id === caller.id) {
      return json({ error: "Para a sua própria conta, use \"Esqueci minha senha\" na tela de login" }, 400);
    }

    const adminClient = createClient(supabaseUrl, serviceKey);
    const { data: alvo, error: getError } = await adminClient.auth.admin.getUserById(user_id);
    if (getError || !alvo?.user) return json({ error: "Usuário não encontrado" }, 404);

    const senha = gerarSenhaProvisoria();
    const { error } = await adminClient.auth.admin.updateUserById(user_id, {
      password: senha,
      app_metadata: { ...(alvo.user.app_metadata ?? {}), must_change_password: true },
    });
    if (error) return json({ error: error.message }, 400);

    return json({ success: true, password: senha });
  } catch (err) {
    return json({ error: (err as Error).message }, 500);
  }
});
