/**
 * Tablas de datos (análisis de hipótesis, como "Análisis de hipótesis > Tabla de datos" en Excel y
 * el complemento What-If Analysis de Sheets). Sustituyen valores de prueba en una o dos celdas de entrada,
 * recalculan la fórmula de salida y escriben los resultados como valores en la tabla.
 *
 * Disposición (el rango incluye la fila y la columna de encabezado):
 *  - Una variable, valores en una columna: valores abajo a la izquierda, fórmulas arriba (desde la 2.ª columna).
 *  - Una variable, valores en una fila: valores arriba (desde la 2.ª columna), fórmulas a la izquierda (desde la 2.ª fila).
 *  - Dos variables: la fórmula en la esquina superior izquierda, valores de la fila arriba y de la columna a la izquierda.
 *
 * Los resultados son valores, no fórmulas: no se recalculan solos. Se vuelven a calcular con el botón, como en las
 * hojas de cálculo que lo hacen a pedido.
 */
import { DEFAULT_DECIMALS, dateToISO, isError, parseRef, refName } from "./engine.js"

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

/** Lo que se escribe en una celda de entrada para sustituir un valor de prueba. */
function inputRaw(v) {
  if (isError(v)) throw new DataTableError(`Un valor de prueba es un error (${v.code}).`)
  if (v === null || v === undefined) return ""
  if (typeof v === "number") return String(v)
  if (v instanceof Date) return dateToISO(v)
  if (typeof v === "boolean") return v ? "=1=1" : "=1=0"
  return `'${v}` // texto: con ' delante no se vuelve número ni fecha
}

/** Lo que se escribe en una celda de resultado (valor, sin fórmula). */
function resultRaw(v) {
  if (isError(v)) return v.code
  if (v === null || v === undefined) return ""
  if (typeof v === "number") return String(v)
  if (v instanceof Date) return dateToISO(v)
  if (typeof v === "boolean") return v ? "VERDADERO" : "FALSO"
  return `'${v}`
}

const seq = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i)

/**
 * Calcula los resultados de la tabla sin cambiarla: al terminar, las celdas de entrada vuelven a su contenido.
 * @param {import("./engine.js").Sheet} sheet
 * @param {{top,left,bottom,right}} range
 * @param {{rowInput?: {row,col}|null, colInput?: {row,col}|null}} inputs
 * @returns {Array<Array<*>>} resultados: una fila por fila de la tabla (sin encabezado), una columna por columna
 */
export function computeDataTable(sheet, range, { rowInput = null, colInput = null } = {}) {
  const { top, left, bottom, right } = range
  if (bottom - top < 1 || right - left < 1) {
    throw new DataTableError("El rango debe tener al menos 2 filas y 2 columnas.")
  }
  if (!rowInput && !colInput) throw new DataTableError("Indica al menos una celda de entrada.")
  const inside = ({ row, col }) => row >= top && row <= bottom && col >= left && col <= right
  if (colInput && inside(colInput)) throw new DataTableError("La celda de entrada de la columna debe estar fuera de la tabla.")
  if (rowInput && inside(rowInput)) throw new DataTableError("La celda de entrada de la fila debe estar fuera de la tabla.")

  const results = Array.from({ length: bottom - top }, () => Array(right - left).fill(null))
  // Los valores de prueba se leen antes de cambiar nada: una celda de prueba puede depender de una entrada.
  const saved = [colInput, rowInput].filter(Boolean).map((i) => ({ ...i, raw: sheet.getRaw(i.row, i.col) }))
  const put = (input, value) => sheet.set(input.row, input.col, inputRaw(value))
  try {
    if (colInput && rowInput) {
      const colValues = seq(top + 1, bottom).map((r) => sheet.get(r, left))
      const rowValues = seq(left + 1, right).map((c) => sheet.get(top, c))
      colValues.forEach((cv, i) => rowValues.forEach((rv, j) => {
        put(colInput, cv)
        put(rowInput, rv)
        results[i][j] = sheet.get(top, left)
      }))
    } else if (colInput) {
      const colValues = seq(top + 1, bottom).map((r) => sheet.get(r, left))
      colValues.forEach((cv, i) => {
        put(colInput, cv)
        seq(left + 1, right).forEach((c, j) => { results[i][j] = sheet.get(top, c) })
      })
    } else {
      const rowValues = seq(left + 1, right).map((c) => sheet.get(top, c))
      rowValues.forEach((rv, j) => {
        put(rowInput, rv)
        seq(top + 1, bottom).forEach((r, i) => { results[i][j] = sheet.get(r, left) })
      })
    }
  } finally {
    for (const s of saved) sheet.set(s.row, s.col, s.raw)
  }
  return results
}

/** Escribe los resultados como valores en la tabla (la fila y columna de encabezado no cambian). */
export function writeDataTable(sheet, range, results) {
  results.forEach((line, i) => line.forEach((value, j) => {
    const row = range.top + 1 + i
    const col = range.left + 1 + j
    sheet.set(row, col, resultRaw(value))
    if (typeof value === "number") sheet.setDecimals(row, col, DEFAULT_DECIMALS)
  }))
}

/** Texto del rango, p. ej. "A1:C4". */
export function rangeText({ top, left, bottom, right }) {
  return `${refName(top, left)}:${refName(bottom, right)}`
}
