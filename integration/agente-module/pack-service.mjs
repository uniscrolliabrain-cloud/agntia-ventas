import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

const root = fileURLToPath(new URL('../../', import.meta.url))
const requireCompiler = createRequire(new URL('../../packages/contracts/package.json', import.meta.url))
const ts = requireCompiler('typescript')
const { artifacts } = JSON.parse(readFileSync(new URL('./manifest.json', import.meta.url), 'utf8'))
const output = process.argv[2]
if (!output || process.argv.length !== 3) {
  throw new Error('Usage: node integration/agente-module/pack-service.mjs <new-output-directory>')
}

const destination = resolve(output)
if (existsSync(destination)) throw new Error('Choose a new output directory')
mkdirSync(dirname(destination), { recursive: true })
const staging = mkdtempSync(join(dirname(destination), '.agntia-pack-'))
const bundles = join(staging, 'bundles')

function localImports(file) {
  const original = readFileSync(file, 'utf8')
  const syntax = ts.createSourceFile(file, original, ts.ScriptTarget.Latest, true)
  const edits = []
  function rewrite(literal) {
    if (!literal || !ts.isStringLiteral(literal) || !/^\.\.?\//.test(literal.text)) return
    const base = literal.text.replace(/\.tsx?$/, '.js')
    if (base !== literal.text || /\.[a-z0-9]+$/i.test(base)) {
      if (base !== literal.text) edits.push([literal.getStart(syntax), literal.end, JSON.stringify(base)])
      return
    }
    const match = [base + '.js', base + '/index.js'].find((p) => existsSync(resolve(dirname(file), p)))
    if (!match) throw new Error('Unresolved emitted relative import in ' + file + ': ' + base)
    edits.push([literal.getStart(syntax), literal.end, JSON.stringify(match)])
  }
  function visit(node) {
    if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) rewrite(node.moduleSpecifier)
    if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) rewrite(node.argument.literal)
    if (ts.isCallExpression(node) && node.expression.kind === ts.SyntaxKind.ImportKeyword) rewrite(node.arguments[0])
    ts.forEachChild(node, visit)
  }
  visit(syntax)
  if (edits.length === 0) return
  let rewritten = original
  for (const [start, end, value] of edits.sort((a, b) => b[0] - a[0])) {
    rewritten = rewritten.slice(0, start) + value + rewritten.slice(end)
  }
  writeFileSync(file, rewritten)
}

function compile(source, dist, declarations) {
  const configPath = join(source, 'tsconfig.json')
  const config = ts.readConfigFile(configPath, ts.sys.readFile)
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, '\n'))
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, source, undefined, configPath)
  const files = parsed.fileNames.filter((file) => !/\.(?:test|spec)\.tsx?$/.test(file))
  const options = {
    ...parsed.options,
    rootDir: join(source, 'src'),
    paths: { ...parsed.options.paths, ...declarations },
    outDir: dist,
    declaration: true,
    noEmit: false,
    noEmitOnError: true,
    allowImportingTsExtensions: true,
    rewriteRelativeImportExtensions: true,
    sourceMap: false,
  }
  const host = ts.createCompilerHost(options)
  host.getCurrentDirectory = () => source
  const program = ts.createProgram(files, options, host)
  const result = program.emit()
  const diagnostics = [...parsed.errors, ...ts.getPreEmitDiagnostics(program), ...result.diagnostics]
    .filter((diagnostic) => diagnostic.category === ts.DiagnosticCategory.Error)
  if (diagnostics.length || result.emitSkipped) {
    throw new Error(ts.formatDiagnosticsWithColorAndContext(diagnostics, {
      getCurrentDirectory: () => root, getCanonicalFileName: (file) => file, getNewLine: () => '\n',
    }) || 'TypeScript emit skipped')
  }
  for (const entry of readdirSync(dist, { recursive: true })) {
    if (entry.endsWith('.js') || entry.endsWith('.d.ts')) localImports(join(dist, entry))
  }
}

try {
  mkdirSync(bundles)
  const packages = artifacts.map((artifact) => {
    const source = resolve(root, artifact.sourceDirectory)
    const pkg = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
    if (pkg.name !== artifact.package || pkg.exports?.['.'] !== './src/index.ts') {
      throw new Error('Unexpected package entry point for ' + artifact.package)
    }
    return { source, pkg }
  })
  const versions = new Map(packages.map(({ pkg }) => [pkg.name, pkg.version]))
  const declarations = {}
  for (const [index, { source, pkg }] of packages.entries()) {
    const stage = join(staging, String(index))
    mkdirSync(stage)
    symlinkSync(join(source, 'node_modules'), join(stage, 'node_modules'), 'junction')
    compile(source, join(stage, 'dist'), declarations)
    declarations[pkg.name] = [join(stage, 'dist', 'index.d.ts')]
    const dependencies = Object.fromEntries(Object.entries(pkg.dependencies ?? {}).map(([name, version]) => {
      if (!version.startsWith('workspace:')) return [name, version]
      if (version !== 'workspace:*' || !versions.has(name)) throw new Error('Unresolved workspace dependency ' + name)
      return [name, versions.get(name)]
    }))
    const entry = { types: './dist/index.d.ts', import: './dist/index.js' }
    writeFileSync(join(stage, 'package.json'), JSON.stringify({
      name: pkg.name, version: pkg.version, private: true, type: 'module',
      files: ['dist'], exports: { '.': entry }, dependencies,
    }, null, 2) + '\n')
    execFileSync('npm', ['pack', '--ignore-scripts', '--pack-destination', bundles], { cwd: stage, stdio: 'inherit' })
  }
  // Publish the completed set from the same filesystem.
  if (existsSync(destination)) throw new Error('Output directory appeared during packaging')
  renameSync(bundles, destination)
} finally {
  rmSync(staging, { recursive: true, force: true })
}
