# Incidentes desta implementação

Os três registros abaixo correspondem a erros encontrados e corrigidos durante este trabalho. O commit `061d62afbab011101fed6b91657c2f81d416d837` contém as proteções; confirme-o com `git show --stat 061d62afbab011101fed6b91657c2f81d416d837`.

| Incidente real | Mudança no harness que evita repetição | Hash real do commit |
|---|---|---|
| Um serviço de anexos conhecia `Request` do Express e importava erros da camada HTTP. | G6 analisa imports AST, incluindo imports de tipo; ESLint barra `any`. A dependência foi removida do serviço. | `061d62afbab011101fed6b91657c2f81d416d837` |
| Uma rota criava o cliente OpenAI e lia credenciais diretamente, fora de `integrations/`. | G7 analisa imports AST do pacote `openai`; a rota passou a chamar a integração existente. | `061d62afbab011101fed6b91657c2f81d416d837` |
| Duas cópias disputavam endereços fixos e a seed criava contas e chamados novamente. | P1 barra endpoints/diretórios locais; P2 exige seed idempotente; `bin/start.sh` deriva portas e usa banco e uploads isolados por hash da worktree. | `061d62afbab011101fed6b91657c2f81d416d837` |
