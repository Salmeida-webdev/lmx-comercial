# LMX Comercial 99Freelas

Painel privado de acompanhamento comercial. O site está em [lmxcomercial.netlify.app](https://lmxcomercial.netlify.app/). O painel não envia mensagens nem altera propostas na 99Freelas.

## Arquitetura

- A Netlify publica a interface e encaminha /api e /auth ao Worker.
- O Worker valida a sessão humana e os lotes. O Durable Object com SQLite conserva eventos, revisões e resultados de ingestão.
- Um KV exclusivo transporta lotes autorizados do Copiloto. O Worker consulta a caixa por agendamento e grava recibos e um resumo agregado no KV. Não há rota HTTP pública para o KV.
- A autorização de cada lote é configurada separadamente em control:approved-batch. O Worker não coleta dados da plataforma.
- O laboratório usa recursos independentes e deve permanecer isolado.

## Desenvolvimento

Requer Node.js 24 e Bash.

    npm test
    node scripts/cloud-build.mjs
    node scripts/netlify-build.mjs
    npm run validate

Os testes usam SQLite em memória ou arquivos temporários e um KV simulado. Dados sintéticos não devem ser enviados à produção.

## Operação

Consulte [docs/OPERACAO.md](docs/OPERACAO.md) e [docs/TRANSPORTE-KV.md](docs/TRANSPORTE-KV.md). Os segredos de sessão e de ingestão permanecem no Worker. Nunca versione seus valores.
