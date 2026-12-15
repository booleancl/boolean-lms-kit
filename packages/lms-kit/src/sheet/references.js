/**
 * Reescritura de las referencias de una fórmula: fijarlas con `$` (F4) y desplazarlas al copiarla. No depende del DOM.
 */
import { colIndex, colName } from "./engine.js"

const CELL = "\\$?[A-Za-z]{1,3}\\$?\\d+"
// Una referencia o un rango que no sea parte de un nombre (LOG10( es una función).
const TOKEN_RE = new RegExp(`(?<![\\w.À-ſ$])${CELL}(?:\\s*:\\s*${CELL})?(?![\\w.À-ſ$(])`, "g")
const STRING_RE = /("(?:[^"]|"")*"?)/
const PARTS_RE = /(\$?)([A-Za-z]{1,3})(\$?)(\d+)/g

/** Referencias de la fórmula, fuera de los textos entre comillas. */
function references(text) {
  const found = []
  let offset = 0
  text.split(STRING_RE).forEach((chunk, i) => {
    if (i % 2 === 0) for (const m of chunk.matchAll(TOKEN_RE)) found.push({ start: offset + m.index, end: offset + m.index + m[0].length, ref: m[0] })
    offset += chunk.length
  })
  return found
}

function replace(text, found, rewrite) {
  for (const { start, end, ref } of [...found].reverse()) text = text.slice(0, start) + rewrite(ref) + text.slice(end)
  return text
}

// Orden de F4: A1 → $A$1 → A$1 → $A1 → A1
const NEXT = { "": ["$", "$"], "$$": ["", "$"], " $": ["$", ""], "$ ": ["", ""] }

/**
 * Cambia el anclaje de las referencias que toca el cursor o la selección.
 * @returns {{text: string, start: number, end: number} | null}  `start`/`end` abarcan lo cambiado; null si no hay referencia
 */
export function cycleReference(text, start, end = start) {
  if (!text.startsWith("=")) return null
  const touched = references(text).filter((r) => r.start <= end && r.end >= start)
  if (!touched.length) return null
  const result = replace(text, touched, (ref) => {
    const first = new RegExp(PARTS_RE.source).exec(ref)
    const [col, row] = NEXT[first[1] && first[3] ? "$$" : first[3] ? " $" : first[1] ? "$ " : ""]
    // En un rango, los dos extremos quedan igual que el primero.
    return ref.replace(PARTS_RE, (_, $c, name, $r, number) => `${col}${name}${row}${number}`)
  })
  const last = touched[touched.length - 1]
  return { text: result, start: touched[0].start, end: last.end + result.length - text.length }
}

const cellsOf = (ref) => [...ref.matchAll(PARTS_RE)].map(([, , name, , number]) => ({ row: Number(number) - 1, col: colIndex(name) }))

/** Las áreas que menciona una fórmula, sin repetir y en orden de aparición. */
export function referencedAreas(text) {
  if (!text.startsWith("=")) return []
  const areas = new Map()
  for (const { ref } of references(text)) {
    const [a, b = a] = cellsOf(ref)
    const area = {
      top: Math.min(a.row, b.row), left: Math.min(a.col, b.col),
      bottom: Math.max(a.row, b.row), right: Math.max(a.col, b.col),
    }
    areas.set(Object.values(area).join(), area)
  }
  return [...areas.values()]
}

/**
 * La fórmula tras mover el área `source` (cortar y pegar): las referencias que estaban enteras dentro
 * de ella, fijas o no, siguen a sus celdas.
 */
export function moveReferences(text, { top, left, bottom, right }, rows, cols) {
  if (!text.startsWith("=")) return text
  const moved = references(text).filter(({ ref }) =>
    cellsOf(ref).every(({ row, col }) => row >= top && row <= bottom && col >= left && col <= right))
  return replace(text, moved, (ref) =>
    ref.replace(PARTS_RE, (_, $c, name, $r, number) => `${$c}${colName(colIndex(name) + cols)}${$r}${Number(number) + rows}`))
}

/**
 * La fórmula copiada `rows` filas y `cols` columnas más allá: las referencias sin `$` se desplazan.
 * Una que quede fuera de la hoja pasa a ser #REF!. El texto que no es fórmula no cambia.
 */
export function shiftFormula(text, rows, cols) {
  if (!text.startsWith("=")) return text
  return replace(text, references(text), (ref) => {
    let outside = false
    const moved = ref.replace(PARTS_RE, (_, $c, name, $r, number) => {
      const col = $c ? colIndex(name) : colIndex(name) + cols
      const row = $r ? Number(number) : Number(number) + rows
      if (col < 0 || row < 1) outside = true
      return `${$c}${$c ? name : colName(Math.max(0, col))}${$r}${row}`
    })
    return outside ? "#REF!" : moved
  })
}
