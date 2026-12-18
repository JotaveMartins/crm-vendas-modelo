-- CRM de vendas: Google Agenda, Agendador, ligações API4com, envio de WhatsApp oficial e API para o n8n.
-- Tudo nasce desligado: google_agenda_ativa = false e whatsapp_envio_ativo = false.
INSERT INTO public.crm_settings (key, value) VALUES
  ('google_agenda_ativa', 'false'),
  ('whatsapp_envio_ativo', 'false'),
  ('whatsapp_numeros', '{}'),
  ('whatsapp_midias', '{}'),
  ('app_url', '""')
ON CONFLICT (key) DO NOTHING;
-- Segredos internos (só o servidor lê): chave que o cron usa para chamar o crm-worker e o endereço das funções.
CREATE TABLE IF NOT EXISTS public.crm_secrets (
  key text PRIMARY KEY,
  value text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.crm_secrets (key, value) VALUES
  ('worker_secret', md5(gen_random_uuid()::text || clock_timestamp()::text) || md5(gen_random_uuid()::text)),
  ('functions_url', '')
ON CONFLICT (key) DO NOTHING;
-- Preferências de cada vendedor (ramal da API4com).
CREATE TABLE IF NOT EXISTS public.crm_user_settings (
  user_id uuid PRIMARY KEY,
  api4com_extension text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Agenda Google conectada por usuário. Tokens só no servidor (sem política para usuários).
CREATE TABLE IF NOT EXISTS public.crm_google_accounts (
  user_id uuid PRIMARY KEY,
  email text,
  refresh_token text NOT NULL,
  access_token text,
  expires_at timestamptz,
  scope text,
  calendar_id text NOT NULL DEFAULT 'primary',
  connected_at timestamptz NOT NULL DEFAULT now(),
  last_error text
);
-- Agendador público (substitui o Agendador do Pipedrive).
CREATE TABLE IF NOT EXISTS public.crm_schedulers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9-]{3,60}$'),
  title text NOT NULL,
  description text,
  meeting_subject text NOT NULL,
  duration_min integer NOT NULL DEFAULT 30 CHECK (duration_min BETWEEN 10 AND 240),
  slot_step_min integer NOT NULL DEFAULT 30 CHECK (slot_step_min BETWEEN 5 AND 240),
  buffer_min integer NOT NULL DEFAULT 0 CHECK (buffer_min BETWEEN 0 AND 120),
  min_notice_hours integer NOT NULL DEFAULT 2 CHECK (min_notice_hours BETWEEN 0 AND 168),
  days_ahead integer NOT NULL DEFAULT 14 CHECK (days_ahead BETWEEN 1 AND 90),
  weekly_hours jsonb NOT NULL DEFAULT '{"1":[["09:00","12:00"],["14:00","18:00"]],"2":[["09:00","12:00"],["14:00","18:00"]],"3":[["09:00","12:00"],["14:00","18:00"]],"4":[["09:00","12:00"],["14:00","18:00"]],"5":[["09:00","12:00"],["14:00","18:00"]]}'::jsonb,
  owner_id uuid,
  pipeline_id integer NOT NULL REFERENCES public.crm_pipelines(id),
  stage_code text NOT NULL DEFAULT 'RA',
  deal_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  questions jsonb NOT NULL DEFAULT '[]'::jsonb,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS google_event_id text;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS google_calendar_user uuid;
ALTER TABLE public.crm_activities ADD COLUMN IF NOT EXISTS sync_error text;
ALTER TABLE public.crm_outbox ADD COLUMN IF NOT EXISTS attempts integer NOT NULL DEFAULT 0;
ALTER TABLE public.crm_outbox ADD COLUMN IF NOT EXISTS next_try_at timestamptz;
ALTER TABLE public.crm_outbox ADD COLUMN IF NOT EXISTS locked_at timestamptz;
ALTER TABLE public.crm_outbox ADD COLUMN IF NOT EXISTS activity_id bigint;
ALTER TABLE public.crm_outbox DROP CONSTRAINT IF EXISTS crm_outbox_channel_check;
ALTER TABLE public.crm_outbox ADD CONSTRAINT crm_outbox_channel_check CHECK (channel IN ('whatsapp_template','webhook','google_event'));
ALTER TABLE public.crm_outbox DROP CONSTRAINT IF EXISTS crm_outbox_status_check;
ALTER TABLE public.crm_outbox ADD CONSTRAINT crm_outbox_status_check CHECK (status IN ('pendente','processando','enviado','erro','ignorado'));
CREATE INDEX IF NOT EXISTS crm_outbox_pending_idx ON public.crm_outbox (channel, status) WHERE status IN ('pendente','processando');
CREATE INDEX IF NOT EXISTS crm_activities_owner_due_idx ON public.crm_activities (owner_id, due_date) WHERE deleted_at IS NULL AND NOT done;
-- ===== Telefone: chave DDD + 8 últimos dígitos (resolve o 9 a mais e o +55). =====
CREATE OR REPLACE FUNCTION public.crm_phone_key(_phone text)
RETURNS text LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE d text := regexp_replace(coalesce(_phone, ''), '\D', '', 'g');
BEGIN
  IF length(d) >= 12 AND left(d, 2) = '55' THEN d := substr(d, 3); END IF;
  d := regexp_replace(d, '^0+', '');
  IF length(d) < 10 THEN RETURN NULL; END IF;
  RETURN left(d, 2) || right(d, 8);
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_find_person(_phone text, _email text)
RETURNS bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  k text := public.crm_phone_key(_phone);
  r bigint;
BEGIN
  IF k IS NOT NULL THEN
    SELECT p.id INTO r FROM public.crm_people p
    WHERE p.deleted_at IS NULL AND (public.crm_phone_key(p.phone) = k OR EXISTS (SELECT 1 FROM unnest(p.phones) x WHERE public.crm_phone_key(x) = k))
    ORDER BY p.updated_at DESC LIMIT 1;
    IF r IS NOT NULL THEN RETURN r; END IF;
  END IF;
  IF coalesce(trim(_email), '') <> '' THEN
    SELECT p.id INTO r FROM public.crm_people p
    WHERE p.deleted_at IS NULL AND lower(p.email) = lower(trim(_email)) ORDER BY p.updated_at DESC LIMIT 1;
  END IF;
  RETURN r;
END;
$$;
-- Converte o que vem de fora (chave do campo, chave do Pipedrive ou nome do campo) nas chaves do CRM.
CREATE OR REPLACE FUNCTION public.crm_map_fields(_in jsonb)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT coalesce(jsonb_object_agg(f.key, e.value), '{}'::jsonb)
  FROM jsonb_each(coalesce(_in, '{}'::jsonb)) e
  JOIN public.crm_fields f ON f.key = e.key OR f.pipedrive_key = e.key OR lower(f.label) = lower(e.key)
  WHERE jsonb_typeof(e.value) <> 'null';
$$;
-- ===== Fila de saída: WhatsApp desligado não acumula mensagens para depois. =====
CREATE OR REPLACE FUNCTION public.crm_outbox_before()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.channel = 'whatsapp_template' AND NEW.status = 'pendente'
     AND coalesce(public.crm_setting('whatsapp_envio_ativo'), 'false'::jsonb) <> 'true'::jsonb THEN
    NEW.status := 'ignorado';
    NEW.error := 'Envio pelo WhatsApp oficial desligado (Vendas > Configurações > Integrações).';
  END IF;
  IF NEW.channel = 'whatsapp_template' AND NEW.status = 'pendente' AND public.crm_phone_key(NEW.payload ->> 'to') IS NULL THEN
    NEW.status := 'erro';
    NEW.error := 'Pessoa sem telefone válido.';
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS crm_outbox_before ON public.crm_outbox;
CREATE TRIGGER crm_outbox_before BEFORE INSERT ON public.crm_outbox FOR EACH ROW EXECUTE FUNCTION public.crm_outbox_before();
-- Chama o crm-worker (Edge Function) pelo pg_net. Só existe trabalho quando há item pendente.
CREATE OR REPLACE FUNCTION public.crm_kick_worker()
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  url text;
  secret text;
BEGIN
  IF to_regnamespace('net') IS NULL THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.crm_outbox WHERE channel IN ('google_event','whatsapp_template')
      AND (status = 'pendente' AND coalesce(next_try_at, created_at) <= now()
        OR status = 'processando' AND locked_at < now() - interval '5 minutes')) THEN
    RETURN false;
  END IF;
  SELECT value INTO url FROM public.crm_secrets WHERE key = 'functions_url';
  SELECT value INTO secret FROM public.crm_secrets WHERE key = 'worker_secret';
  IF coalesce(url, '') = '' OR secret IS NULL THEN RETURN false; END IF;
  EXECUTE 'SELECT net.http_post(url := $1, body := $2, headers := $3)'
    USING url || '/crm-worker', '{}'::jsonb, jsonb_build_object('Content-Type', 'application/json', 'x-crm-worker-secret', secret);
  RETURN true;
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_outbox_after_stmt()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM public.crm_kick_worker();
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS crm_outbox_after_stmt ON public.crm_outbox;
CREATE TRIGGER crm_outbox_after_stmt AFTER INSERT ON public.crm_outbox FOR EACH STATEMENT EXECUTE FUNCTION public.crm_outbox_after_stmt();
-- O worker pega um lote sem disputar com outra execução.
CREATE OR REPLACE FUNCTION public.crm_outbox_claim(_channel text, _limit integer DEFAULT 20)
RETURNS SETOF public.crm_outbox LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  RETURN QUERY
  UPDATE public.crm_outbox o SET status = 'processando', locked_at = now(), attempts = o.attempts + 1
  WHERE o.id IN (
    SELECT x.id FROM public.crm_outbox x
    WHERE x.channel = _channel AND (
      x.status = 'pendente' AND coalesce(x.next_try_at, x.created_at) <= now()
      OR x.status = 'processando' AND x.locked_at < now() - interval '5 minutes')
    ORDER BY x.id LIMIT _limit FOR UPDATE SKIP LOCKED)
  RETURNING o.*;
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_outbox_finish(_id bigint, _ok boolean, _error text DEFAULT NULL, _payload jsonb DEFAULT NULL)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE o public.crm_outbox;
BEGIN
  SELECT * INTO o FROM public.crm_outbox WHERE id = _id;
  IF NOT FOUND THEN RETURN; END IF;
  IF _ok THEN
    UPDATE public.crm_outbox SET status = 'enviado', sent_at = now(), error = NULL, locked_at = NULL,
      payload = CASE WHEN _payload IS NULL THEN payload ELSE payload || _payload END WHERE id = _id;
  ELSIF o.attempts >= 5 THEN
    UPDATE public.crm_outbox SET status = 'erro', error = _error, locked_at = NULL WHERE id = _id;
  ELSE
    UPDATE public.crm_outbox SET status = 'pendente', error = _error, locked_at = NULL,
      next_try_at = now() + make_interval(mins => (2 ^ o.attempts)::integer) WHERE id = _id;
  END IF;
END;
$$;
-- ===== Google Agenda: reunião criada ou alterada no CRM entra na fila para o Google. =====
CREATE OR REPLACE FUNCTION public.crm_activities_google()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF public.crm_importing() THEN RETURN NULL; END IF;
  IF coalesce(public.crm_setting('google_agenda_ativa'), 'false'::jsonb) <> 'true'::jsonb THEN RETURN NULL; END IF;
  IF NEW.type <> 'meeting' AND NEW.google_event_id IS NULL THEN RETURN NULL; END IF;
  IF TG_OP = 'UPDATE' AND (NEW.subject, NEW.due_date, NEW.due_time, NEW.duration_min, NEW.owner_id, NEW.deleted_at, NEW.note,
      NEW.location, NEW.person_id, NEW.type, NEW.deal_id)
      IS NOT DISTINCT FROM (OLD.subject, OLD.due_date, OLD.due_time, OLD.duration_min, OLD.owner_id, OLD.deleted_at, OLD.note,
      OLD.location, OLD.person_id, OLD.type, OLD.deal_id) THEN
    RETURN NULL;
  END IF;
  IF NEW.google_event_id IS NULL AND (NEW.due_date IS NULL OR NEW.deleted_at IS NOT NULL
      OR NOT EXISTS (SELECT 1 FROM public.crm_google_accounts g WHERE g.user_id = NEW.owner_id)) THEN
    RETURN NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM public.crm_outbox o WHERE o.channel = 'google_event' AND o.activity_id = NEW.id AND o.status = 'pendente') THEN
    RETURN NULL;
  END IF;
  INSERT INTO public.crm_outbox (channel, deal_id, activity_id, payload)
  VALUES ('google_event', NEW.deal_id, NEW.id, jsonb_build_object('activity_id', NEW.id));
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS crm_activities_google ON public.crm_activities;
CREATE TRIGGER crm_activities_google AFTER INSERT OR UPDATE ON public.crm_activities FOR EACH ROW EXECUTE FUNCTION public.crm_activities_google();
-- Situação da agenda de cada usuário, sem expor tokens.
CREATE OR REPLACE FUNCTION public.crm_google_status()
RETURNS TABLE (user_id uuid, email text, connected_at timestamptz, last_error text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT g.user_id, g.email, g.connected_at, g.last_error FROM public.crm_google_accounts g
  WHERE public.has_dashboard_access(auth.uid(), 'vendas');
$$;
-- ===== Agendador: reserva um horário, acha ou cria a pessoa e o negócio e cria a reunião. =====
CREATE OR REPLACE FUNCTION public.crm_agendador_book(_slug text, _start timestamptz, _name text, _email text, _phone text, _answers jsonb DEFAULT '{}'::jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  s public.crm_schedulers;
  k text := public.crm_phone_key(_phone);
  pid bigint;
  did bigint;
  aid bigint;
  target public.crm_stages;
  cur public.crm_stages;
  local_start timestamp;
  fim timestamptz;
  extra jsonb;
  nota text;
  q jsonb;
BEGIN
  SELECT * INTO s FROM public.crm_schedulers WHERE slug = _slug AND active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Agenda não encontrada'; END IF;
  IF coalesce(trim(_name), '') = '' OR k IS NULL THEN RAISE EXCEPTION 'Informe nome e WhatsApp com DDD'; END IF;
  IF _start < now() + make_interval(hours => s.min_notice_hours) OR _start > now() + make_interval(days => s.days_ahead + 1) THEN
    RAISE EXCEPTION 'Horário fora da janela de agendamento';
  END IF;
  fim := _start + make_interval(mins => s.duration_min);
  local_start := _start AT TIME ZONE 'America/Sao_Paulo';
  -- Mesmo dono não pode ter duas reuniões no mesmo horário.
  IF s.owner_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.crm_activities a
    WHERE a.owner_id = s.owner_id AND a.type = 'meeting' AND NOT a.done AND a.deleted_at IS NULL
      AND a.due_date IS NOT NULL AND a.due_time IS NOT NULL
      AND (a.due_date + a.due_time) AT TIME ZONE 'America/Sao_Paulo' < fim + make_interval(mins => s.buffer_min)
      AND (a.due_date + a.due_time) AT TIME ZONE 'America/Sao_Paulo' + make_interval(mins => coalesce(a.duration_min, s.duration_min) + s.buffer_min) > _start) THEN
    RAISE EXCEPTION 'Horário indisponível';
  END IF;
  pid := public.crm_find_person(_phone, _email);
  -- Uma reunião futura por telefone: evita agendamentos repetidos.
  IF pid IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.crm_activities a WHERE a.person_id = pid AND a.source = 'agendador' AND NOT a.done AND a.deleted_at IS NULL
      AND a.due_date >= public.crm_today()) THEN
    RAISE EXCEPTION 'Já existe uma reunião agendada para este WhatsApp';
  END IF;
  IF pid IS NULL THEN
    INSERT INTO public.crm_people (name, phone, email, owner_id) VALUES (trim(_name), trim(_phone), nullif(trim(_email), ''), s.owner_id)
    RETURNING id INTO pid;
  ELSE
    UPDATE public.crm_people SET email = coalesce(email, nullif(trim(_email), '')) WHERE id = pid;
  END IF;
  SELECT * INTO target FROM public.crm_stages WHERE pipeline_id = s.pipeline_id AND code = s.stage_code ORDER BY id LIMIT 1;
  IF NOT FOUND THEN RAISE EXCEPTION 'Etapa % não existe no funil', s.stage_code; END IF;
  extra := public.crm_map_fields(_answers) || coalesce(s.deal_fields, '{}'::jsonb)
    || jsonb_build_object('data_reuniao', to_char(local_start, 'YYYY-MM-DD'), 'horario_reuniao', to_char(local_start, 'HH24:MI'));
  extra := (SELECT coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) FROM jsonb_each(extra) e WHERE EXISTS (SELECT 1 FROM public.crm_fields f WHERE f.key = e.key));
  SELECT d.id INTO did FROM public.crm_deals d
  WHERE d.person_id = pid AND d.pipeline_id = s.pipeline_id AND d.status = 'open' AND d.deleted_at IS NULL
  ORDER BY d.updated_at DESC LIMIT 1;
  IF did IS NULL THEN
    INSERT INTO public.crm_deals (title, person_id, pipeline_id, stage_id, owner_id, fields, origin)
    VALUES (trim(_name), pid, s.pipeline_id, target.id, s.owner_id, extra, 'agendador') RETURNING id INTO did;
  ELSE
    SELECT st.* INTO cur FROM public.crm_deals d JOIN public.crm_stages st ON st.id = d.stage_id WHERE d.id = did;
    UPDATE public.crm_deals SET fields = fields || extra,
      stage_id = CASE WHEN cur.position < target.position THEN target.id ELSE stage_id END
    WHERE id = did;
  END IF;
  nota := 'Agendado pelo link ' || s.slug || '.';
  FOR q IN SELECT * FROM jsonb_array_elements(coalesce(s.questions, '[]'::jsonb)) LOOP
    IF coalesce(_answers ->> (q ->> 'key'), '') <> '' THEN
      nota := nota || E'\n' || (q ->> 'label') || ': ' || (_answers ->> (q ->> 'key'));
    END IF;
  END LOOP;
  INSERT INTO public.crm_activities (deal_id, person_id, type, subject, note, due_date, due_time, duration_min, owner_id, source)
  VALUES (did, pid, 'meeting', s.meeting_subject, nota, local_start::date, local_start::time, s.duration_min, s.owner_id, 'agendador')
  RETURNING id INTO aid;
  RETURN jsonb_build_object('person_id', pid, 'deal_id', did, 'activity_id', aid);
END;
$$;
-- Reuniões já marcadas do dono da agenda (para o Agendador esconder os horários ocupados).
CREATE OR REPLACE FUNCTION public.crm_agendador_busy(_slug text, _from timestamptz, _to timestamptz)
RETURNS TABLE (starts_at timestamptz, ends_at timestamptz) LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT (a.due_date + a.due_time) AT TIME ZONE 'America/Sao_Paulo',
    (a.due_date + a.due_time) AT TIME ZONE 'America/Sao_Paulo' + make_interval(mins => coalesce(a.duration_min, s.duration_min))
  FROM public.crm_schedulers s
  JOIN public.crm_activities a ON a.owner_id = s.owner_id
  WHERE s.slug = _slug AND a.type = 'meeting' AND NOT a.done AND a.deleted_at IS NULL AND a.due_time IS NOT NULL
    AND a.due_date BETWEEN (_from AT TIME ZONE 'America/Sao_Paulo')::date AND (_to AT TIME ZONE 'America/Sao_Paulo')::date;
$$;
-- ===== Ligações da API4com: cada ligação encerrada vira atividade feita no negócio certo. =====
CREATE OR REPLACE FUNCTION public.crm_log_call(_p jsonb)
RETURNS bigint LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  ev text := coalesce(_p ->> 'eventType', _p ->> 'event', _p ->> 'type');
  meta jsonb := CASE WHEN jsonb_typeof(_p -> 'metadata') = 'object' THEN _p -> 'metadata' ELSE '{}'::jsonb END;
  call_id text := coalesce(_p ->> 'id', _p ->> 'call_id', _p ->> 'callId', _p ->> 'uniqueid');
  dir text := lower(coalesce(_p ->> 'direction', 'outbound'));
  entrada boolean;
  numero text;
  dur numeric := 0;
  falou numeric;
  atendida boolean;
  did bigint;
  pid bigint;
  uid uuid;
  ramal text;
  inicio timestamptz;
  gravacao text := coalesce(_p ->> 'recordUrl', _p ->> 'record_url', _p ->> 'recordingUrl', _p ->> 'recording_url');
  d text;
  fmt text;
  aid bigint;
BEGIN
  IF ev IS NOT NULL AND ev <> 'channel-hangup' THEN RETURN NULL; END IF;
  IF call_id IS NULL THEN RAISE EXCEPTION 'Ligação sem id'; END IF;
  entrada := dir LIKE 'in%';
  numero := CASE WHEN entrada THEN _p ->> 'caller' ELSE coalesce(_p ->> 'called', _p ->> 'destination') END;
  ramal := CASE WHEN entrada THEN _p ->> 'called' ELSE coalesce(_p ->> 'extension', _p ->> 'caller') END;
  IF coalesce(_p ->> 'duration', '') ~ '^\d+(\.\d+)?$' THEN dur := (_p ->> 'duration')::numeric; END IF;
  IF coalesce(_p ->> 'billsec', '') ~ '^\d+(\.\d+)?$' THEN falou := (_p ->> 'billsec')::numeric; END IF;
  atendida := coalesce(_p ->> 'answeredAt', _p ->> 'answered_at') IS NOT NULL OR coalesce(falou, 0) > 0
    OR (falou IS NULL AND dur > 0 AND coalesce(_p ->> 'hangupCause', _p ->> 'hangup_cause', '') NOT IN ('NO_ANSWER','USER_BUSY','CALL_REJECTED','ORIGINATOR_CANCEL','NO_USER_RESPONSE'));
  BEGIN inicio := coalesce(_p ->> 'startedAt', _p ->> 'started_at')::timestamptz; EXCEPTION WHEN OTHERS THEN inicio := NULL; END;
  inicio := coalesce(inicio, now() - make_interval(secs => dur));
  IF coalesce(meta ->> 'crm_deal_id', '') ~ '^\d+$' THEN
    SELECT id, person_id INTO did, pid FROM public.crm_deals WHERE id = (meta ->> 'crm_deal_id')::bigint;
  END IF;
  IF did IS NULL THEN
    pid := public.crm_find_person(numero, NULL);
    IF pid IS NOT NULL THEN
      SELECT id INTO did FROM public.crm_deals WHERE person_id = pid AND deleted_at IS NULL
      ORDER BY (status = 'open') DESC, updated_at DESC LIMIT 1;
    END IF;
  END IF;
  IF coalesce(meta ->> 'crm_user_id', '') ~ '^[0-9a-f-]{36}$' THEN uid := (meta ->> 'crm_user_id')::uuid; END IF;
  IF uid IS NULL AND ramal IS NOT NULL THEN
    SELECT user_id INTO uid FROM public.crm_user_settings WHERE api4com_extension = ramal LIMIT 1;
  END IF;
  d := regexp_replace(coalesce(numero, ''), '\D', '', 'g');
  IF length(d) >= 12 AND left(d, 2) = '55' THEN d := substr(d, 3); END IF;
  fmt := CASE
    WHEN length(d) = 11 THEN '(' || left(d, 2) || ') ' || substr(d, 3, 5) || '-' || right(d, 4)
    WHEN length(d) = 10 THEN '(' || left(d, 2) || ') ' || substr(d, 3, 4) || '-' || right(d, 4)
    ELSE coalesce(numero, 'número desconhecido') END;
  INSERT INTO public.crm_activities (deal_id, person_id, type, subject, note, due_date, due_time, duration_min, done, done_at,
    outcome, owner_id, recording_url, source, external_id)
  VALUES (did, pid, 'call',
    CASE WHEN entrada THEN 'Ligação de ' ELSE 'Ligação para ' END || fmt || CASE WHEN atendida THEN ' atendida' ELSE ' não atendida' END,
    CASE WHEN gravacao IS NOT NULL THEN 'Gravação: ' || gravacao END,
    (inicio AT TIME ZONE 'America/Sao_Paulo')::date, (inicio AT TIME ZONE 'America/Sao_Paulo')::time(0),
    greatest(1, ceil(coalesce(falou, dur) / 60.0))::integer, true, inicio + make_interval(secs => dur),
    CASE WHEN atendida THEN 'atendida' ELSE 'não atendida' END, uid, gravacao, 'api4com', 'api4com:' || call_id)
  ON CONFLICT (external_id) DO UPDATE SET recording_url = coalesce(EXCLUDED.recording_url, crm_activities.recording_url),
    note = coalesce(EXCLUDED.note, crm_activities.note), duration_min = EXCLUDED.duration_min, outcome = EXCLUDED.outcome,
    subject = EXCLUDED.subject
  RETURNING id INTO aid;
  RETURN aid;
END;
$$;
-- ===== Entrada de leads e consultas pelo n8n (crm-api). =====
-- _p: {name, phone, email, instagram, title, pipeline_id, stage (código), owner_email, fields {chave|chave do Pipedrive|nome do campo: valor},
--      labels [..], note, value, dedupe}
CREATE OR REPLACE FUNCTION public.crm_api_upsert_lead(_p jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  pid bigint;
  did bigint;
  pip integer := coalesce((_p ->> 'pipeline_id')::integer, (SELECT id FROM public.crm_pipelines WHERE active ORDER BY position, id LIMIT 1));
  st integer;
  uid uuid;
  created boolean := false;
  f jsonb := public.crm_map_fields(_p -> 'fields');
  labs text[] := coalesce(ARRAY(SELECT jsonb_array_elements_text(coalesce(_p -> 'labels', '[]'::jsonb))), '{}');
BEGIN
  IF coalesce(trim(_p ->> 'name'), '') = '' AND coalesce(trim(_p ->> 'phone'), '') = '' AND coalesce(trim(_p ->> 'email'), '') = '' THEN
    RAISE EXCEPTION 'Informe nome, telefone ou e-mail';
  END IF;
  SELECT id INTO st FROM public.crm_stages WHERE pipeline_id = pip AND active
    AND (_p ->> 'stage' IS NULL OR code = _p ->> 'stage') ORDER BY position, id LIMIT 1;
  IF st IS NULL THEN RAISE EXCEPTION 'Etapa não encontrada'; END IF;
  IF coalesce(_p ->> 'owner_email', '') <> '' THEN
    SELECT id INTO uid FROM public.profiles WHERE lower(email) = lower(_p ->> 'owner_email') LIMIT 1;
  END IF;
  pid := public.crm_find_person(_p ->> 'phone', _p ->> 'email');
  IF pid IS NULL THEN
    INSERT INTO public.crm_people (name, phone, email, instagram, owner_id)
    VALUES (coalesce(nullif(trim(_p ->> 'name'), ''), 'Sem nome'), nullif(trim(_p ->> 'phone'), ''), nullif(trim(_p ->> 'email'), ''),
      nullif(trim(_p ->> 'instagram'), ''), uid)
    RETURNING id INTO pid;
  ELSE
    UPDATE public.crm_people SET email = coalesce(email, nullif(trim(_p ->> 'email'), '')),
      instagram = coalesce(instagram, nullif(trim(_p ->> 'instagram'), '')) WHERE id = pid;
  END IF;
  IF coalesce((_p ->> 'dedupe')::boolean, false) THEN
    SELECT id INTO did FROM public.crm_deals WHERE person_id = pid AND pipeline_id = pip AND status = 'open' AND deleted_at IS NULL
    ORDER BY updated_at DESC LIMIT 1;
  END IF;
  IF did IS NULL THEN
    INSERT INTO public.crm_deals (title, person_id, pipeline_id, stage_id, owner_id, fields, labels, value, origin)
    VALUES (coalesce(nullif(trim(_p ->> 'title'), ''), nullif(trim(_p ->> 'name'), ''), 'Novo lead'), pid, pip, st, uid, f, labs,
      coalesce((_p ->> 'value')::numeric, 0), 'api')
    RETURNING id INTO did;
    created := true;
  ELSE
    UPDATE public.crm_deals SET fields = fields || f,
      labels = ARRAY(SELECT DISTINCT x FROM unnest(labels || labs) x) WHERE id = did;
  END IF;
  IF coalesce(trim(_p ->> 'note'), '') <> '' THEN
    INSERT INTO public.crm_notes (deal_id, person_id, content) VALUES (did, pid, _p ->> 'note');
  END IF;
  RETURN jsonb_build_object('person_id', pid, 'deal_id', did, 'created', created);
END;
$$;
-- ===== Webhook do Agendador: automação que avisa o n8n quando o Agendador marca reunião. Nasce desligada; ligar só se o cliente usar. =====
INSERT INTO public.crm_automations (slug, name, group_name, position, enabled, trigger, conditions, actions)
VALUES ('wh-agendador', 'Reunião marcada pelo Agendador (webhook)', 'Integrações', 300, false,
  '{"event": "activity_created"}'::jsonb,
  '[{"field": "activity.source", "op": "eq", "value": "agendador"}]'::jsonb,
  '[{"type": "webhook", "setting": "webhook_agendador", "payload": {"negocio_id": "{{id}}", "nome": "{{person.name}}", "telefone": "{{person.phone}}", "email": "{{person.email}}", "data_reuniao": "{{f.data_reuniao}}", "horario_reuniao": "{{f.horario_reuniao}}", "etapa": "{{stage_name}}"}}]'::jsonb)
ON CONFLICT (slug) DO NOTHING;
-- ===== Acesso =====
DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['crm_secrets','crm_google_accounts','crm_user_settings','crm_schedulers'] LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
  END LOOP;
  -- Segredos e tokens: nenhum acesso pela API para usuários.
  REVOKE ALL ON public.crm_secrets FROM authenticated;
  REVOKE ALL ON public.crm_google_accounts FROM authenticated;
  -- Ramal: cada um vê e edita o seu; admin vê todos.
  GRANT SELECT, INSERT, UPDATE ON public.crm_user_settings TO authenticated;
  DROP POLICY IF EXISTS crm_us_read ON public.crm_user_settings;
  CREATE POLICY crm_us_read ON public.crm_user_settings FOR SELECT TO authenticated
    USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
  DROP POLICY IF EXISTS crm_us_insert ON public.crm_user_settings;
  CREATE POLICY crm_us_insert ON public.crm_user_settings FOR INSERT TO authenticated
    WITH CHECK ((user_id = auth.uid() AND public.has_dashboard_access(auth.uid(), 'vendas')) OR public.has_role(auth.uid(), 'admin'));
  DROP POLICY IF EXISTS crm_us_update ON public.crm_user_settings;
  CREATE POLICY crm_us_update ON public.crm_user_settings FOR UPDATE TO authenticated
    USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
    WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
  -- Agendador: time comercial vê, admin altera. O público só acessa pela Edge Function.
  GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_schedulers TO authenticated;
  DROP POLICY IF EXISTS crm_read ON public.crm_schedulers;
  CREATE POLICY crm_read ON public.crm_schedulers FOR SELECT TO authenticated USING (public.has_dashboard_access(auth.uid(), 'vendas'));
  DROP POLICY IF EXISTS crm_admin_write ON public.crm_schedulers;
  CREATE POLICY crm_admin_write ON public.crm_schedulers FOR ALL TO authenticated
    USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
END $$;
REVOKE ALL ON FUNCTION public.crm_kick_worker() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_outbox_claim(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_outbox_finish(bigint, boolean, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_agendador_book(text, timestamptz, text, text, text, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_agendador_busy(text, timestamptz, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_log_call(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_api_upsert_lead(jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_find_person(text, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_find_person(text, text) TO service_role;
REVOKE ALL ON FUNCTION public.crm_google_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_google_status() TO authenticated;
GRANT EXECUTE ON FUNCTION public.crm_kick_worker() TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_outbox_claim(text, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_outbox_finish(bigint, boolean, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_agendador_book(text, timestamptz, text, text, text, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_agendador_busy(text, timestamptz, timestamptz) TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_log_call(jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.crm_api_upsert_lead(jsonb) TO service_role;
-- Cron: a cada minuto, se houver item pendente, chama o crm-worker.
DO $$
BEGIN
  IF to_regnamespace('cron') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'crm-worker';
    PERFORM cron.schedule('crm-worker', '* * * * *', 'SELECT public.crm_kick_worker()');
  END IF;
END $$;
