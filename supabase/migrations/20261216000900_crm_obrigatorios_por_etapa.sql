-- Campos obrigatórios e importantes por etapa, como no Pipedrive.
-- Obrigatório: o CRM pede o campo antes de o negócio entrar na etapa (e antes de marcar ganho ou perdido).
-- Importante: o campo aparece no bloco "Preencher", fixo no topo do negócio, enquanto estiver vazio.
-- Só a tela valida: automações, agendador e webhooks continuam gravando sem bloqueio.
ALTER TABLE public.crm_pipelines ADD COLUMN IF NOT EXISTS won_required_fields text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.crm_pipelines ADD COLUMN IF NOT EXISTS lost_required_fields text[] NOT NULL DEFAULT '{}';
ALTER TABLE public.crm_stages ADD COLUMN IF NOT EXISTS important_fields text[] NOT NULL DEFAULT '{}';
