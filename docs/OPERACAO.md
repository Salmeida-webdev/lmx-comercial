# Operação e recuperação

## Ambientes

Para homologação com gravação, use Worker, namespace SQLite e KV distintos. A interface de produção não oferece demonstração. Mantenha o acesso real protegido na API. A rotina de mensagens das 19h30 em America/Fortaleza permanece independente e intocada.

## Coleta e transporte

O Copiloto deve usar uma sessão autorizada, observar apenas os campos necessários e identificar o papel do autor. Registre referências opacas de evidência, horários UTC e cobertura. Não guarde conversas completas, contatos, cookies ou credenciais.

O transporte pelo conector Cloudflare está descrito em TRANSPORTE-KV.md. O coletor legado também aceita lotes por HTTPS com token no cofre do processo. Nenhum dos transportes lê a plataforma ou envia mensagens.

Após falha de rede ou gravação, reutilize o lote e seu ID. O servidor devolve os resultados anteriores para o mesmo conteúdo. Um ID reutilizado com conteúdo diferente recebe conflito. Revise rejeições antes de avançar o ponto de retomada. Eventos corrigidos usam a próxima revisão da mesma chave.

Registre falhas de acesso em lote com cobertura falha, motivo curto e lista de eventos vazia. Preserve o último dado confirmado. Na recuperação, leia apenas a lacuna verificável. Não reenvie mensagens por falha de gravação. A carga inicial autorizada deve usar até 30 propostas consecutivas verificáveis.

## Segurança

A leitura real exige identidade autorizada. O token de máquina só permite ingestão. Revogue o token no Worker e substitua-o no coletor quando houver comprometimento. Respostas da API usam no-store. Validação de eventos e limites de tamanho e frequência protegem a ingestão. O acesso por chave usa um hash SHA-256 e sessões assinadas. A identidade OIDC externa opcional exige configuração e teste próprios.

## Retenção proposta

Recomenda-se revisar eventos de projetos encerrados após 180 dias, auditoria após 90 dias e cópias de segurança após 30 dias. Esses prazos precisam de aprovação antes de qualquer expurgo de produção. Dados de projetos ativos exigem avaliação separada. Pedidos de exclusão têm prioridade e incluem as cópias de segurança.

`node scripts/retention-plan.mjs REFERENCIA` gera consultas de contagem e comandos de exclusão comentados. O script não conecta ao banco. Revise o plano, confirme o ambiente e a autorização, execute em transação e registre a comprovação. Um lote que contenha referências do projeto pode ser removido integralmente. Preserve os demais eventos e reconcilie a cobertura.

## Backup e restauração

Use a recuperação pontual do Durable Object e as ferramentas administrativas autorizadas para exportar uma cópia. Criptografe a cópia e restrinja o acesso. Registre data, ambiente e checksum. Restaure em banco isolado e compare contagens, chaves e revisões. O teste automatizado cobre restauração SQLite sintética. A restauração remota precisa de validação própria antes de importar dados reais.

## Publicação independente

1. Execute os testes locais e compile com `npm run build` e `node scripts/cloud-build.mjs`.
2. Configure o Worker com a configuração de `wrangler.example.jsonc` e os três secrets descritos no README.
3. Configure `APP_ORIGIN` com a origem HTTPS exata do site e confirme a criação do Durable Object SQLite.
4. Compile o frontend com `node scripts/netlify-build.mjs` e publique `netlify-dist` no Netlify.
5. Verifique as rotas privadas, login, logout, token revogado e fluxo de ingestão sintética antes de autorizar coleta real.

O armazenamento Cloudflare tem recuperação pontual conforme a disponibilidade do plano. Mantenha cópias verificadas e restritas. Não execute expurgos sem autorização.

## Transporte diário de métricas (desativado por padrão)

Além do lote pontual já autorizado, a rotina existente pode encaminhar metadados a um namespace privado dedicado `DAILY_KV`. Nenhum cliente do painel pode configurar a política: a ativação requer `DAILY_METRICS_ENABLED=true`, `DAILY_METRICS_MODE=producao` e `DAILY_METRICS_FROM=AAAAMMDD` na configuração administrada do Worker. A opção só é válida em produção com os bindings `PROD_KV` e `DATA` já existentes. Não alterar o controle de lotes pontuais.

- Em America/Fortaleza, o Worker recebe `real-daily-AAAAMMDD` da rodada das 19h30; retoma até as 06h do dia seguinte. Até 30 projetos distintos e 80 eventos; `reason` tem limite de 120 caracteres. Enviar cadastro/atualização apenas com chave estável e revisão conferida; não recriar fatos já gravados com novos IDs.
- Escrever via conector autenticado em `inbox:<batchId>:01`. Para confirmação de idempotência ou recuperação autorizada, usar `inbox:<batchId>:02` com os mesmos bytes. Consultar `receipt:<batchId>:01` ou `:02` e `panel:current` no namespace diário. Um recibo perdido depois de persistir é recuperado como reenvio, não duplica a contagem. Conteúdo diferente com ID já persistido recebe 409.
- `panel:current.lastBatch` identifica horário e cobertura do último lote diário processado. `lastSyncAt` continua reservado para coleta completa. Coleta parcial não é falha de transporte, mas não equivale a cobertura integral. Sem recibo, preservar a chave e informar pendência; não reenviar mensagens da 99Freelas.
- Homologação usa Worker, KV e Durable Object isolados, `DAILY_METRICS_MODE=homologacao`, sem `PROD_KV`. Só consome `synthetic-daily-AAAAMMDD` com eventos marcados como sintéticos, e a interface HTTP retorna 404. Não encaminhar dados da conta real. Para suspender, desativar a entrada diária sem apagar o histórico ou mudar a rotina de follow-ups.
