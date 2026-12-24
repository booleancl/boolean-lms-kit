/**
 * Qué ayuda mostrar mientras se escribe una fórmula: nombres que empiezan igual, o la función y el
 * argumento donde está el cursor. No depende del DOM.
 */
import { helpEntry, normName, suggestions } from "./catalog.js"

// Nombre de función: puede tener dígitos (DAYS360, LOG10, ATAN2).
const WORD_END = /([A-Za-zÀ-ſ][A-Za-zÀ-ſ0-9.]*)$/
const IDENT = /[\wÀ-ſ.]/

/**
 * @returns {{kind: "suggest", prefix: string, start: number, end: number, items: string[]}
 *   | {kind: "help", name: string, arg: number} | null}
 *   `start`/`end` son el rango de texto que reemplaza una sugerencia; `arg` es el índice (desde 0) del
 *   argumento donde está el cursor, dentro de la función `name`.
 */
export function assistAt(text, cursor = text.length) {
  if (!text.startsWith("=")) return null
  const before = text.slice(0, cursor)

  // Recorre lo escrito y lleva la pila de paréntesis abiertos, con su función y su argumento.
  const stack = []
  let quoted = false
  for (let i = 0; i < before.length; i++) {
    const ch = before[i]
    if (ch === '"') quoted = !quoted
    else if (quoted) continue
    else if (ch === "(") stack.push({ name: WORD_END.exec(before.slice(0, i))?.[1] ?? null, arg: 0 })
    else if (ch === ")") stack.pop()
    else if ((ch === "," || ch === ";") && stack.length) stack[stack.length - 1].arg++
  }
  if (quoted) return null // dentro de un texto no hay ayuda

  // Un nombre a medio escribir (al final, sin "(" ni identificador después) sugiere funciones.
  const word = WORD_END.exec(before)?.[1]
  const next = text[cursor] ?? ""
  // Sin sugerencias (p. ej. una referencia como B2), se sigue con la función de afuera.
  if (word && word.length >= 2 && !IDENT.test(next) && next !== "(") {
    const items = suggestions(word)
    if (items.length) return { kind: "suggest", prefix: word, start: cursor - word.length, end: cursor, items }
  }

  // Si no, la función más cercana que tenga nombre (los paréntesis de agrupación se saltan).
  for (let k = stack.length - 1; k >= 0; k--) {
    const { name, arg } = stack[k]
    if (!name) continue
    return helpEntry(name) ? { kind: "help", name: normName(name), arg } : null
  }
  return null
}

/** Agrega los paréntesis que falten al cerrar una fórmula, como hacen las hojas de cálculo. */
export function closeParens(text) {
  if (!text.startsWith("=")) return text
  let depth = 0
  let quoted = false
  for (const ch of text) {
    if (ch === '"') quoted = !quoted
    else if (quoted) continue
    else if (ch === "(") depth++
    else if (ch === ")") depth = Math.max(0, depth - 1)
  }
  return quoted ? text : text + ")".repeat(depth)
}
