-- Automações: recursos que o Pipedrive de clientes usa e o motor ainda não tinha.
-- 1) Condição e modelo de texto com "lost_reason" (motivo de perda).
-- 1b) Operador "starts_with" (começa com), para assuntos como "1º Tentativa" sem pegar "11º".
-- 2) create_activity aceita "due_time" (ex.: "16:30") e "due_months" (ex.: 1 = daqui a 1 mês, como o Pipedrive).
-- 3) duplicate_deal aceita funil, etapa, título, status, valor e campos da cópia
--    (pós-venda que abre negócio em outro funil, "criar nova venda" etc.). Sem opções, segue igual.
-- Avalia uma condição {field, op, value}. "activity.*" lê a atividade que disparou a regra.
CREATE OR REPLACE FUNCTION public.crm_check(_cond jsonb, _deal_id bigint, _activity_id bigint)
RETURNS boolean LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  ref text := _cond ->> 'field';
  op text := coalesce(_cond ->> 'op', 'eq');
  want jsonb := _cond -> 'value';
  v jsonb;
  t text;
  w text := public.crm_json_text(want);
BEGIN
  IF ref LIKE 'activity.%' THEN
    SELECT to_jsonb(a) -> substr(ref, 10) INTO v FROM public.crm_activities a WHERE a.id = _activity_id;
  ELSE
    v := public.crm_deal_ref(_deal_id, ref);
  END IF;
  t := public.crm_json_text(v);
  CASE op
    WHEN 'set' THEN RETURN coalesce(t, '') <> '';
    WHEN 'not_set' THEN RETURN coalesce(t, '') = '';
    WHEN 'eq' THEN
      IF jsonb_typeof(v) = 'array' THEN RETURN v ? w; END IF;
      RETURN t IS NOT NULL AND t = w;
    WHEN 'neq' THEN
      IF jsonb_typeof(v) = 'array' THEN RETURN NOT (v ? w); END IF;
      RETURN t IS NULL OR t <> w;
    WHEN 'contains' THEN
      IF jsonb_typeof(v) = 'array' THEN RETURN v ? w; END IF;
      RETURN t IS NOT NULL AND position(lower(w) IN lower(t)) > 0;
    WHEN 'not_contains' THEN
      IF jsonb_typeof(v) = 'array' THEN RETURN NOT (v ? w); END IF;
      RETURN t IS NULL OR position(lower(w) IN lower(t)) = 0;
    WHEN 'starts_with' THEN
      RETURN t IS NOT NULL AND left(lower(t), length(w)) = lower(w);
    WHEN 'in' THEN
      RETURN t IS NOT NULL AND EXISTS (SELECT 1 FROM jsonb_array_elements_text(want) x WHERE x = t);
    WHEN 'not_in' THEN
      RETURN t IS NULL OR NOT EXISTS (SELECT 1 FROM jsonb_array_elements_text(want) x WHERE x = t);
    ELSE RETURN false;
  END CASE;
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_deal_ref(_deal_id bigint, _ref text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  d public.crm_deals;
  r jsonb;
BEGIN
  SELECT * INTO d FROM public.crm_deals WHERE id = _deal_id;
  IF NOT FOUND THEN RETURN NULL; END IF;
  IF _ref LIKE 'f.%' THEN RETURN d.fields -> substr(_ref, 3); END IF;
  CASE _ref
    WHEN 'stage' THEN SELECT to_jsonb(s.code) INTO r FROM public.crm_stages s WHERE s.id = d.stage_id;
    WHEN 'stage_name' THEN SELECT to_jsonb(s.name) INTO r FROM public.crm_stages s WHERE s.id = d.stage_id;
    WHEN 'pipeline' THEN SELECT to_jsonb(p.name) INTO r FROM public.crm_pipelines p WHERE p.id = d.pipeline_id;
    WHEN 'status' THEN r := to_jsonb(d.status);
    WHEN 'lost_reason' THEN r := to_jsonb(d.lost_reason);
    WHEN 'labels' THEN r := to_jsonb(d.labels);
    WHEN 'title' THEN r := to_jsonb(d.title);
    WHEN 'value' THEN r := to_jsonb(d.value);
    WHEN 'id' THEN r := to_jsonb(d.id);
    WHEN 'owner' THEN SELECT to_jsonb(p.full_name) INTO r FROM public.profiles p WHERE p.id = d.owner_id;
    WHEN 'person.name' THEN SELECT to_jsonb(p.name) INTO r FROM public.crm_people p WHERE p.id = d.person_id;
    WHEN 'person.first_name' THEN SELECT to_jsonb(initcap(lower(split_part(trim(p.name), ' ', 1)))) INTO r FROM public.crm_people p WHERE p.id = d.person_id;
    WHEN 'person.phone' THEN SELECT to_jsonb(p.phone) INTO r FROM public.crm_people p WHERE p.id = d.person_id;
    WHEN 'person.email' THEN SELECT to_jsonb(p.email) INTO r FROM public.crm_people p WHERE p.id = d.person_id;
    ELSE r := NULL;
  END CASE;
  RETURN r;
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_run_actions(_automation_id uuid, _deal_id bigint, _activity_id bigint, _start integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  aut public.crm_automations;
  d public.crm_deals;
  act jsonb;
  i integer;
  n integer;
  kv record;
  newfields jsonb;
  owner uuid;
  url text;
  payload jsonb;
  new_id bigint;
  headers jsonb;
  own_url text;
  own_secret text;
  alvo_pipeline integer;
  alvo_stage bigint;
  copia_fields jsonb;
BEGIN
  SELECT * INTO aut FROM public.crm_automations WHERE id = _automation_id;
  IF NOT FOUND THEN RETURN; END IF;
  n := jsonb_array_length(aut.actions);
  i := _start;
  WHILE i < n LOOP
    act := aut.actions -> i;
    SELECT * INTO d FROM public.crm_deals WHERE id = _deal_id;
    IF NOT FOUND THEN RETURN; END IF;
    CASE act ->> 'type'
      WHEN 'wait' THEN
        INSERT INTO public.crm_automation_jobs (automation_id, deal_id, activity_id, step, recheck, run_at)
        VALUES (_automation_id, _deal_id, _activity_id, i + 1, coalesce(act -> 'recheck', '[]'::jsonb),
                now() + make_interval(mins => coalesce((act ->> 'minutes')::integer, 0)));
        RETURN;
      WHEN 'create_activity' THEN
        owner := d.owner_id;
        IF act ->> 'owner' = 'activity' AND _activity_id IS NOT NULL THEN
          SELECT coalesce(a.owner_id, d.owner_id) INTO owner FROM public.crm_activities a WHERE a.id = _activity_id;
        END IF;
        INSERT INTO public.crm_activities (deal_id, person_id, type, subject, note, due_date, due_time, owner_id, source, automation_id)
        VALUES (d.id, d.person_id, coalesce(act ->> 'activity_type', 'task'),
                public.crm_render(act ->> 'subject', d.id), public.crm_render(act ->> 'note', d.id),
                public.crm_due_date(coalesce((act ->> 'due_days')::integer, 0), coalesce((act ->> 'skip_weekends')::boolean, false),
                  CASE WHEN coalesce((act ->> 'due_months')::integer, 0) > 0
                    THEN (public.crm_today() + make_interval(months => (act ->> 'due_months')::integer))::date END),
                nullif(act ->> 'due_time', '')::time,
                owner, 'automacao', _automation_id);
      WHEN 'update_deal' THEN
        newfields := d.fields;
        FOR kv IN SELECT * FROM jsonb_each(coalesce(act -> 'set', '{}'::jsonb)) LOOP
          IF kv.key LIKE 'f.%' THEN
            IF kv.value IS NULL OR jsonb_typeof(kv.value) = 'null' THEN
              newfields := newfields - substr(kv.key, 3);
            ELSIF kv.value = '"$today"'::jsonb THEN
              newfields := jsonb_set(newfields, ARRAY[substr(kv.key, 3)], to_jsonb(public.crm_today()::text));
            ELSE
              newfields := jsonb_set(newfields, ARRAY[substr(kv.key, 3)], kv.value);
            END IF;
          END IF;
        END LOOP;
        UPDATE public.crm_deals SET
          fields = newfields,
          stage_id = coalesce(public.crm_stage_by_code(d.pipeline_id, act -> 'set' ->> 'stage'), stage_id),
          status = coalesce(act -> 'set' ->> 'status', status),
          title = coalesce(public.crm_render(act -> 'set' ->> 'title', d.id), title)
        WHERE id = d.id;
      WHEN 'add_label' THEN
        UPDATE public.crm_deals SET labels = array_append(labels, act ->> 'label')
        WHERE id = d.id AND NOT (act ->> 'label' = ANY (labels));
      WHEN 'remove_label' THEN
        UPDATE public.crm_deals SET labels = array_remove(labels, act ->> 'label') WHERE id = d.id;
      WHEN 'add_note' THEN
        INSERT INTO public.crm_notes (deal_id, person_id, content)
        SELECT d.id, d.person_id, x FROM (SELECT public.crm_render(act ->> 'text', d.id) AS x) s WHERE coalesce(x, '') <> '';
      WHEN 'duplicate_deal' THEN
        -- Sem opções: guarda uma cópia do negócio como está (histórico do No Show) e segue com o original.
        -- Opções: "pipeline" (nome do funil), "stage" (código da etapa; padrão: primeira etapa do funil),
        -- "title" (modelo, ex.: "{{title}} - Cópia"), "status", "value" (null zera), "keep_fields" (lista de
        -- campos que vão para a cópia; sem ela vão todos) e "set" (campos f.* com valor fixo na cópia).
        alvo_pipeline := d.pipeline_id;
        IF coalesce(act ->> 'pipeline', '') <> '' THEN
          SELECT p.id INTO alvo_pipeline FROM public.crm_pipelines p WHERE lower(p.name) = lower(act ->> 'pipeline') ORDER BY p.position LIMIT 1;
          IF alvo_pipeline IS NULL THEN RAISE EXCEPTION 'Funil % não encontrado', act ->> 'pipeline'; END IF;
        END IF;
        alvo_stage := CASE WHEN alvo_pipeline = d.pipeline_id AND NOT act ? 'stage' THEN d.stage_id END;
        IF alvo_stage IS NULL THEN
          alvo_stage := public.crm_stage_by_code(alvo_pipeline, act ->> 'stage');
          IF alvo_stage IS NULL THEN
            SELECT s.id INTO alvo_stage FROM public.crm_stages s WHERE s.pipeline_id = alvo_pipeline ORDER BY s.position, s.id LIMIT 1;
          END IF;
        END IF;
        copia_fields := d.fields;
        IF act ? 'keep_fields' THEN
          SELECT coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) INTO copia_fields
          FROM jsonb_each(d.fields) e WHERE e.key IN (SELECT jsonb_array_elements_text(act -> 'keep_fields'));
        END IF;
        FOR kv IN SELECT * FROM jsonb_each(coalesce(act -> 'set', '{}'::jsonb)) LOOP
          IF kv.key LIKE 'f.%' THEN
            IF jsonb_typeof(kv.value) = 'null' THEN copia_fields := copia_fields - substr(kv.key, 3);
            ELSE copia_fields := jsonb_set(copia_fields, ARRAY[substr(kv.key, 3)], kv.value); END IF;
          END IF;
        END LOOP;
        -- Datas "Entrou em" são da vida do original; a cópia recebe as suas pelo gatilho.
        IF act ? 'pipeline' OR act ? 'stage' OR act ? 'status' THEN
          SELECT coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) INTO copia_fields
          FROM jsonb_each(copia_fields) e WHERE e.key NOT LIKE 'entrou_em_%';
        END IF;
        INSERT INTO public.crm_deals (title, person_id, pipeline_id, stage_id, status, lost_reason, value, currency, owner_id, labels, fields, origin)
        VALUES (coalesce(public.crm_render(act ->> 'title', d.id), d.title), d.person_id, alvo_pipeline, alvo_stage,
                coalesce(act ->> 'status', d.status),
                CASE WHEN coalesce(act ->> 'status', d.status) = 'lost' THEN d.lost_reason END,
                CASE WHEN act ? 'value' THEN coalesce((act ->> 'value')::numeric, 0) ELSE d.value END,
                d.currency, d.owner_id, d.labels, copia_fields, 'duplicado')
        RETURNING id INTO new_id;
        INSERT INTO public.crm_deal_events (deal_id, kind, to_value) VALUES (new_id, 'duplicado', d.id::text);
      WHEN 'webhook' THEN
        url := public.crm_json_text(public.crm_setting(act ->> 'setting'));
        payload := '{}'::jsonb;
        FOR kv IN SELECT * FROM jsonb_each_text(coalesce(act -> 'payload', '{}'::jsonb)) LOOP
          payload := payload || jsonb_build_object(kv.key, public.crm_render(kv.value, d.id));
        END LOOP;
        payload := payload || jsonb_build_object('deal_id', d.id);
        IF coalesce(url, '') = '' THEN
          INSERT INTO public.crm_outbox (channel, deal_id, automation_id, payload, status, error)
          VALUES ('webhook', d.id, _automation_id, jsonb_build_object('setting', act ->> 'setting', 'body', payload), 'ignorado', 'URL do webhook não configurada');
        ELSIF to_regnamespace('net') IS NULL THEN
          INSERT INTO public.crm_outbox (channel, deal_id, automation_id, payload, status, error)
          VALUES ('webhook', d.id, _automation_id, jsonb_build_object('url', url, 'body', payload), 'erro', 'pg_net indisponível');
        ELSE
          -- Funções do próprio CRM (ex.: entrada-cliente) recebem o segredo interno do worker.
          -- Endereços de fora (n8n) nunca recebem esse segredo.
          headers := '{"Content-Type":"application/json"}'::jsonb;
          SELECT value INTO own_url FROM public.crm_secrets WHERE key = 'functions_url';
          IF own_url IS NOT NULL AND left(url, length(own_url) + 1) = own_url || '/' THEN
            SELECT value INTO own_secret FROM public.crm_secrets WHERE key = 'worker_secret';
            IF own_secret IS NOT NULL THEN headers := headers || jsonb_build_object('x-crm-worker-secret', own_secret); END IF;
          END IF;
          EXECUTE 'SELECT net.http_post(url := $1, body := $2, headers := $3)' USING url, payload, headers;
          INSERT INTO public.crm_outbox (channel, deal_id, automation_id, payload, status, sent_at)
          VALUES ('webhook', d.id, _automation_id, jsonb_build_object('url', url, 'body', payload), 'enviado', now());
        END IF;
      WHEN 'whatsapp_template' THEN
        -- Fica na fila até o número oficial estar ligado ao CRM.
        INSERT INTO public.crm_outbox (channel, deal_id, automation_id, payload)
        VALUES ('whatsapp_template', d.id, _automation_id, jsonb_build_object(
          'template', act ->> 'template', 'template_id', act ->> 'template_id', 'phone_number_id', act ->> 'phone_number_id',
          'to', public.crm_json_text(public.crm_deal_ref(d.id, 'person.phone')),
          'variables', (SELECT coalesce(jsonb_agg(public.crm_render(x, d.id)), '[]'::jsonb) FROM jsonb_array_elements_text(coalesce(act -> 'variables', '[]'::jsonb)) x)));
      ELSE
        NULL;
    END CASE;
    i := i + 1;
  END LOOP;
END;
$$;
