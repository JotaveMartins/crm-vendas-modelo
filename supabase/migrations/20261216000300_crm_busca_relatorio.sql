-- CRM de vendas, etapa 21: busca global e junção de pessoas duplicadas.
-- Busca por nome, e-mail, telefone (qualquer formato) ou título do negócio. Respeita o RLS de quem busca.
CREATE OR REPLACE FUNCTION public.crm_search(_q text, _limit integer DEFAULT 20)
RETURNS TABLE (kind text, id bigint, title text, subtitle text, status text, person_id bigint)
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH t AS (
    SELECT trim(coalesce(_q, '')) AS q, regexp_replace(coalesce(_q, ''), '\D', '', 'g') AS dig
  ), pessoas AS (
    SELECT p.* FROM public.crm_people p, t
    WHERE p.deleted_at IS NULL AND length(t.q) >= 2 AND (
      p.name ILIKE '%' || t.q || '%' OR p.email ILIKE '%' || t.q || '%'
      OR (length(t.dig) >= 4 AND (regexp_replace(coalesce(p.phone, ''), '\D', '', 'g') LIKE '%' || t.dig || '%'
        OR EXISTS (SELECT 1 FROM unnest(p.phones) x WHERE regexp_replace(x, '\D', '', 'g') LIKE '%' || t.dig || '%'))))
    LIMIT 200
  ), negocios AS (
    SELECT d.id, d.title, d.status, d.person_id, d.stage_id, d.updated_at FROM public.crm_deals d, t
    WHERE d.deleted_at IS NULL AND length(t.q) >= 2 AND (d.title ILIKE '%' || t.q || '%' OR d.person_id IN (SELECT id FROM pessoas))
  )
  SELECT * FROM (
    SELECT 'deal'::text, n.id, n.title, coalesce(p.name || ' · ', '') || s.name, n.status, n.person_id
    FROM negocios n JOIN public.crm_stages s ON s.id = n.stage_id LEFT JOIN public.crm_people p ON p.id = n.person_id
    ORDER BY (n.status = 'open') DESC, n.updated_at DESC LIMIT greatest(1, least(_limit, 50))
  ) a
  UNION ALL
  SELECT * FROM (
    SELECT 'person'::text, p.id, p.name, coalesce(p.phone, p.email, ''), NULL::text, p.id
    FROM pessoas p WHERE NOT EXISTS (SELECT 1 FROM negocios n WHERE n.person_id = p.id)
    ORDER BY p.updated_at DESC LIMIT 10
  ) b;
$$;
-- Pessoas repetidas (mesmo telefone, por DDD + 8 últimos dígitos, ou mesmo e-mail).
CREATE OR REPLACE FUNCTION public.crm_duplicate_people(_limit integer DEFAULT 200)
RETURNS TABLE (dup_key text, ids bigint[], names text[], phones text[], emails text[], deals integer[])
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH base AS (
    SELECT p.id, p.name, p.phone, p.email, p.created_at, k.k
    FROM public.crm_people p
    CROSS JOIN LATERAL (VALUES ('tel:' || public.crm_phone_key(p.phone)), ('email:' || nullif(lower(trim(p.email)), ''))) k(k)
    WHERE p.deleted_at IS NULL
  )
  SELECT b.k, array_agg(b.id ORDER BY b.created_at), array_agg(b.name ORDER BY b.created_at),
    array_agg(coalesce(b.phone, '') ORDER BY b.created_at), array_agg(coalesce(b.email, '') ORDER BY b.created_at),
    array_agg((SELECT count(*)::integer FROM public.crm_deals d WHERE d.person_id = b.id AND d.deleted_at IS NULL) ORDER BY b.created_at)
  FROM base b WHERE b.k IS NOT NULL
  GROUP BY b.k HAVING count(*) > 1
  ORDER BY count(*) DESC, b.k LIMIT greatest(1, least(_limit, 1000));
$$;
-- Junta pessoas: negócios, atividades e anotações passam para a que fica; as outras são arquivadas (deleted_at).
CREATE OR REPLACE FUNCTION public.crm_merge_people(_keep bigint, _drop bigint[])
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  n integer;
  drops bigint[];
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin') AND auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'Somente administradores podem juntar pessoas';
  END IF;
  SELECT array_agg(x) INTO drops FROM unnest(_drop) x WHERE x <> _keep;
  IF drops IS NULL THEN RETURN 0; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.crm_people WHERE id = _keep AND deleted_at IS NULL) THEN
    RAISE EXCEPTION 'Pessoa principal não encontrada';
  END IF;
  -- Sem automações nem histórico de campo: é arrumação de cadastro.
  PERFORM set_config('crm.importando', 'on', true);
  UPDATE public.crm_people k SET
    phones = ARRAY(SELECT DISTINCT x FROM unnest(k.phones || ARRAY(
      SELECT y FROM public.crm_people o, unnest(o.phones || ARRAY[o.phone]) y WHERE o.id = ANY (drops) AND y IS NOT NULL)) x
      WHERE x IS NOT NULL AND x <> coalesce(k.phone, '')),
    phone = coalesce(k.phone, (SELECT o.phone FROM public.crm_people o WHERE o.id = ANY (drops) AND o.phone IS NOT NULL LIMIT 1)),
    email = coalesce(k.email, (SELECT o.email FROM public.crm_people o WHERE o.id = ANY (drops) AND o.email IS NOT NULL LIMIT 1)),
    instagram = coalesce(k.instagram, (SELECT o.instagram FROM public.crm_people o WHERE o.id = ANY (drops) AND o.instagram IS NOT NULL LIMIT 1))
  WHERE k.id = _keep;
  UPDATE public.crm_deals SET person_id = _keep WHERE person_id = ANY (drops);
  UPDATE public.crm_activities SET person_id = _keep WHERE person_id = ANY (drops);
  UPDATE public.crm_notes SET person_id = _keep WHERE person_id = ANY (drops);
  UPDATE public.crm_people SET deleted_at = now() WHERE id = ANY (drops) AND deleted_at IS NULL;
  GET DIAGNOSTICS n = ROW_COUNT;
  PERFORM set_config('crm.importando', 'off', true);
  RETURN n;
END;
$$;
REVOKE ALL ON FUNCTION public.crm_search(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_search(text, integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.crm_duplicate_people(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_duplicate_people(integer) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.crm_merge_people(bigint, bigint[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_merge_people(bigint, bigint[]) TO authenticated, service_role;
-- Relatório de pré-vendas lido direto do CRM (substitui o painel Pré-Vendas do Pipedrive). Respeita o RLS de quem consulta.
-- Datas "Entrou em" ficam em fields como 'YYYY-MM-DD'.
CREATE OR REPLACE FUNCTION public.crm_report_prevendas(_from date, _to date, _owner uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE sql STABLE SET search_path = public AS $$
  WITH dias AS (SELECT generate_series(_from, _to, interval '1 day')::date AS dia),
  ativ AS (
    SELECT (a.done_at AT TIME ZONE 'America/Sao_Paulo')::date AS dia, a.type
    FROM public.crm_activities a
    WHERE a.done AND a.deleted_at IS NULL AND (_owner IS NULL OR a.owner_id = _owner)
      AND a.done_at >= (_from::timestamp AT TIME ZONE 'America/Sao_Paulo')
      AND a.done_at < ((_to + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo')
  ),
  neg AS (
    SELECT d.fields f FROM public.crm_deals d
    WHERE d.deleted_at IS NULL AND (_owner IS NULL OR d.owner_id = _owner)
  ),
  -- Quais etapas contam como lead, cadência, agendada e realizada: crm_settings.relatorio_marcos (códigos das etapas).
  cfg AS (
    SELECT coalesce((SELECT value FROM public.crm_settings WHERE key = 'relatorio_marcos'), '{}'::jsonb) AS m
  ),
  chaves AS (
    SELECT 'entrou_em_' || lower(coalesce(m ->> 'leads', 'E')) AS leads,
      'entrou_em_' || lower(coalesce(m ->> 'cadencia', 'CA')) AS cadencia,
      'entrou_em_' || lower(coalesce(m ->> 'agendadas', 'RA')) AS agendadas,
      'entrou_em_' || lower(coalesce(m ->> 'realizadas', 'RR')) AS realizadas
    FROM cfg
  ),
  marcos0 AS (
    SELECT k, (f ->> k)::date AS dia FROM neg, chaves c, unnest(ARRAY[c.leads, c.cadencia, c.agendadas, c.realizadas, 'entrou_em_ns']) k
    WHERE coalesce(f ->> k, '') ~ '^\d{4}-\d{2}-\d{2}' AND (f ->> k)::date BETWEEN _from AND _to
  ),
  marcos AS (
    SELECT CASE m.k WHEN c.leads THEN 'entrou_em_e' WHEN c.cadencia THEN 'entrou_em_ca' WHEN c.agendadas THEN 'entrou_em_ra'
      WHEN c.realizadas THEN 'entrou_em_rr' ELSE m.k END AS k, m.dia
    FROM marcos0 m, chaves c
  ),
  tent AS (
    SELECT nullif(regexp_replace(f ->> 'tentativas_contato', '\D', '', 'g'), '')::integer AS n FROM neg
    WHERE coalesce(f ->> 'tentativa_sucesso', '') <> '' AND coalesce(f ->> (SELECT cadencia FROM chaves), '') ~ '^\d{4}-\d{2}-\d{2}'
      AND (f ->> (SELECT cadencia FROM chaves))::date BETWEEN _from AND _to
  )
  SELECT jsonb_build_object(
    'por_dia', (SELECT coalesce(jsonb_agg(jsonb_build_object(
        'dia', d.dia,
        'atividades', (SELECT count(*) FROM ativ a WHERE a.dia = d.dia),
        'ligacoes', (SELECT count(*) FROM ativ a WHERE a.dia = d.dia AND a.type = 'call'),
        'leads', (SELECT count(*) FROM marcos m WHERE m.dia = d.dia AND m.k = 'entrou_em_e'),
        'agendadas', (SELECT count(*) FROM marcos m WHERE m.dia = d.dia AND m.k = 'entrou_em_ra'),
        'realizadas', (SELECT count(*) FROM marcos m WHERE m.dia = d.dia AND m.k = 'entrou_em_rr'),
        'no_show', (SELECT count(*) FROM marcos m WHERE m.dia = d.dia AND m.k = 'entrou_em_ns')
      ) ORDER BY d.dia), '[]'::jsonb) FROM dias d),
    'por_tipo', (SELECT coalesce(jsonb_object_agg(t.type, t.n), '{}'::jsonb) FROM (SELECT type, count(*) n FROM ativ GROUP BY type) t),
    'totais', jsonb_build_object(
      'atividades', (SELECT count(*) FROM ativ),
      'leads', (SELECT count(*) FROM marcos WHERE k = 'entrou_em_e'),
      'em_cadencia', (SELECT count(*) FROM marcos WHERE k = 'entrou_em_ca'),
      'agendadas', (SELECT count(*) FROM marcos WHERE k = 'entrou_em_ra'),
      'realizadas', (SELECT count(*) FROM marcos WHERE k = 'entrou_em_rr'),
      'no_show', (SELECT count(*) FROM marcos WHERE k = 'entrou_em_ns'),
      'media_tentativas', (SELECT round(avg(n), 1) FROM tent WHERE n IS NOT NULL),
      'contatos_com_sucesso', (SELECT count(*) FROM tent)
    )
  );
$$;
REVOKE ALL ON FUNCTION public.crm_report_prevendas(date, date, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_report_prevendas(date, date, uuid) TO authenticated, service_role;
