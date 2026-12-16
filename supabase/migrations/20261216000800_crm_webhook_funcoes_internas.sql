-- Webhook "NOVO CLIENTE" do CRM apontando para a entrada-cliente do próprio CRM:
-- a chamada passa a levar o segredo interno do worker, só quando o endereço é uma função nossa.
-- Mesma função da 0073, mudando apenas os cabeçalhos do envio do webhook.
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
        INSERT INTO public.crm_activities (deal_id, person_id, type, subject, note, due_date, owner_id, source, automation_id)
        VALUES (d.id, d.person_id, coalesce(act ->> 'activity_type', 'task'),
                public.crm_render(act ->> 'subject', d.id), public.crm_render(act ->> 'note', d.id),
                public.crm_due_date(coalesce((act ->> 'due_days')::integer, 0), coalesce((act ->> 'skip_weekends')::boolean, false)),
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
        -- Guarda uma cópia do negócio como está (histórico do No Show) e segue com o original.
        INSERT INTO public.crm_deals (title, person_id, pipeline_id, stage_id, status, lost_reason, value, currency, owner_id, labels, fields, origin)
        VALUES (d.title, d.person_id, d.pipeline_id, d.stage_id, d.status, d.lost_reason, d.value, d.currency, d.owner_id, d.labels, d.fields, 'duplicado')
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
