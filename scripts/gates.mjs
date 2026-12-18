import { spawnSync } from 'node:child_process'
import madge from 'madge'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'

const root = process.cwd()
const violations = []
const report = (id, file, detail = '') => violations.push(`${id} ${file}${detail ? ` ${detail}` : ''}`)
const run = (command, args, cwd = root) => spawnSync(command, args, { cwd, encoding: 'utf8' })
const collect = (dir, allowed) => {
  const found = []
  for (const name of readdirSync(dir)) {
    const full = path.join(dir, name)
    if (name === 'node_modules' || name === 'dist' || name.startsWith('.')) continue
    if (statSync(full).isDirectory()) found.push(...collect(full, allowed))
    else if (allowed.test(name)) found.push(full)
  }
  return found
}
const rel = (file) => path.relative(root, file).split(path.sep).join('/')
const sourceFiles = [...collect(path.join(root, 'api/src'), /\.(ts|tsx)$/), ...collect(path.join(root, 'web/src'), /\.(ts|tsx)$/)]
const parse = (file) => ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
const importsOf = (source) => {
  const imports = []
  const visit = (node) => {
    if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text)
    if (ts.isExportDeclaration(node) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) imports.push(node.moduleSpecifier.text)
    if (ts.isCallExpression(node) && (node.expression.kind === ts.SyntaxKind.ImportKeyword || node.expression.getText(source) === 'require') && node.arguments[0] && ts.isStringLiteral(node.arguments[0])) imports.push(node.arguments[0].text)
    ts.forEachChild(node, visit)
  }
  visit(source)
  return imports
}
const resolveImport = (file, specifier) => {
  if (!specifier.startsWith('.')) return null
  const base = path.resolve(path.dirname(file), specifier)
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, 'index.ts'), path.join(base, 'index.tsx')]) if (existsSync(candidate)) return candidate
  return null
}

// AST dependency and environment boundaries; import type and dynamic imports are included.
for (const file of sourceFiles) {
  const source = parse(file)
  const imports = importsOf(source)
  for (const specifier of imports) {
    const target = resolveImport(file, specifier)
    const fromHttp = rel(file).startsWith('api/src/http/')
    if (fromHttp && (specifier === '@prisma/client' || (target && rel(target).startsWith('api/src/repositories/')))) report('G4', rel(file))
    if (rel(file).startsWith('api/src/services/') && (['express', 'multer'].includes(specifier) || (target && rel(target).startsWith('api/src/http/')))) report('G6', rel(file))
    if (specifier === 'openai' && !rel(file).startsWith('api/src/integrations/')) report('G7', rel(file))
    if (target && rel(file).startsWith('web/') && rel(target).startsWith('api/')) report('G8', rel(file))
  }
  const visit = (node) => {
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'process' && node.expression.expression.kind === ts.SyntaxKind.Identifier && node.expression.expression.text === 'process' && !rel(file).startsWith('api/src/config/')) report('G5', rel(file))
    if (ts.isPropertyAccessExpression(node) && node.name.text === 'env' && ts.isMetaProperty(node.expression) && node.expression.keywordToken === ts.SyntaxKind.ImportKeyword && !rel(file).startsWith('web/src/config/')) report('G5', rel(file))
    ts.forEachChild(node, visit)
  }
  visit(source)
}

// P1 prevents reintroducing shared local endpoints or upload paths.
for (const file of sourceFiles) {
  if (rel(file).includes('/config/')) continue
  const content = readFileSync(file, 'utf8')
  if (/localhost|127\.0\.0\.1|\/tmp\/balcao\/uploads/.test(content)) report('P1', rel(file))
}

// P2 keeps the deterministic seed safe to rerun.
const seed = readFileSync(path.join(root, 'api/prisma/seed.ts'), 'utf8')
if (!seed.includes('prisma.user.upsert') || seed.includes('prisma.user.create') || !seed.includes('prisma.ticket.count()')) report('P2', 'api/prisma/seed.ts')

// Run every executable check even after earlier failures.
for (const [id, args, cwd] of [
  ['G1', ['--noEmit', '-p', 'api/tsconfig.json'], root],
  ['G1', ['--noEmit', '-p', 'web/tsconfig.json'], root],
]) {
  const result = run('npx', ['tsc', ...args], cwd)
  if (result.status !== 0) {
    const output = `${result.stdout}\n${result.stderr}`
    const matches = [...output.matchAll(/((?:api|web)\/[^(:\s]+\.(?:tsx?|d\.ts))\((\d+),(\d+)\): error TS\d+: ([^\n]+)/g)]
    if (matches.length) for (const match of matches) report(id, match[1])
    else report(id, cwd === root && args.at(-1).startsWith('api/') ? 'api' : 'web')
  }
}

const eslint = run('npx', ['eslint', 'api/src', 'web/src', '--max-warnings=0', '-f', 'json'])
if (eslint.status !== 0) {
  try {
    for (const result of JSON.parse(eslint.stdout)) if (result.errorCount + result.warningCount > 0) report('G2', rel(result.filePath))
  } catch { report('G2', 'api/src') }
}

const tests = run('npm', ['test', '--', '--reporter=dot'], path.join(root, 'api'))
if (tests.status !== 0) {
  const failedFiles = [...new Set([...`${tests.stdout}\n${tests.stderr}`.matchAll(/(?:FAIL|❯)\s+(?:api\/)?(src\/[^\s()]+\.test\.ts)/g)].map((match) => match[1]))]
  for (const file of failedFiles.length ? failedFiles : ['src']) report('G3', `api/${file}`)
}

for (const base of ['api/src', 'web/src']) {
  try {
    const graph = await madge(base, { fileExtensions: ['ts', 'tsx'] })
    for (const cycle of graph.circular()) for (const file of cycle) report('G9', `${base}/${file}`)
  } catch {
    report('G9', base)
  }
}

const knip = run('npx', ['knip', '--workspace', 'api', '--workspace', 'web', '--reporter', 'json', '--no-progress'])
if (knip.status !== 0) {
  try {
    const parsed = JSON.parse(knip.stdout)
    for (const issue of parsed.issues ?? []) {
      for (const entry of issue.files ?? []) report('G10', entry.name)
      for (const entry of issue.exports ?? []) report('G10', issue.file, entry.name)
      for (const entry of issue.types ?? []) report('G10', issue.file, entry.name)
      for (const entry of [...(issue.dependencies ?? []), ...(issue.devDependencies ?? [])]) report('G10', issue.file, entry.name)
      for (const entry of issue.binaries ?? []) report('G10', issue.file, entry.name)
      for (const entry of issue.unresolved ?? []) report('G10', issue.file, entry.name)
    }
  } catch { report('G10', 'api/package.json') }
}

for (const violation of [...new Set(violations)].sort()) console.log(violation)
if (violations.length) process.exitCode = 1
else console.log('G1-G10 P1-P2 OK')
