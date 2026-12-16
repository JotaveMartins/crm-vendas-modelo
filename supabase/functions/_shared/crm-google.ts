// Acesso à agenda Google de um usuário do CRM (renova o token quando vence). Só roda no servidor.
import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

export async function googleToken(db: SupabaseClient, userId: string): Promise<{ token: string; calendar: string } | null> {
  const { data: acc } = await db.from("crm_google_accounts").select("*").eq("user_id", userId).maybeSingle();
  if (!acc) return null;
  if (acc.access_token && acc.expires_at && Date.parse(acc.expires_at) > Date.now() + 60_000) {
    return { token: acc.access_token, calendar: acc.calendar_id || "primary" };
  }
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: Deno.env.get("GOOGLE_CLIENT_ID") ?? "",
      client_secret: Deno.env.get("GOOGLE_CLIENT_SECRET") ?? "",
      refresh_token: acc.refresh_token,
      grant_type: "refresh_token",
    }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) {
    const msg = body.error === "invalid_grant" ? "Acesso à agenda expirou: conecte a agenda de novo." : `Google: ${body.error ?? res.status}`;
    await db.from("crm_google_accounts").update({ last_error: msg }).eq("user_id", userId);
    throw new Error(msg);
  }
  await db.from("crm_google_accounts").update({
    access_token: body.access_token,
    expires_at: new Date(Date.now() + (body.expires_in ?? 3600) * 1000).toISOString(),
    last_error: null,
  }).eq("user_id", userId);
  return { token: body.access_token, calendar: acc.calendar_id || "primary" };
}
