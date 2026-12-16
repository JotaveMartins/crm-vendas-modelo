-- Ligações da API4com: startedAt vem sem fuso, no horário de Brasília.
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
  ini_txt text;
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
  -- A API4com manda startedAt no horário de Brasília sem fuso: sem fuso explícito, lê como America/Sao_Paulo.
  ini_txt := coalesce(_p ->> 'startedAt', _p ->> 'started_at');
  BEGIN
    IF ini_txt ~ ':\d{2}(\.\d+)?\s*(Z|[+-]\d{2}(:?\d{2})?)$' THEN inicio := ini_txt::timestamptz;
    ELSE inicio := (ini_txt::timestamp) AT TIME ZONE 'America/Sao_Paulo'; END IF;
  EXCEPTION WHEN OTHERS THEN inicio := NULL; END;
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
REVOKE ALL ON FUNCTION public.crm_log_call(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_log_call(jsonb) TO service_role;
