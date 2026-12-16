# Mensagem para a Lovable (instalação)

Copiar o texto abaixo, do jeito que está, no chat da Lovable do projeto novo.

---

Este projeto é um CRM de vendas que já está pronto no GitHub. Sincronize com a main (commit mais recente) e faça só o que está abaixo, nesta ordem.

1. Aplique no banco todas as migrações da pasta supabase/migrations, em ordem de nome. Elas criam usuários, papéis e permissões (profiles, user_roles, dashboard_permissions), as tabelas crm_* com RLS, as funções do CRM e o bucket privado crm-whatsapp. Não crie nenhuma política com USING(true) ou WITH CHECK(true) e não dê acesso a anon além do que as migrações já dão.

2. Publique as Edge Functions: admin-create-user, admin-delete-user, admin-reset-password, complete-password-change, setup-first-admin, crm-import-pipedrive, crm-worker, crm-google, crm-agendador, crm-api4com, crm-api e crm-whatsapp-webhook. Use o verify_jwt de cada uma como está no supabase/config.toml (só crm-import-pipedrive e as admin-* e complete-password-change ficam com o padrão true).

3. Abra o formulário seguro para eu cadastrar o segredo PIPEDRIVE_API_TOKEN. Não escreva o valor no chat nem no código.

4. Regenere os tipos do banco e publique o site.

Depois me devolva:
- select count(*) from information_schema.tables where table_schema = 'public' and table_name like 'crm_%';  (esperado: 20 ou mais)
- select key, value from crm_settings order by key;  (automacoes_ativas, google_agenda_ativa e whatsapp_envio_ativo em false)
- select public.precisa_primeiro_admin();  (esperado: true)
- a lista das funções publicadas e se o segredo PIPEDRIVE_API_TOKEN existe (sem mostrar o valor).

Não ligue nenhuma chave em crm_settings e não rode a importação.
