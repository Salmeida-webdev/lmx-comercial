# Transporte privado de lotes

O Worker consulta o KV dedicado a cada cinco minutos. Essa tarefa movimenta lotes já autorizados e não coleta dados nem envia mensagens. O SQLite do Durable Object é o armazenamento definitivo.

## Autorização

Após aprovação humana da coleta, o operador grava control:approved-batch no KV de produção. O objeto contém batchId, maxProjects (1 a 30), expiresAt (data UTC ISO) e, opcionalmente, sha256 do JSON canônico. O operador escolhe o ID antes da coleta. O Copiloto não deve alterar a chave de controle. A autorização expirada impede novas gravações. Uma autorização para coleta não autoriza recorrência.

## Formato

O Copiloto grava inbox:<batchId>:<submissionId> com o objeto JSON de esquema 1 usado por /api/ingest. A origem é 99freelas, com batchId, completeness (completa, parcial ou falha), collectedAt UTC e events. Cada evento inclui type, key estável, occurredAt, collectedAt, evidence opaca e data conforme validateEvent em src/model.js. A revisão opcional começa em 1. O limite é de 80 eventos e 128000 bytes. Não inclua mensagens integrais, contatos ou credenciais.

Use um novo submissionId para repetir o mesmo lote. Consulte receipt:<batchId>:<submissionId> e panel:current. O recibo informa status, accepted, rejected, duplicates, replayed e eventCount. O resumo contém contagens e indicadores agregados. A consistência do KV é eventual. A ausência de recibo não significa sucesso. Reutilize exatamente o lote e o ID após falha. Um ID de lote com conteúdo diferente é rejeitado pelo SQLite.

O JSON canônico para sha256 ordena recursivamente as chaves dos objetos, preserva a ordem dos arrays e usa a serialização JSON do JavaScript sem espaços. O hash é SHA-256 dos bytes UTF-8.

## Revogação e limites

Para revogar a autorização, remova ou expire control:approved-batch. A propagação do KV é eventual. Para bloqueio imediato, interrompa a tarefa agendada do Worker e verifique invocações em andamento. Nenhuma dessas ações foi executada automaticamente. A permissão do conector Cloudflare depende da conta conectada e deve ser revisada separadamente. Não conceda acesso adicional sem aprovação.
