# LMX Comercial

Painel de acompanhamento comercial 99Freelas da LMX. A interface exige autenticação para dados reais e ficam em armazenamento SQLite isolado na Cloudflare. O painel não envia mensagens nem cria propostas.

## Desenvolvimento

Requer Node.js 24 e Bash.

    npm test
    npm run dev
    npm run build
    node scripts/cloud-build.mjs
    node scripts/netlify-build.mjs

## Arquitetura

- Netlify publica a interface estática e encaminha as rotas `/api` e `/auth` ao Worker.
- Cloudflare Workers executa a API e autenticação. Um Durable Object com SQLite mantém eventos, revisões, lotes, auditoria e limites de acesso em namespace dedicado.
- `drizzle/` contém migrações SQL aplicadas em ordem no armazenamento.
- Exemplos sintéticos existem apenas nos testes isolados.
- `scripts/collector.mjs` transporta lotes autorizados por HTTPS. Não coleta nem envia mensagens automaticamente.

## Configuração

O arquivo `wrangler.example.jsonc` descreve o Worker e seu armazenamento. Compile antes de publicar. Configure `LOGIN_KEY_SHA256`, `SESSION_SECRET` e `INGEST_TOKEN` como secrets no Worker. Use uma chave de acesso aleatória de pelo menos 32 bytes, seu SHA-256 hexadecimal, e segredos independentes para sessão e ingestão. Nunca versione valores. `APP_ORIGIN` deve coincidir exatamente com a origem HTTPS do site.

A interface usa a origem pública do Worker indicada em `scripts/netlify-build.mjs`. Para outro ambiente, configure `WORKER_ORIGIN` no build do Netlify. O acesso privado usa a chave de acesso na tela de entrada. A sessão dura até oito horas. Para revogar sessões, troque `SESSION_SECRET`. Para revogar o coletor, troque `INGEST_TOKEN`.

## Operação

Consulte `docs/OPERACAO.md` para ingestão, recuperação e retenção. Execute `npm test` antes de publicar. Os testes locais simulam a interface de armazenamento Cloudflare usando SQLite e verificam isolamento, autorização, reenvio e restauração. A verificação remota deve confirmar o acesso ao Worker, o login e as rotas do site.

## Acesso do Copiloto

O código oferece credenciais independentes para consulta resumida e ingestão limitada. A ativação depende da configuração segura no Worker e no executor do Copiloto. Consulte `docs/COPILOTO.md` antes de ativar. O login humano continua obrigatório para o painel.
