# CRM de vendas (modelo)

CRM de vendas para substituir o Pipedrive: funil, negócios, pessoas, atividades, anotações, automações, filtros, relatório de pré-vendas e, como extras, Google Agenda com agendador público, WhatsApp oficial, telefonia API4com e API para o n8n.

Stack: React, TypeScript, Vite, Tailwind, shadcn/ui, TanStack Query, Lovable Cloud (Supabase), Edge Functions em Deno.

## Instalar para um cliente novo

Passo a passo completo em [docs/instalar-para-cliente.md](docs/instalar-para-cliente.md). Resumo:

1. Copiar este repositório para um repositório do cliente.
2. Trocar `src/config/marca.ts` e `src/assets/logo.png`.
3. Criar o projeto na Lovable (conta do cliente), ligado ao repositório, com Lovable Cloud.
4. Mandar para a Lovable a mensagem de [docs/mensagem-lovable-instalacao.md](docs/mensagem-lovable-instalacao.md).
5. Abrir o site: a tela de login pede para criar o primeiro administrador.
6. Configurações > Estrutura do Pipedrive > Ver o que será copiado > Copiar estrutura.
7. Criar os usuários com o mesmo e-mail do Pipedrive. Importar do Pipedrive.
8. Recriar as automações combinadas (migração do cliente) e seguir a tela Virada.

## Desenvolvimento

```sh
npm install
npm test          # testes (Vitest)
npm run build
# Migrações num Postgres local (com imitação mínima do Supabase):
PGHOST=... PGPORT=... ./supabase/tests/aplicar-migracoes.sh
psql ... -d crm_modelo_teste -f supabase/tests/fumaca.sql
```
