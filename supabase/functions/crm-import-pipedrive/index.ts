// Copia o Pipedrive para o CRM (estrutura, pessoas, negócios, atividades e anotações).
// Pode rodar várias vezes: atualiza pelo id do Pipedrive e, depois da primeira vez, só busca o que mudou.
// Não dispara automações nem mexe nas datas "Entrou em" (crm_import_batch roda em modo importação).
// Body opcional: { "completo": true } refaz tudo; { "so": "activities" } roda só uma parte;
// { "conferir": true } só devolve os totais do Pipedrive para comparar na virada.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
import { CAMPO_ORG, planejarEstrutura, resumoDoPlano } from "../_shared/crm-estrutura.ts";
import { labelColor, mapActivity, mapDeal, mapNote, mapPerson, matchOwners, type ImportCtx, type OptionMap, type Raw } from "../_shared/crm-pipedrive.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });
const PD = "https://api.pipedrive.com";

async function pd(path: string, token: string, tries = 0): Promise<Raw> {
  const sep = path.includes("?") ? "&" : "?";
  const res = await fetch(`${PD}${path}${sep}api_token=${token}`);
  if (res.status === 429 && tries < 5) {
    await new Promise((r) => setTimeout(r, 2000 * (tries + 1)));
    return pd(path, token, tries + 1);
  }
  if (!res.ok) throw new Error(`Pipedrive ${path.split("?")[0]}: ${res.status}`);
  const body = await res.json();
  if (body.success === false) throw new Error(`Pipedrive ${path.split("?")[0]}: ${body.error ?? "erro"}`);
  return body;
}

/** API v2 com cursor (deals, persons, activities). */
async function* v2(path: string, token: string, since: string | null) {
  let cursor: string | null = null;
  do {
    const q = new URLSearchParams({ limit: "500" });
    if (cursor) q.set("cursor", cursor);
    if (since) q.set("updated_since", since);
    const body = await pd(`/api/v2/${path}?${q}`, token);
    yield (body.data ?? []) as Raw[];
    cursor = body.additional_data?.next_cursor ?? null;
  } while (cursor);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });
  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const token = Deno.env.get("PIPEDRIVE_API_TOKEN");
  const admin = createClient(supabaseUrl, serviceKey);

  // Acesso: service role (cron) ou admin logado.
  const jwt = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return json({ error: "unauthorized" }, 401);
  if (jwt !== serviceKey) {
    const userClient = createClient(supabaseUrl, anonKey, { global: { headers: { Authorization: `Bearer ${jwt}` } } });
    const { data: u, error: uErr } = await userClient.auth.getUser();
    if (uErr || !u?.user) return json({ error: "unauthorized" }, 401);
    const { data: isAdmin } = await admin.rpc("has_role", { _user_id: u.user.id, _role: "admin" });
    if (!isAdmin) return json({ error: "forbidden" }, 403);
  }
  if (!token) return json({ error: "PIPEDRIVE_API_TOKEN não configurado" }, 500);

  const body = await req.json().catch(() => ({}));
  const completo = body?.completo === true;
  const so: string | null = typeof body?.so === "string" ? body.so : null;
  const result: Record<string, unknown> = {};

  // Configurador: { "estrutura": true } só mostra o plano; { "estrutura": true, "aplicar": true } grava
  // funis, etapas, campos, etiquetas e motivos de perda. Pode rodar de novo: atualiza pelo id do Pipedrive.
  if (body?.estrutura === true) {
    try {
      const [pipelines, stages, dealFields, users] = await Promise.all([
        pd("/v1/pipelines", token), pd("/v1/stages", token), pd("/v1/dealFields?limit=500", token), pd("/v1/users", token),
      ]);
      const { data: atuais } = await admin.from("crm_fields").select("key, pipedrive_key");
      // Funis escolhidos: os que vierem no pedido; senão, os salvos na última cópia; senão, todos.
      const todosFunis = ((pipelines.data ?? []) as Raw[]).map((p) => ({ id: Number(p.id), nome: String(p.name ?? "").trim() }));
      const { data: salvos } = await admin.from("crm_settings").select("value").eq("key", "import_funis").maybeSingle();
      const pedidos: number[] = Array.isArray(body?.funis)
        ? body.funis.map(Number).filter(Number.isFinite)
        : Array.isArray(salvos?.value) ? (salvos!.value as unknown[]).map(Number).filter(Number.isFinite) : [];
      const escolhidos = pedidos.filter((id) => todosFunis.some((f) => f.id === id));
      const plano = planejarEstrutura(
        {
          pipelines: ((pipelines.data ?? []) as Raw[]).filter((p) => !escolhidos.length || escolhidos.includes(Number(p.id))),
          stages: stages.data ?? [], dealFields: dealFields.data ?? [], users: users.data ?? [],
        },
        atuais ?? [],
      );
      const usuarios = ((users.data ?? []) as Raw[]).filter((u) => u.active_flag !== false).map((u) => ({ nome: u.name, email: u.email }));
      const escolhaFunis = { todos: todosFunis, escolhidos: escolhidos.length ? escolhidos : todosFunis.map((f) => f.id) };
      if (body?.aplicar !== true) return json({ success: true, aplicado: false, resumo: resumoDoPlano(plano), usuarios, funis: escolhaFunis, plano });

      const ok = (r: { error: { message: string } | null }, o: string) => { if (r.error) throw new Error(`${o}: ${r.error.message}`); };
      ok(await admin.from("crm_pipelines").upsert(plano.pipelines, { onConflict: "pipedrive_id" }), "funis");
      const { data: funis } = await admin.from("crm_pipelines").select("id, pipedrive_id").not("pipedrive_id", "is", null);
      const funilId = new Map((funis ?? []).map((f) => [f.pipedrive_id, f.id]));
      ok(await admin.from("crm_stages").upsert(plano.stages.map(({ pipeline_pipedrive_id, ...s }) => ({
        ...s, pipeline_id: funilId.get(pipeline_pipedrive_id),
      })), { onConflict: "pipedrive_id" }), "etapas");
      ok(await admin.from("crm_fields").upsert(plano.fields.map(({ pipedrive_type: _t, ...f }) => f), { onConflict: "key" }), "campos");
      if (plano.labels.length) ok(await admin.from("crm_labels").upsert(plano.labels, { onConflict: "name" }), "etiquetas");
      if (plano.lost_reasons.length) {
        ok(await admin.from("crm_lost_reasons").upsert(plano.lost_reasons.map((name, i) => ({ name, position: i + 1 })), { onConflict: "name" }), "motivos de perda");
      }
      // Endereço das funções deste projeto (usado pelo worker e pelos webhooks internos).
      ok(await admin.from("crm_secrets").update({ value: `${supabaseUrl}/functions/v1`, updated_at: new Date().toISOString() })
        .eq("key", "functions_url").eq("value", ""), "endereço das funções");
      // A importação só traz negócios das etapas copiadas; guardamos a escolha para as próximas rodadas.
      ok(await admin.from("crm_settings").upsert({ key: "import_funis", value: escolhidos, updated_at: new Date().toISOString() }), "funis escolhidos");
      return json({ success: true, aplicado: true, resumo: resumoDoPlano(plano), usuarios, funis: escolhaFunis });
    } catch (e) {
      return json({ success: false, error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }

  // Conferência para a virada: só lê totais do Pipedrive, não grava nada.
  if (body?.conferir === true) {
    try {
      const count = async (q: Record<string, string>) =>
        Number((await pd(`/v1/deals/summary?${new URLSearchParams(q)}`, token)).data?.total_count ?? 0);
      const { data: stages } = await admin.from("crm_stages").select("id, pipedrive_id").not("pipedrive_id", "is", null);
      const abertos: Record<string, number> = {};
      for (const s of stages ?? []) abertos[s.id] = await count({ status: "open", stage_id: String(s.pipedrive_id) });
      return json({ success: true, abertos_por_etapa: abertos, ganhos: await count({ status: "won" }), perdidos: await count({ status: "lost" }) });
    } catch (e) {
      return json({ success: false, error: e instanceof Error ? e.message : String(e) }, 500);
    }
  }

  try {
    // Contexto: campos, opções, etiquetas e donos.
    const [{ data: fields }, { data: profiles }, { data: cursorRow }] = await Promise.all([
      admin.from("crm_fields").select("key, type, pipedrive_key, options"),
      admin.from("profiles").select("id, full_name, email"),
      admin.from("crm_settings").select("value").eq("key", "import_cursor").maybeSingle(),
    ]);
    const dealFields = (await pd("/v1/dealFields?limit=500", token)).data as Raw[];
    const options: OptionMap = {};
    const labels: Record<string, string> = {};
    const labelColors: Record<string, string> = {};
    for (const f of dealFields) {
      if (Array.isArray(f.options)) options[f.key] = Object.fromEntries(f.options.map((o: Raw) => [String(o.id), String(o.label)]));
      if (f.key === "label") for (const o of (f.options ?? []) as Raw[]) { labels[String(o.id)] = String(o.label); labelColors[String(o.label)] = labelColor(o.color); }
    }
    // Opções novas criadas no Pipedrive entram no campo do CRM.
    for (const def of fields ?? []) {
      const pdOpts = def.pipedrive_key ? Object.values(options[def.pipedrive_key] ?? {}) : [];
      const missing = pdOpts.filter((o) => !(def.options ?? []).includes(o));
      if (missing.length) await admin.from("crm_fields").update({ options: [...(def.options ?? []), ...missing] }).eq("key", def.key);
    }
    // Etiquetas novas entram e as cores acompanham as do Pipedrive.
    const existing = ((await admin.from("crm_labels").select("name, color")).data ?? []) as { name: string; color: string }[];
    const existingLabels = new Set(existing.map((l) => l.name));
    const newLabels = Object.values(labels).filter((l) => !existingLabels.has(l));
    if (newLabels.length) await admin.from("crm_labels").insert(newLabels.map((name, i) => ({ name, color: labelColors[name] ?? "gray", position: 100 + i })));
    for (const l of existing) {
      if (labelColors[l.name] && labelColors[l.name] !== l.color) await admin.from("crm_labels").update({ color: labelColors[l.name] }).eq("name", l.name);
    }

    const users = ((await pd("/v1/users", token)).data ?? []) as { id: number; name: string; email?: string | null }[];
    const ctx: ImportCtx = { fields: fields ?? [], options, labels, owners: matchOwners(users, profiles ?? []) };
    result.donos = Object.keys(ctx.owners).length;

    const cursors: Record<string, string> = completo ? {} : ((cursorRow?.value as Record<string, string>) ?? {});
    const saveCursor = async (kind: string, at: string) => {
      cursors[kind] = at;
      const { data: cur } = await admin.from("crm_settings").select("value").eq("key", "import_cursor").maybeSingle();
      await admin.from("crm_settings").upsert({ key: "import_cursor", value: { ...((cur?.value as object) ?? {}), [kind]: at }, updated_at: new Date().toISOString() });
    };
    const send = async (kind: string, rows: unknown[]) => {
      for (let i = 0; i < rows.length; i += 250) {
        const { error } = await admin.rpc("crm_import_batch", { _kind: kind, _rows: rows.slice(i, i + 250) });
        if (error) throw new Error(`${kind}: ${error.message}`);
      }
    };
    const run = async (kind: string, fn: (since: string | null) => Promise<number>) => {
      if (so && so !== kind) return;
      const startedAt = new Date().toISOString().replace(/\.\d+Z$/, "Z");
      result[kind] = await fn(cursors[kind] ?? null);
      await saveCursor(kind, startedAt);
    };

    await run("people", async (since) => {
      let n = 0;
      for await (const page of v2("persons", token, since)) { await send("people", page.map(mapPerson)); n += page.length; }
      return n;
    });
    // Nome da organização vai para o campo "Empresa", se ele existir.
    const campoEmpresa = (fields ?? []).find((f) => f.pipedrive_key === CAMPO_ORG)?.key ?? null;
    const empresas = new Map<number, string>();
    const comEmpresa = (d: Raw) => {
      const r = mapDeal(d, ctx);
      const orgId = Number(typeof d.org_id === "object" && d.org_id ? d.org_id.value ?? d.org_id.id : d.org_id);
      const nome = campoEmpresa ? empresas.get(orgId) : undefined;
      return nome ? { ...r, fields: { ...r.fields, [campoEmpresa!]: nome } } : r;
    };
    await run("deals", async (since) => {
      if (campoEmpresa) {
        for await (const page of v2("organizations", token, null)) {
          for (const o of page) if (o.name) empresas.set(Number(o.id), String(o.name).trim());
        }
      }
      let n = 0;
      for await (const page of v2("deals", token, since)) { await send("deals", page.map(comEmpresa)); n += page.length; }
      return n;
    });
    await run("activities", async (since) => {
      let n = 0;
      for await (const page of v2("activities", token, since)) { await send("activities", page.map((a) => mapActivity(a, ctx))); n += page.length; }
      return n;
    });
    await run("notes", async (since) => {
      let n = 0;
      for (let start = 0; ; start += 500) {
        const q = new URLSearchParams({ start: String(start), limit: "500", sort: "id ASC" });
        // A v1 de notas espera RFC3339 (2026-12-15T17:58:11Z); com espaço o Pipedrive recusa.
        if (since) q.set("updated_since", since);
        const page = await pd(`/v1/notes?${q}`, token);
        const rows = (page.data ?? []) as Raw[];
        await send("notes", rows.map(mapNote));
        n += rows.length;
        if (!page.additional_data?.pagination?.more_items_in_collection) break;
      }
      return n;
    });
    // Motivos de perda usados nos negócios que ainda não estão na lista entram no fim.
    const { data: motivos } = await admin.from("crm_lost_reasons").select("name");
    const conhecidos = new Set((motivos ?? []).map((m) => m.name));
    const { data: usados } = await admin.from("crm_deals").select("lost_reason").eq("status", "lost").not("lost_reason", "is", null).limit(5000);
    const faltam = [...new Set((usados ?? []).map((d) => String(d.lost_reason).trim()).filter((m) => m && !conhecidos.has(m)))];
    if (faltam.length) await admin.from("crm_lost_reasons").insert(faltam.map((name, i) => ({ name, position: 1000 + i })));
    return json({ success: true, ...result });
  } catch (e) {
    console.error("crm-import-pipedrive", e);
    return json({ success: false, error: e instanceof Error ? e.message : String(e), ...result }, 500);
  }
});
