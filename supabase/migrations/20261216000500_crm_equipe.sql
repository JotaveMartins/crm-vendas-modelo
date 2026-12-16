-- Nomes dos usuários para o CRM de vendas. A tabela profiles só deixa o admin ler todos;
-- quem tem acesso a vendas precisa ver o nome dos donos e escolher responsável.
-- Devolve só id e nome, nada de e-mail ou papel.
CREATE OR REPLACE FUNCTION public.crm_users()
RETURNS TABLE (id uuid, full_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT p.id, p.full_name
  FROM public.profiles p
  WHERE public.has_dashboard_access(auth.uid(), 'vendas')
  ORDER BY p.full_name;
$$;
REVOKE ALL ON FUNCTION public.crm_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.crm_users() TO authenticated, service_role;
