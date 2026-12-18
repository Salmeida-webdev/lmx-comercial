// Gera um plano SQL para revisão. Nunca conecta ao banco ou executa exclusões.
const id=process.argv[2];
if(!id||!/^[a-zA-Z0-9_.-]{1,90}$/.test(id)){console.error('Informe uma referência de projeto válida.');process.exit(1)}
const match="json_extract(payload, '$.projectId') = '"+id+"'";
console.log(`-- Plano de expurgo do projeto ${id}. Revisar e autorizar antes da execução.
SELECT COUNT(*) AS eventos FROM event_log WHERE ${match};
SELECT COUNT(*) AS lotes FROM ingest_batches b WHERE EXISTS (
 SELECT 1 FROM json_each(b.result, '$.results') j JOIN event_log e
 ON e.event_key = json_extract(j.value, '$.key') AND e.source = b.source
 WHERE json_extract(e.payload, '$.projectId') = '${id}'
);
-- Após autorização, executar em uma transação no banco correto.
-- Os comandos abaixo estão comentados por segurança.
-- DELETE FROM ingest_batches WHERE EXISTS (
--  SELECT 1 FROM json_each(ingest_batches.result, '$.results') j JOIN event_log e
--  ON e.event_key = json_extract(j.value, '$.key') AND e.source = ingest_batches.source
--  WHERE json_extract(e.payload, '$.projectId') = '${id}'
-- );
-- DELETE FROM event_log WHERE ${match};
-- Conferir contagens, referências, backups e registro da autorização.
`);
