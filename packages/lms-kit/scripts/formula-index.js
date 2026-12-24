/**
 * Genera src/sheet/formula-index.js: firma, descripción y categoría de cada función exportada por
 * @formulajs/formulajs, leídas de sus tipos (.d.mts) y su JSDoc.
 *
 *   node scripts/formula-index.js          regenera el archivo
 *
 * Los tests comparan el archivo con lo que genera `buildIndex()`.
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUTPUT = path.resolve(HERE, "../src/sheet/formula-index.js")
// El paquete no exporta sus tipos por ruta: se llega desde el punto de entrada (lib/esm/index.mjs).
const PKG_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.resolve("@formulajs/formulajs"))), "../..")
const TYPES_FILE = path.join(PKG_DIR, "types/esm/index.d.mts")
const FORMULAJS_VERSION = JSON.parse(fs.readFileSync(path.join(PKG_DIR, "package.json"), "utf8")).version

/** Texto del JSDoc que está justo encima de la línea `i`, sin los asteriscos. */
function jsdocAbove(lines, i) {
  let j = i - 1
  if (j < 0 || !lines[j].trim().endsWith("*/")) return []
  const block = []
  for (; j >= 0; j--) {
    block.unshift(lines[j].replace(/^\s*\/?\*+\/?\s?/, "").replace(/\*\/\s*$/, "").trimEnd())
    if (lines[j].trim().startsWith("/**")) break
  }
  return block
}

/** Primer párrafo del JSDoc (la descripción), sin etiquetas. */
function descriptionOf(block) {
  const parts = []
  for (const line of block) {
    const text = line.replace(/^\/\*\*/, "").trim()
    if (!text || text.startsWith("@") || text.startsWith("Category:")) {
      if (parts.length) break
      continue
    }
    parts.push(text)
  }
  return parts.join(" ")
}

const categoryOf = (block) => block.map((l) => /Category:\s*(.+)$/.exec(l.trim())?.[1]).find(Boolean)?.trim() ?? ""

/**
 * Parámetros tal como se muestran: [x] opcional; "…" tras un parámetro que se repite. El JSDoc tiene
 * todos los parámetros (en `...args` los tipos no dicen cuántos son), así que se usa primero.
 */
function paramsOf(signature, block) {
  const documented = block
    .map((l) => /^@param\s+\{[^}]*\}\s+(\[?)([A-Za-z_$][\w$]*)/.exec(l.trim()))
    .filter(Boolean)
    .map(([, optional, name]) => ({ optional: optional === "[", name }))
  if (documented.length) {
    return documented.flatMap(({ optional, name }) => {
      // En `...args` los valores que se repiten se muestran como "valor, …".
      if (name === "args") return ["valor", "…"]
      return [optional ? `[${name}]` : name]
    })
  }
  const out = []
  for (const raw of signature.split(",").map((s) => s.trim()).filter(Boolean)) {
    const m = /^(\.\.\.)?([A-Za-z_$][\w$]*)(\?)?/.exec(raw)
    if (!m) continue
    const [, rest, name, optional] = m
    if (rest) out.push(name === "args" ? "valor" : name, "…")
    else out.push(optional ? `[${name}]` : name)
  }
  return out
}

/** Entrada por función: nombre -> { params, desc, category }. */
export function buildIndex() {
  const lines = fs.readFileSync(TYPES_FILE, "utf8").split("\n")
  const index = {}
  lines.forEach((line, i) => {
    const m = /^export function ([A-Za-z_$][\w$]*)\((.*)\)/.exec(line)
    if (!m || index[m[1]]) return
    const block = jsdocAbove(lines, i)
    index[m[1]] = { params: paramsOf(m[2], block), desc: descriptionOf(block), category: categoryOf(block) }
  })
  const entries = Object.entries(index).map(([name, e]) => `  ${JSON.stringify(name)}: ${JSON.stringify(e)},`)
  return [
    "// Generado por scripts/formula-index.js. No editar a mano.",
    `// Firma y descripción de @formulajs/formulajs ${FORMULAJS_VERSION} (licencia MIT), leídas de sus tipos.`,
    "export const FORMULAJS = {",
    ...entries,
    "}",
    "",
  ].join("\n")
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  fs.writeFileSync(OUTPUT, buildIndex())
  console.log(`Escrito ${path.relative(process.cwd(), OUTPUT)}`)
}
