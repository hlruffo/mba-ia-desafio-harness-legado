# Balcão: entrada para agentes

## Ambiente

- `npm start` instala dependências travadas, inicia Postgres, API, worker e web, migra e carrega seed; repita para validar idempotência.
- `npm stop` encerra apenas os processos e o Postgres desta worktree.
- A saída do start informa API, front, banco, pasta de uploads e PIDs. Estado/logs ficam em `.balcao-runtime/`.
- Contas: admin `admin@balcao.dev` / `Admin@123`; atendente `agente@balcao.dev` / `Agente@123`; cliente `cliente@balcao.dev` / `Cliente@123`.

## Verificações

- `npm run gates` executa G1–G10 e P1–P2, sem parar na primeira falha.
- `npm run build` compila o front; `npm run test:unit` executa unitários da API.
- O hook `.githooks/pre-commit` é instalado ao subir e bloqueia commits com gates falhando.

## Camadas

- `api/src/http/` traduz HTTP e chama serviços; não acessa Prisma nem repositórios.
- `api/src/services/` contém regras de negócio, sem Express, Multer ou HTTP.
- `api/src/repositories/` implementa acesso Prisma; `api/src/integrations/` contém integrações externas, inclusive OpenAI.
- Ambiente da API vem de `api/src/config/`; ambiente do web vem de `web/src/config/`.
- Contratos compartilhados do web ficam em `web/src/api/domain-types.ts`, sem importar código da API.

## Detalhes

- Regras, ferramentas e exemplos próprios: `docs/gates/README.md`.
- Decisões e fluxo completo de operação: `README.md`.
- Aprendizados desta sessão e hashes a registrar pelo operador: `docs/incidentes.md`.
