# Regras do modelo de CRM de vendas

- Este repositório é um modelo: nada de dado, nome ou chave de cliente no código. O que muda por cliente fica em `src/config/marca.ts`, `src/assets/logo.png` e numa migração própria do cliente (automações, campos obrigatórios, filtros).
- Acesso: papel `admin` vê e configura tudo; os demais precisam da permissão `vendas` em `dashboard_permissions`. Toda tabela nova tem RLS, sem `USING (true)`, sem acesso para `anon`; views usam `security_invoker`.
- Funções `public.crm_*` não ficam abertas para `anon` (a migração de segurança revoga todas). Função que a tela de login precisa usar sem sessão não pode começar com `crm_`.
- Integrações (Google Agenda, WhatsApp oficial, API4com, webhooks) nascem desligadas em `crm_settings` e só ligam na virada.
- Senhas nunca aparecem nem ficam salvas em texto: o admin gera senha provisória pela função `admin-reset-password` e a pessoa troca no primeiro acesso.
- Antes de subir mudança de banco, rode `supabase/tests/aplicar-migracoes.sh` e `supabase/tests/fumaca.sql` num Postgres local, além de `npm test` e `npm run build`.
- Textos do produto em português, sem travessão.
