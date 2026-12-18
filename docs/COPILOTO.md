# Acesso de serviço do Segundo Copiloto

## Contrato

- `GET /api/copilot/summary` aceita somente o token de leitura em `Authorization: Bearer`. O parâmetro opcional `days` aceita 0, 7, 30 ou 90.
- A resposta contém indicadores agregados, fila de até 100 marcos com identificadores e prazos, até 30 resultados de lotes e a última sincronização completa. Os sinalizadores indicam cortes. Conversas, títulos, evidências e eventos brutos não são retornados.
- `POST /api/ingest` aceita o token de escrita do Copiloto para lotes schema 1 da 99Freelas. São permitidos eventos de projeto, proposta, mensagem registrada, avanço, aceite, garantia, encerramento, marco, tentativa e perfil. O serviço valida os eventos e preserva a idempotência por lote.
- A credencial legada `INGEST_TOKEN` permanece disponível para a integração anterior. Não a entregue ao Copiloto. A credencial de leitura não grava e a de escrita não consulta. Tokens iguais entre si ou ao legado são recusados para o Copiloto.
- Não existem rotas de administração, exclusão ou envio de mensagens à plataforma para estas credenciais. O registro de mensagens representa apenas observações já autorizadas.

## Configuração segura

1. Gere dois valores aleatórios independentes de pelo menos 32 caracteres. Configure os secrets `COPILOT_READ_TOKEN` e `COPILOT_WRITE_TOKEN` no Worker.
2. No cofre do executor autorizado do Copiloto, injete os valores correspondentes como `LMX_COPILOT_READ_TOKEN` e `LMX_COPILOT_WRITE_TOKEN`. Nunca coloque valores no repositório, prompts, URLs, logs ou comandos salvos. Se o executor não oferecer injeção de segredos, mantenha a integração desativada.
3. No executor com Node 24, use `node scripts/copilot-client.mjs read` para consulta e `node scripts/copilot-client.mjs write < lote.json` para um lote autorizado. O cliente restringe a origem ao domínio de produção e não segue redirecionamentos. O arquivo de lote deve ficar em armazenamento protegido.
4. Para revogar, remova ou rotacione o secret correspondente no Worker e no cofre do executor. Os tokens são independentes. Teste uma credencial antiga após a rotação.
5. Valide antes da produção em um Worker e Durable Object exclusivos de homologação, com segredos próprios. O teste automatizado usa HTTP local e SQLite em memória, com o mesmo cliente e dados sintéticos. Ele não comprova acesso do Dot ao cofre.

## Limites operacionais

O código não coleta dados da 99Freelas, não envia mensagens e não altera a rotina das 19h30. A configuração do cofre e a execução pelo Copiloto precisam ser verificadas no executor real. A rota humana e seu login continuam independentes.
