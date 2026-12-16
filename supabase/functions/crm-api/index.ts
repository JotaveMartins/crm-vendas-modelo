// API do CRM de vendas para o n8n (substitui os nós do Pipedrive na virada).
// Autenticação: cabeçalho x-api-key com o segredo CRM_VENDAS_API_KEY (credencial Header Auth no n8n).
// POST {action, ...}:
//   lead          {name, phone, email, instagram, title, pipeline_id, stage, owner_email, fields, labels, note, value, dedupe}
//   note          {deal_id | phone | email, content, pinned}
//   find_deal     {id | phone | email}
//   deals         {status, stage, pipeline_id, updated_since, created_since, created_until, limit}
//   notes         {deal_id, limit}
//   activities    {from, to, done, type, deal_id, source, created_since, limit}
//   update_deal   {deal_id, stage, status, lost_reason, value, fields, labels_add, labels_remove}
//   add_activity  {deal_id, type, subject, due_date, due_time, duration_min, note, done, owner_email}
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2";
import { safeEqual } from "../_shared/crm-integracoes.ts";

const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { "Content-Type": "application/json" } });
type Body = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const DATE = /^\d{4}-\d{2}-\d{2}$/;

async function findDeal(db: SupabaseClient, b: Body): Promise<number | null> {
  if (b.deal_id || b.id) return Number(b.deal_id ?? b.id) || null;
  const { data: pid } = await db.rpc("crm_find_person", { _phone: b.phone ?? null, _email: b.email ?? null });
  if (!pid) return null;
  const { data } = await db.from("crm_deals").select("id, status").eq("person_id", pid).is("deleted_at", null)
    .order("updated_at", { ascending: false }).limit(10);
  const rows = data ?? [];
  return (rows.find((d) => d.status === "open") ?? rows[0])?.id ?? null;
}

async function userByEmail(db: SupabaseClient, email?: string) {
  if (!email) return null;
  const { data } = await db.from("profiles").select("id, email").ilike("email", email).maybeSingle();
  return data?.id ?? null;
}

async function mapFields(db: SupabaseClient, input: Body | undefined) {
  if (!input || typeof input !== "object") return {};
  const { data: fields } = await db.from("crm_fields").select("key, label, pipedrive_key");
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(input)) {
    const f = (fields ?? []).find((x) => x.key === k || x.pipedrive_key === k || x.label.toLowerCase() === k.toLowerCase());
    if (f) out[f.key] = v;
  }
  return out;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Método não permitido" }, 405);
  const key = Deno.env.get("CRM_VENDAS_API_KEY") ?? "";
  if (key.length < 24 || !safeEqual(req.headers.get("x-api-key") ?? "", key)) return json({ error: "Não autorizado" }, 401);
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  let b: Body;
  try { b = await req.json(); } catch { return json({ error: "JSON inválido" }, 400); }

  try {
    switch (b.action) {
      case "lead": {
        const { data, error } = await db.rpc("crm_api_upsert_lead", { _p: b });
        if (error) throw error;
        return json(data);
      }
      case "note": {
        const deal = await findDeal(db, b);
        if (!deal) return json({ error: "Negócio não encontrado" }, 404);
        if (!String(b.content ?? "").trim()) return json({ error: "Nota vazia" }, 400);
        const { data, error } = await db.from("crm_notes").insert({ deal_id: deal, content: String(b.content), pinned: b.pinned === true }).select("id").single();
        if (error) throw error;
        return json({ deal_id: deal, note_id: data.id });
      }
      case "find_deal": {
        const deal = await findDeal(db, b);
        if (!deal) return json({ deal: null });
        const { data } = await db.from("crm_deal_cards").select("*").eq("id", deal).maybeSingle();
        const { data: st } = data ? await db.from("crm_stages").select("code, name").eq("id", data.stage_id).maybeSingle() : { data: null };
        return json({ deal: data ? { ...data, stage_code: st?.code, stage_name: st?.name } : null });
      }
      case "deals": {
        let q = db.from("crm_deal_cards").select("*").order("updated_at", { ascending: false }).limit(Math.min(Number(b.limit) || 200, 1000));
        if (b.status) q = q.eq("status", b.status);
        if (b.pipeline_id) q = q.eq("pipeline_id", b.pipeline_id);
        if (b.updated_since) q = q.gte("updated_at", b.updated_since);
        if (b.created_since) q = q.gte("created_at", String(b.created_since));
        if (b.created_until) q = q.lt("created_at", String(b.created_until));
        if (b.stage) {
          const { data: st } = await db.from("crm_stages").select("id").eq("code", b.stage);
          q = q.in("stage_id", (st ?? []).map((s) => s.id));
        }
        const { data, error } = await q;
        if (error) throw error;
        return json({ deals: data });
      }
      case "notes": {
        const id = Number(b.deal_id);
        if (!id) return json({ error: "Informe deal_id" }, 400);
        const { data, error } = await db.from("crm_notes").select("id, deal_id, content, pinned, created_at")
          .eq("deal_id", id).is("deleted_at", null).order("created_at", { ascending: false }).limit(Math.min(Number(b.limit) || 100, 500));
        if (error) throw error;
        return json({ notes: data });
      }
      case "activities": {
        let q = db.from("crm_activities").select("*, deal:crm_deals(id, title, stage_id, status), person:crm_people(name, phone, email)")
          .is("deleted_at", null).order("due_date").order("due_time").limit(Math.min(Number(b.limit) || 500, 1000));
        if (DATE.test(String(b.from ?? ""))) q = q.gte("due_date", b.from);
        if (DATE.test(String(b.to ?? ""))) q = q.lte("due_date", b.to);
        if (typeof b.done === "boolean") q = q.eq("done", b.done);
        if (b.type) q = q.eq("type", b.type);
        if (b.deal_id) q = q.eq("deal_id", b.deal_id);
        if (b.source) q = q.eq("source", String(b.source));
        if (b.created_since) q = q.gte("created_at", String(b.created_since));
        const { data, error } = await q;
        if (error) throw error;
        return json({ activities: data });
      }
      case "update_deal": {
        const id = Number(b.deal_id);
        const { data: d } = await db.from("crm_deals").select("*").eq("id", id).maybeSingle();
        if (!d) return json({ error: "Negócio não encontrado" }, 404);
        const patch: Body = {};
        if (b.stage) {
          const { data: st } = await db.from("crm_stages").select("id").eq("pipeline_id", d.pipeline_id).eq("code", b.stage).maybeSingle();
          if (!st) return json({ error: "Etapa não encontrada" }, 400);
          patch.stage_id = st.id;
        }
        if (["open", "won", "lost"].includes(b.status)) patch.status = b.status;
        if (b.lost_reason) patch.lost_reason = b.lost_reason;
        if (b.value !== undefined) patch.value = Number(b.value) || 0;
        if (b.fields) patch.fields = { ...d.fields, ...(await mapFields(db, b.fields)) };
        if (b.labels_add || b.labels_remove) {
          const set = new Set<string>(d.labels ?? []);
          for (const l of b.labels_add ?? []) set.add(l);
          for (const l of b.labels_remove ?? []) set.delete(l);
          patch.labels = [...set];
        }
        const { error } = await db.from("crm_deals").update(patch).eq("id", id);
        if (error) throw error;
        return json({ ok: true, deal_id: id });
      }
      case "add_activity": {
        const deal = await findDeal(db, b);
        if (!deal) return json({ error: "Negócio não encontrado" }, 404);
        const types = ["call", "meeting", "task", "deadline", "email", "lunch", "whatsapp"];
        const { data, error } = await db.from("crm_activities").insert({
          deal_id: deal,
          type: types.includes(b.type) ? b.type : "task",
          subject: String(b.subject ?? "Atividade"),
          note: b.note ?? null,
          due_date: DATE.test(String(b.due_date ?? "")) ? b.due_date : null,
          due_time: b.due_time ?? null,
          duration_min: b.duration_min ?? null,
          done: !!b.done,
          owner_id: await userByEmail(db, b.owner_email),
          source: "api",
        }).select("id").single();
        if (error) throw error;
        return json({ deal_id: deal, activity_id: data.id });
      }
      default:
        return json({ error: "Ação desconhecida" }, 400);
    }
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e) }, 400);
  }
});
