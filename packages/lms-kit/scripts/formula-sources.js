/**
 * Genera src/sheet/sources.js: el código de cada función de la planilla, tal como está en
 * @formulajs/formulajs (MIT) o en src/sheet/, con las funciones auxiliares que usa.
 *
 *   node scripts/formula-sources.js          regenera el archivo
 *
 * Los tests comparan el archivo con lo que genera `buildSources()`, así que hay que regenerarlo al
 * cambiar una función del catálogo o del motor.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { CATALOG } from "../src/sheet/catalog.js"
import { FORMULAJS } from "../src/sheet/formula-index.js"
import { lookupFunction } from "../src/sheet/functions.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SHEET_DIR = path.resolve(HERE, "../src/sheet")
const OUTPUT = path.join(SHEET_DIR, "sources.js")

// Archivos donde buscar auxiliares: primero los de formulajs, después los nuestros.
const FORMULAJS_FILE = fileURLToPath(import.meta.resolve("@formulajs/formulajs"))
const FORMULAJS_VERSION = JSON.parse(fs.readFileSync(path.resolve(path.dirname(FORMULAJS_FILE), "../../package.json"), "utf8")).version
const SOURCE_FILES = [FORMULAJS_FILE, path.join(SHEET_DIR, "functions.js"), path.join(SHEET_DIR, "engine.js")]

const DECL = /^(?:export\s+)?(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)/

/** Cuenta (, [ y { sin contar lo que hay en textos; alcanza para el código de estos archivos. */
const openness = (line) => {
  let n = 0
  let quoted = null
  for (const ch of line) {
    if (quoted) { if (ch === quoted) quoted = null; continue }
    if (ch === '"' || ch === "'" || ch === "`") quoted = ch
    else if ("([{".includes(ch)) n++
    else if (")]}".includes(ch)) n--
  }
  return n
}

/** Declaraciones de nivel superior de un archivo: nombre -> código (sin "export"). */
function topLevelDecls(file) {
  const lines = fs.readFileSync(file, "utf8").split("\n")
  const decls = new Map()
  for (let i = 0; i < lines.length; i++) {
    const m = DECL.exec(lines[i])
    if (!m || decls.has(m[1])) continue
    let end = i
    // Una función, o una declaración que no cierra en su línea, termina en la línea que cierra en columna 0.
    if (openness(lines[i]) !== 0) {
      while (end + 1 < lines.length && !/^[})\]]/.test(lines[end + 1])) end++
      if (end + 1 < lines.length) end++
    }
    decls.set(m[1], lines.slice(i, end + 1).join("\n").replace(/^export\s+/, ""))
    i = end
  }
  return decls
}

const DECLS = new Map()
for (const file of SOURCE_FILES) {
  for (const [name, code] of topLevelDecls(file)) if (!DECLS.has(name)) DECLS.set(name, code)
}

/** El código sin comentarios ni textos, para buscar nombres sin confundirlos con palabras de un texto. */
function codeOnly(code) {
  return code
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/\/\/[^\n]*/g, "")
    .replace(/'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/g, '""')
}

/** Nombres que `code` declara por su cuenta (variables, parámetros): no son auxiliares globales. */
function localNames(stripped) {
  const names = new Set()
  for (const m of stripped.matchAll(/\b(?:const|let|var|function)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1])
  for (const m of stripped.matchAll(/\(([^()]*)\)\s*=>/g)) for (const p of m[1].match(/[A-Za-z_$][\w$]*/g) ?? []) names.add(p)
  for (const m of stripped.matchAll(/([A-Za-z_$][\w$]*)\s*=>/g)) names.add(m[1])
  const header = /^[^(]*\(([^)]*)\)/.exec(stripped)
  for (const p of header?.[1].match(/[A-Za-z_$][\w$]*/g) ?? []) names.add(p)
  return names
}

/** Declaraciones que usa `code`, directa o indirectamente, en orden de dependencia. */
function helpersOf(code, found = new Map(), selfName = "") {
  const stripped = codeOnly(code)
  const locals = localNames(stripped)
  // Un nombre precedido de "." es una propiedad, no una variable.
  const ids = new Set(stripped.match(/(?<![\w$.])[A-Za-z_$][\w$]*/g) ?? [])
  for (const id of ids) {
    if (id === selfName || locals.has(id) || found.has(id) || !DECLS.has(id)) continue
    const body = DECLS.get(id)
    found.set(id, body)
    helpersOf(body, found, selfName)
  }
  return found
}

/** Convierte el texto de una función (método, flecha o function) en una declaración. */
function declare(name, src) {
  if (/^(async\s+)?function\s*\*?\s*[A-Za-z_$]/.test(src)) return src
  if (/^(async\s+)?function\b/.test(src)) return `const ${name} = ${src}`
  if (/^(async\s+)?(\(|[A-Za-z_$][\w$]*\s*=>)/.test(src)) return `const ${name} = ${src}`
  return `function ${src}` // método de objeto: IF(...) {...}
}

/** Funciones que necesitan la planilla (TABLA usa Sheet.withValues): no tienen código aparte. */
const WITHOUT_SOURCE = new Set(["TABLA"])

/** Nombres de las funciones con código: las escritas a mano y todas las de formulajs. */
export const sourceNames = () => [...new Set([...Object.keys(CATALOG), ...Object.keys(FORMULAJS)])]
  .filter((name) => !WITHOUT_SOURCE.has(name))
  .sort()

/**
 * Código de una función: el nombre en la implementación, sus auxiliares (por nombre, para que se
 * compartan entre funciones) y la declaración principal.
 */
function sourceOf(key) {
  const { name, impl } = lookupFunction(key)
  const main = declare(name, impl.toString())
  const helpers = [...helpersOf(main, new Map(), name).keys()]
  return { name, helpers, main }
}

/** Texto de src/sheet/sources.js. */
export function buildSources() {
  const sources = {}
  const used = new Map() // auxiliar -> código, una sola vez para todas las funciones
  for (const key of sourceNames()) {
    const src = sourceOf(key)
    for (const h of src.helpers) used.set(h, DECLS.get(h))
    sources[key] = src
  }
  const helperLines = [...used].map(([name, code]) => `  ${JSON.stringify(name)}: ${JSON.stringify(code)},`)
  const sourceLines = Object.entries(sources).map(([key, { name, helpers, main }]) =>
    `  ${JSON.stringify(key)}: { name: ${JSON.stringify(name)}, helpers: ${JSON.stringify(helpers)}, main: ${JSON.stringify(main)} },`)
  return [
    "// Generado por scripts/formula-sources.js. No editar a mano.",
    `// Código de @formulajs/formulajs ${FORMULAJS_VERSION} (licencia MIT) y de src/sheet/, tal como está.`,
    "// Cada función lista sus auxiliares por nombre; sourceOf() los junta con su código.",
    "const HELPERS = {",
    ...helperLines,
    "}",
    "",
    "export const SOURCES = {",
    ...sourceLines,
    "}",
    "",
    "/** Código de una función de la planilla, con sus auxiliares, o `undefined` si no tiene. */",
    "export function sourceOf(key) {",
    "  const src = SOURCES[key]",
    "  if (!src) return undefined",
    "  return [`// ${key} → ${src.name}`, ...src.helpers.map((h) => HELPERS[h]), src.main].join(\"\\n\\n\")",
    "}",
    "",
  ].join("\n")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(OUTPUT, buildSources())
  console.log(`Escrito ${path.relative(process.cwd(), OUTPUT)}`)
}
