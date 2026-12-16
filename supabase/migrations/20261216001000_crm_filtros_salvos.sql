-- Filtros salvos do funil (como no Pipedrive): condições E/OU sobre campos do negócio e personalizados.
-- Cada pessoa cria os seus; os compartilhados (só admin) aparecem para todo o time comercial.
CREATE TABLE IF NOT EXISTS public.crm_filtros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nome text NOT NULL,
  regras jsonb NOT NULL DEFAULT '{"todas": [], "qualquer": []}'::jsonb,
  fixado boolean NOT NULL DEFAULT false,
  compartilhado boolean NOT NULL DEFAULT false,
  owner_id uuid DEFAULT auth.uid(),
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.crm_filtros ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.crm_filtros FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_filtros TO authenticated;
GRANT ALL ON public.crm_filtros TO service_role;
DROP POLICY IF EXISTS crm_filtros_read ON public.crm_filtros;
CREATE POLICY crm_filtros_read ON public.crm_filtros FOR SELECT TO authenticated
  USING (public.has_dashboard_access(auth.uid(), 'vendas') AND (compartilhado OR owner_id = auth.uid()));
DROP POLICY IF EXISTS crm_filtros_insert ON public.crm_filtros;
CREATE POLICY crm_filtros_insert ON public.crm_filtros FOR INSERT TO authenticated
  WITH CHECK (public.has_dashboard_access(auth.uid(), 'vendas') AND owner_id = auth.uid() AND (NOT compartilhado OR public.has_role(auth.uid(), 'admin')));
DROP POLICY IF EXISTS crm_filtros_update ON public.crm_filtros;
CREATE POLICY crm_filtros_update ON public.crm_filtros FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK ((owner_id = auth.uid() AND (NOT compartilhado OR public.has_role(auth.uid(), 'admin'))) OR public.has_role(auth.uid(), 'admin'));
DROP POLICY IF EXISTS crm_filtros_delete ON public.crm_filtros;
CREATE POLICY crm_filtros_delete ON public.crm_filtros FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));
-- Filtro fixado útil em qualquer operação. Os demais são criados pelo time no funil.
INSERT INTO public.crm_filtros (nome, regras, fixado, compartilhado, owner_id, position)
SELECT 'Todos os negócios ganhos', '{"todas": [{"campo": "status", "op": "in", "valor": ["won"]}], "qualquer": []}'::jsonb, true, true, NULL, 1
WHERE NOT EXISTS (SELECT 1 FROM public.crm_filtros f WHERE f.compartilhado AND f.nome = 'Todos os negócios ganhos');
