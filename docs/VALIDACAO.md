# Validação

Execute `npm test` para validar a compilação e os testes automatizados. A suíte cobre autorização, sessões, isolamento da demonstração, migrações SQLite, ingestão idempotente, regras de métricas e cadências, e restauração local.

Os testes de armazenamento simulam a interface de Durable Objects com SQLite local. A confirmação remota exige testar o Worker, o login no domínio publicado, a leitura privada e a gravação autorizada. O teste de restauração local não comprova a recuperação remota.

Revise a interface em 320, 360, 390, 768, 1024 e 1280 px, incluindo navegação, filtros, diálogos e relatórios. A demonstração pública usa dados sintéticos. A coleta real permanece desativada até validação e aceite do meio autorizado de coleta.
