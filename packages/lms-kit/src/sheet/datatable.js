/**
 * Tablas de datos (análisis de hipótesis, como "Análisis de hipótesis > Tabla de datos" en Excel y
 * el complemento What-If Analysis de Sheets). Cada celda de resultado es una fórmula
 * TABLA(salida; entrada; valor): la planilla la recalcula sola cuando cambia cualquier valor.
 *
 * Disposición (el rango incluye la fila y la columna de encabezado):
 *  - Una variable, valores en una columna: valores abajo a la izquierda, fórmulas arriba (desde la 2.ª columna).
 *  - Una variable, valores en una fila: valores arriba (desde la 2.ª columna), fórmulas a la izquierda (desde la 2.ª fila).
 *  - Dos variables: la fórmula en la esquina superior izquierda, valores de la fila arriba y de la columna a la izquierda.
 *
 * Al descargar para estudiantes, las celdas con TABLA salen como valores (studentRaw), para que el archivo
 * se abra en otros programas. El análisis lo rehacen ellos allí.
 */
import { dateToISO, isError, parseRef, refName } from "./engine.js"

export class DataTableError extends Error {}

/**
 * Convierte lo que escribe la persona en un rango y en las celdas de entrada.
 * @param {{range: string, rowInput?: string, colInput?: string}} spec  p. ej. {range: "A1:C4", colInput: "B9"}
 * @returns {{range: {top,left,bottom,right}, rowInput: {row,col}|null, colInput: {row,col}|null}}
 */
export function parseTableSpec({ range, rowInput, colInput }) {
  const parts = String(range ?? "").trim().split(":")
  const a = parts.length === 2 ? parseRef(parts[0].trim()) : null
  const b = parts.length === 2 ? parseRef(parts[1].trim()) : null
  if (!a || !b) throw new DataTableError("El rango debe tener la forma A1:C4.")
  return {
    range: {
      top: Math.min(a.row, b.row), left: Math.min(a.col, b.col),
      bottom: Math.max(a.row, b.row), right: Math.max(a.col, b.col),
    },
    rowInput: parseInput(rowInput, "de la fila"),
    colInput: parseInput(colInput, "de la columna"),
  }
}

function parseInput(text, label) {
  const t = String(text ?? "").trim()
  if (!t) return null
  const ref = parseRef(t)
  if (!ref) throw new DataTableError(`La celda de entrada ${label} no es válida: ${t}.`)
  return ref
}

const seq = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/** Letras de una columna (0 → "A"). */
const letters = (col) => refName(0, col).replace(/\d+$/, "")
/** Referencia absoluta a una celda, p. ej. $B$2. */
const absolute = ({ row, col }) => `$${letters(col)}$${row + 1}`

/**
 * Fórmula de cada celda de resultado (sin encabezado): TABLA(salida; entrada; valor), con la salida y el
 * valor de prueba en la fila o columna de encabezado de esa celda.
 * @returns {string[][]} una fila por fila de la tabla, una columna por columna
 */
export function tableFormulas(range, { rowInput = null, colInput = null } = {}) {
  const { top, left, bottom, right } = range
  if (bottom - top < 1 || right - left < 1) {
    throw new DataTableError("El rango debe tener al menos 2 filas y 2 columnas.")
  }
  if (!rowInput && !colInput) throw new DataTableError("Indica al menos una celda de entrada.")
  const inside = ({ row, col }) => row >= top && row <= bottom && col >= left && col <= right
  if (colInput && inside(colInput)) throw new DataTableError("La celda de entrada de la columna debe estar fuera de la tabla.")
  if (rowInput && inside(rowInput)) throw new DataTableError("La celda de entrada de la fila debe estar fuera de la tabla.")

  return seq(top + 1, bottom).map((r) => seq(left + 1, right).map((c) => {
    // Salida: la esquina (dos variables), la de la columna (en la primera fila) o la de la fila (en la primera columna).
    let output
    if (rowInput && colInput) output = `$${letters(left)}$${top + 1}`
    else if (colInput) output = `${letters(c)}$${top + 1}`
    else output = `$${letters(left)}${r + 1}`

    // Pares entrada/valor: primero la fila de arriba, luego la columna de la izquierda.
    const pairs = []
    if (rowInput) pairs.push(`${absolute(rowInput)}; ${letters(c)}$${top + 1}`)
    if (colInput) pairs.push(`${absolute(colInput)}; $${letters(left)}${r + 1}`)
    return `=TABLA(${[output, ...pairs].join("; ")})`
  }))
}

/**
 * Escribe las fórmulas TABLA en las celdas de resultado. La fila y la columna de encabezado no cambian,
 * y las celdas de entrada tampoco: la tabla solo lee de ellas.
 */
export function writeDataTable(sheet, range, inputs) {
  tableFormulas(range, inputs).forEach((line, i) => line.forEach((formula, j) => {
    sheet.set(range.top + 1 + i, range.left + 1 + j, formula)
  }))
}

const TABLE_CALL = /^=.*\bTABLA\s*\(/i

/**
 * Lo que se descarga para una celda: la misma fórmula, salvo las que llaman a TABLA, que salen con su valor.
 * Así el archivo para estudiantes se abre en cualquier programa, y el de desarrollo conserva el análisis.
 */
export function studentRaw(sheet, row, col) {
  const raw = sheet.getRaw(row, col)
  return TABLE_CALL.test(raw) ? exportValue(sheet.get(row, col)) : raw
}

/** Texto de un valor para el CSV: sin apóstrofo y sin el ruido de coma flotante (0.1 + 0.2 → 0.3). */
function exportValue(v) {
  if (isError(v)) return v.code
  if (v === null || v === undefined) return ""
  if (typeof v === "number") return String(Number(v.toPrecision(12)))
  if (v instanceof Date) return dateToISO(v)
  if (typeof v === "boolean") return v ? "VERDADERO" : "FALSO"
  return String(v)
}

/** Texto del rango, p. ej. "A1:C4". */
export function rangeText({ top, left, bottom, right }) {
  return `${refName(top, left)}:${refName(bottom, right)}`
}
