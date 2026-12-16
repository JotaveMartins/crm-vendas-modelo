-- Teste de fumaça depois de aplicar as migrações: simula o configurador e o uso básico.
\set ON_ERROR_STOP 1
BEGIN;
INSERT INTO auth.users (id, email) VALUES ('00000000-0000-0000-0000-000000000001', 'admin@teste.com'), ('00000000-0000-0000-0000-000000000002', 'vend@teste.com');
INSERT INTO public.profiles (id, email, full_name) VALUES ('00000000-0000-0000-0000-000000000001', 'admin@teste.com', 'Admin'), ('00000000-0000-0000-0000-000000000002', 'vend@teste.com', 'Vendedor');
INSERT INTO public.user_roles (user_id, role) VALUES ('00000000-0000-0000-0000-000000000001', 'admin');
INSERT INTO public.dashboard_permissions (user_id, dashboard_key) VALUES ('00000000-0000-0000-0000-000000000002', 'vendas');
SELECT public.precisa_primeiro_admin() AS precisa_admin_depois;  -- false
-- O que o configurador grava (service_role).
INSERT INTO public.crm_pipelines (name, position, pipedrive_id) VALUES ('Inbound', 1, 3);
INSERT INTO public.crm_stages (pipeline_id, name, code, position, pipedrive_id)
SELECT p.id, s.name, s.code, s.pos, s.pd FROM public.crm_pipelines p,
  (VALUES ('Entrada', 'E', 1, 29), ('Reunião Agendada', 'RA', 2, 30)) s(name, code, pos, pd) WHERE p.pipedrive_id = 3;
INSERT INTO public.crm_fields (key, label, type, options, pipedrive_key) VALUES ('segmento', 'Segmento', 'select', ARRAY['Varejo'], repeat('a', 40));
-- Lead pela API (n8n), sem dizer funil nem etapa: cai na primeira etapa do primeiro funil.
SELECT public.crm_api_upsert_lead('{"name": "Maria", "phone": "61999990000", "fields": {"segmento": "Varejo"}}') ->> 'deal_id' AS deal;
SELECT s.code, d.fields ->> 'entrou_em_e' IS NOT NULL AS data_entrada FROM public.crm_deals d JOIN public.crm_stages s ON s.id = d.stage_id;
-- Vendedor logado move o negócio (RLS).
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-0000-0000-000000000002', true);
UPDATE public.crm_deals SET stage_id = (SELECT id FROM public.crm_stages WHERE code = 'RA');
SELECT count(*) AS negocios_visiveis, bool_and(fields ? 'entrou_em_ra') AS data_ra FROM public.crm_deal_cards;
SELECT (public.crm_report_prevendas(public.crm_today(), public.crm_today()) -> 'totais' ->> 'agendadas')::int AS agendadas_hoje;
-- Vendedor não mexe na estrutura.
DO $$ BEGIN
  INSERT INTO public.crm_pipelines (name) VALUES ('X');
  RAISE EXCEPTION 'vendedor criou funil';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok: vendedor não cria funil';
END $$;
RESET ROLE;
-- Ninguém de fora lê nada.
SET LOCAL ROLE anon;
DO $$ BEGIN
  PERFORM count(*) FROM public.crm_deals;
  RAISE EXCEPTION 'anon leu negócios';
EXCEPTION WHEN insufficient_privilege THEN RAISE NOTICE 'ok: anon sem acesso';
END $$;
SELECT public.precisa_primeiro_admin() AS anon_ve_so_isto;
RESET ROLE;
-- Automações extras: pós-venda abre negócio em outro funil; perda com motivo cria tarefa com hora.
INSERT INTO public.crm_pipelines (name, position, pipedrive_id) VALUES ('Recompra', 2, 4);
INSERT INTO public.crm_stages (pipeline_id, name, code, position, pipedrive_id)
SELECT p.id, 'Entrada', 'E2', 1, 40 FROM public.crm_pipelines p WHERE p.pipedrive_id = 4;
INSERT INTO public.crm_settings (key, value) VALUES ('automacoes_ativas', 'true') ON CONFLICT (key) DO UPDATE SET value = 'true';
INSERT INTO public.crm_automations (name, trigger, conditions, actions) VALUES
  ('Pós-venda', '{"event":"deal_updated","field":"status","to":"won"}', '[{"field":"pipeline","op":"eq","value":"Inbound"}]',
   '[{"type":"duplicate_deal","pipeline":"Recompra","status":"open","value":null,"title":"{{title}} - {{id}}","keep_fields":["segmento"],"set":{"f.canal":"Recompra"}}]'),
  ('Já possui plano', '{"event":"deal_updated","field":"status","to":"lost"}', '[{"field":"lost_reason","op":"eq","value":"Já possui plano"}]',
   '[{"type":"create_activity","subject":"Retomar contato","due_days":1,"due_time":"16:30"}]');
UPDATE public.crm_deals SET status = 'won';
SELECT d.title LIKE 'Maria - %' AS titulo_ok, p.name = 'Recompra' AS funil_ok, s.code = 'E2' AS etapa_ok, d.status = 'open' AS aberto,
  d.value = 0 AS valor_zerado, d.fields ->> 'segmento' = 'Varejo' AS campo_ok, d.fields ->> 'canal' = 'Recompra' AS canal_ok,
  d.fields ? 'entrou_em_e2' AND NOT d.fields ? 'entrou_em_ra' AS datas_ok
FROM public.crm_deals d JOIN public.crm_pipelines p ON p.id = d.pipeline_id JOIN public.crm_stages s ON s.id = d.stage_id
WHERE d.origin = 'duplicado';
UPDATE public.crm_deals SET status = 'lost', lost_reason = 'Já possui plano' WHERE origin = 'duplicado';
SELECT subject, due_time = '16:30' AS hora_ok FROM public.crm_activities WHERE source = 'automacao';
ROLLBACK;
