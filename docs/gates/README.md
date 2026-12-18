# Regras próprias dos gates

- **P1 — endereços e diretórios locais não podem reaparecer no código da aplicação.** Evita colisões entre worktrees e anexos compartilhados. A configuração central é a única exceção, pois nela os valores podem ser defaults. Exemplo: `git apply docs/gates/exemplos/P1.patch`; remova com `git apply --reverse docs/gates/exemplos/P1.patch`.
- **P2 — a seed precisa ser repetível.** Contas devem usar `upsert` e chamados de demonstração só entram quando não há registros. Evita falha na segunda subida e duplicação dos dados fixos. Exemplo: `git apply docs/gates/exemplos/P2.patch`; remova com `git apply --reverse docs/gates/exemplos/P2.patch`.

Os exemplos são patches versionados fora das pastas de código. Depois de aplicá-los, `npm run gates` deve falhar com P1 ou P2, respectivamente, e também pode apontar outras consequências como arquivo exportado sem uso.
