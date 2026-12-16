-- CRM de vendas: fecha as funções internas do CRM para quem não está logado e
-- só liga os agendamentos de 1 minuto quando alguma chave da virada estiver ligada.

-- 1) Permissões das funções crm_*: ninguém de fora (anon) executa nenhuma; usuários logados só as da tela.
DO $$
DECLARE
  f record;
  tela text[] := ARRAY['crm_import_batch','crm_google_status','crm_search','crm_duplicate_people','crm_merge_people',
    'crm_report_prevendas','crm_today','crm_json_text','crm_phone_key'];
BEGIN
  FOR f IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'crm\_%'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', f.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', f.sig);
    IF f.proname = ANY (tela) THEN
      EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated', f.sig);
    ELSE
      EXECUTE format('REVOKE ALL ON FUNCTION %s FROM authenticated', f.sig);
    END IF;
  END LOOP;
END $$;
-- 2) Agendamentos sob demanda: sem nenhuma chave ligada não existe job; ligando qualquer uma, os dois voltam a cada minuto.
CREATE OR REPLACE FUNCTION public.crm_ajustar_cron()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  autom boolean := coalesce(public.crm_setting('automacoes_ativas'), 'false'::jsonb) = 'true'::jsonb;
  saida boolean := coalesce(public.crm_setting('google_agenda_ativa'), 'false'::jsonb) = 'true'::jsonb
    OR coalesce(public.crm_setting('whatsapp_envio_ativo'), 'false'::jsonb) = 'true'::jsonb;
BEGIN
  IF to_regnamespace('cron') IS NULL THEN RETURN; END IF;
  IF autom THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'crm-automation-jobs') THEN
      PERFORM cron.schedule('crm-automation-jobs', '* * * * *', 'SELECT public.crm_run_due_jobs()');
    END IF;
  ELSE
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'crm-automation-jobs';
  END IF;
  IF saida THEN
    IF NOT EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'crm-worker') THEN
      PERFORM cron.schedule('crm-worker', '* * * * *', 'SELECT public.crm_kick_worker()');
    END IF;
  ELSE
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'crm-worker';
  END IF;
END;
$$;
CREATE OR REPLACE FUNCTION public.crm_settings_cron()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NEW.key IN ('automacoes_ativas', 'google_agenda_ativa', 'whatsapp_envio_ativo') THEN
    PERFORM public.crm_ajustar_cron();
  END IF;
  RETURN NULL;
END;
$$;
DROP TRIGGER IF EXISTS crm_settings_cron ON public.crm_settings;
CREATE TRIGGER crm_settings_cron AFTER INSERT OR UPDATE ON public.crm_settings FOR EACH ROW EXECUTE FUNCTION public.crm_settings_cron();
REVOKE ALL ON FUNCTION public.crm_ajustar_cron() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.crm_settings_cron() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.crm_ajustar_cron() TO service_role;
-- As chaves nascem desligadas: sem jobs até a virada.
SELECT public.crm_ajustar_cron();
