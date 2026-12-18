# Incidentes desta implementação

Os três registros abaixo correspondem a erros encontrados e corrigidos durante este trabalho. Nenhum commit foi criado nesta execução, conforme solicitado; por isso não há hashes reais para registrar. Depois que o operador criar commits separados contendo cada proteção, preencha a coluna de hash com o identificador real e confirme-o com `git show --stat <hash>`.

| Incidente real | Mudança no harness que evita repetição | Hash real do commit |
|---|---|---|
| Um serviço de anexos conhecia `Request` do Express e importava erros da camada HTTP. | G6 analisa imports AST, incluindo imports de tipo; ESLint barra `any`. A dependência foi removida do serviço. | Pendente: preencher após o commit do operador que inclui a correção e os gates. |
| Uma rota criava o cliente OpenAI e lia credenciais diretamente, fora de `integrations/`. | G7 analisa imports AST do pacote `openai`; a rota passou a chamar a integração existente. | Pendente: preencher após o commit do operador que inclui a correção e os gates. |
| Duas cópias disputavam endereços fixos e a seed criava contas e chamados novamente. | P1 barra endpoints/diretórios locais; P2 exige seed idempotente; `bin/start.sh` deriva portas e usa banco e uploads isolados por hash da worktree. | Pendente: preencher após o commit do operador que inclui a correção e os gates. |
