# Instalar o CRM para um cliente

Tempo estimado do lado de quem instala: 30 minutos, mais o treinamento.

## 1. Repositório
- Criar um repositório privado para o cliente e copiar o conteúdo deste modelo (sem o histórico, se preferir).
- Trocar `src/config/marca.ts` (nome e subtítulo) e `src/assets/logo.png`.

## 2. Projeto na Lovable
- Na conta Lovable do cliente: criar o projeto a partir do repositório do GitHub e ativar o Lovable Cloud.
- Mandar a mensagem de `docs/mensagem-lovable-instalacao.md`.
- No Lovable Cloud > Users > Settings: ligar o login por **Email** (projeto novo vem com ele desligado, e aí ninguém consegue entrar) e ligar **Disable sign-up** (só o admin cria usuários). Ela aplica as migrações, publica as funções e pede o token do Pipedrive pelo formulário seguro.

## 3. Primeiro acesso
- Abrir o site publicado. Sem nenhum administrador, a tela de login mostra "Criar administrador". Criar com o e-mail do responsável.
- Configurações > Estrutura do Pipedrive: "Ver o que será copiado" mostra funis, etapas (com o código de cada uma), campos, etiquetas, motivos de perda e usuários. Conferir e clicar "Copiar estrutura".
- Usuários: criar cada vendedor com o mesmo e-mail do Pipedrive e a permissão "Funil e atividades".
- Configurações > Importar do Pipedrive > "Atualizar do Pipedrive". Pode repetir quantas vezes quiser.

## 4. Automações do cliente
- As automações do Pipedrive não saem pela API. Ler na tela do Pipedrive (Automações) e montar um SQL do cliente no formato de `crm_automations` (gatilho, condições e ações em JSON).
- Esse SQL roda **depois** de "Copiar estrutura", não como migração: as etapas e os campos são achados pelo nome com marcadores `{{etapa:Funil/Etapa}}` e `{{campo:Rótulo}}`, trocados pelo código e pela chave reais. Se faltar algum, nada é gravado e o erro diz qual. Modelo pronto: `automacoes-mhs.sql` do primeiro cliente.
- Recursos do motor: `wait` (com `recheck`), `create_activity` (`due_days`, `due_months`, `skip_weekends`, `due_time`), `update_deal`, `add_label`, `remove_label`, `add_note`, `duplicate_deal` (com `pipeline`, `stage`, `title`, `status`, `value`, `keep_fields`, `set`), `webhook`, `whatsapp_template`. Condições: `eq`, `neq`, `contains`, `not_contains`, `starts_with`, `in`, `not_in`, `set`, `not_set`, sobre `stage`, `pipeline`, `status`, `lost_reason`, `labels`, `f.<campo>`, `activity.<coluna>`.
- A organização do negócio no Pipedrive vem no campo "Empresa" (o CRM não tem organizações).
- Na tela "1. Estrutura do Pipedrive" dá para desmarcar funis que o cliente não usa: negócios, atividades e anotações deles não vêm.
- Se o relatório de pré-vendas precisar de outras etapas como marcos, gravar em `crm_settings` a chave `relatorio_marcos`, por exemplo `{"leads": "E", "cadencia": "C", "agendadas": "RA", "realizadas": "RR"}`.
- Campos obrigatórios por etapa: Configurações > Funis e etapas.

## 5. Virada
- Seguir a tela Virada (menu Vendas). No dia: importar de novo, desligar as automações no Pipedrive e ligar "Automações ligadas" no CRM.

## Extras (orçados à parte)
- Google Agenda e agendador: segredos `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET`, URI de retorno `<url do projeto>/functions/v1/crm-google`.
- WhatsApp oficial: `WHATSAPP_CLOUD_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_VERIFY_TOKEN`.
- API4com: `API4COM_TOKEN`, `API4COM_WEBHOOK_SECRET`.
- API para o n8n: `CRM_VENDAS_API_KEY`, endereço `<url do projeto>/functions/v1/crm-api`, credencial Header Auth com header `x-api-key`.
