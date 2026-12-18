# Balcão

Central de chamados com API Express/Prisma, worker independente de triagem e interface React/Vite. O modo de IA padrão é fake e classifica por palavras-chave, sem chave externa.

## Pré-requisitos

- Linux ou macOS, Git, Node.js LTS (22 ou superior) e Docker com `docker compose`.
- O primeiro start baixa dependências npm e a imagem oficial `postgres:16`; precisa de acesso ao registry npm e ao Docker.
- Não é necessário criar `.env`, iniciar o Postgres manualmente ou instalar pacotes globalmente.

## Como rodar

Na raiz do clone ou da worktree:

```bash
npm start
npm stop
```

`npm start` instala cada projeto com `npm ci`, gera um compose privado, inicia o Postgres, aplica migrations, executa a seed repetível, inicia API, worker e web em processos separados e instala o hook de commit. A saída mostra URL da API, URL do front, identificação/porta do banco, pasta de uploads e PID de cada processo. Logs e PIDs ficam em `.balcao-runtime/`.

Cada cópia deriva portas e nome do projeto Docker do hash do caminho absoluto da worktree. Cada Postgres tem projeto, volume e porta próprios; os uploads ficam em `.balcao-runtime/uploads`. O web recebe `VITE_API_URL` da mesma worktree. Rodar `npm start` de novo substitui apenas os PIDs registrados naquela cópia e mantém a base para a migration e seed repetíveis. `npm stop` encerra os PIDs que pertencem àquela raiz e remove apenas o projeto/volume Postgres correspondente; os uploads e logs são preservados.

## Contas da seed

| Papel | E-mail | Senha |
|---|---|---|
| Admin | `admin@balcao.dev` | `Admin@123` |
| Atendente | `agente@balcao.dev` | `Agente@123` |
| Cliente | `cliente@balcao.dev` | `Cliente@123` |

## Gates

Rode todos de uma vez:

```bash
npm run gates
```

O comando executa cada verificação mesmo quando outra falha e imprime uma linha por violação com ID e arquivo. Sai diferente de zero se houver falha.

| Regra | Proteção | Ferramenta |
|---|---|---|
| G1 | Typecheck da API e do web | TypeScript (`tsc`) |
| G2 | Lint sem erros, warnings, `any` explícito ou símbolos sem uso | ESLint + typescript-eslint |
| G3 | Testes unitários `api/src/**/*.test.ts` | Vitest |
| G4 | Rotas sem Prisma/repositórios | AST do TypeScript |
| G5 | Ambiente só na configuração central de cada app | AST do TypeScript |
| G6 | Serviços sem Express, Multer ou HTTP | AST do TypeScript, incluindo `import type` |
| G7 | OpenAI somente em integrations | AST do TypeScript |
| G8 | Web sem imports da API | AST do TypeScript, incluindo `import type` |
| G9 | Sem ciclos em API e web | Madge |
| G10 | Sem arquivos/exports/dependências sem uso em API e web | Knip |
| P1 | Sem endpoint ou diretório local fixo no código de aplicação | AST/varredura de fontes |
| P2 | Seed segura para novas execuções | Verificação do fluxo da seed |

Os exemplos versionados das duas regras próprias estão em `docs/gates/exemplos/`. Para provar P1 e depois desfazer:

```bash
git apply docs/gates/exemplos/P1.patch
npm run gates
git apply --reverse docs/gates/exemplos/P1.patch
```

Repita com `P2.patch` para verificar P2. A motivação e o contrato de cada regra estão em [`docs/gates/README.md`](docs/gates/README.md). O hook `.githooks/pre-commit` executa o mesmo comando de gates antes de cada commit; `npm start` define `core.hooksPath` nesta worktree.

Outros comandos úteis:

```bash
npm run typecheck
npm run lint
npm run test:unit
npm run build
```

Os testes de integração continuam disponíveis em `api/` e exigem um banco configurado à parte. A suíte blackbox pode ser executada contra uma API já iniciada:

```bash
cd blackbox && npm ci && API_URL=http://127.0.0.1:<porta-api> npm test
```

## Decisões de arquitetura e isolamento

- O compose local original permanece, mas `bin/start.sh` usa um arquivo compose gerado e um project name do hash da worktree. Cada cópia tem container, volume, porta de Postgres, banco e uploads isolados. API e worker usam a URL da base daquela cópia.
- O ponto de composição em `api/src/container.ts` reúne implementações de repositório e injeta serviços nas rotas. HTTP mantém serialização/respostas; regras ficam em services; Prisma está em repositories; OpenAI está em integrations.
- `api/src/config/env.ts` centraliza as variáveis da API. `web/src/config/env.ts` é o único módulo que lê `import.meta.env`; os tipos de ticket usados pelo web pertencem ao próprio web.
- A seed usa `upsert` para as três contas fixas e só cria os chamados de demonstração quando a tabela está vazia.
- As violações existentes corrigidas foram acesso ao Prisma pelas rotas, ambiente lido em vários módulos, dependências HTTP nos serviços, OpenAI em rota, imports do web para a API, ciclo de serviços, `any`, e símbolos/arquivos/dependências sem uso.
- `AGENTS.md` agora é um índice curto e operacional; este README guarda o fluxo humano detalhado, e `CLAUDE.md` aponta para as instruções únicas.

## Incidentes

O registro de incidentes e a situação dos hashes estão em [`docs/incidentes.md`](docs/incidentes.md). Não foram criados commits nesta execução; o operador preencherá os hashes reais depois de incorporar cada proteção em commits verificáveis.
