/**
 * Relleno al arrastrar desde la esquina de la selección, como en Excel. No depende del DOM.
 * Un área es { top, left, bottom, right }, con índices inclusivos.
 */
import { formatNumber, parseLiteral } from "./engine.js"
import { shiftFormula } from "./references.js"

export function areaOf(a, b = a) {
  return {
    top: Math.min(a.row, b.row), left: Math.min(a.col, b.col),
    bottom: Math.max(a.row, b.row), right: Math.max(a.col, b.col),
  }
}

export const inArea = ({ top, left, bottom, right }, row, col) => row >= top && row <= bottom && col >= left && col <= right

/** Área que resulta de arrastrar hasta `cell`: crece solo en filas o solo en columnas. */
export function fillArea(source, { row, col }) {
  const down = Math.max(row - source.bottom, 0)
  const up = Math.max(source.top - row, 0)
  const right = Math.max(col - source.right, 0)
  const left = Math.max(source.left - col, 0)
  if (Math.max(down, up) >= Math.max(right, left)) return { ...source, top: source.top - up, bottom: source.bottom + down }
  return { ...source, left: source.left - left, right: source.right + right }
}

const wrap = (n, size) => ((n % size) + size) % size

/** Paso de una serie: dos o más números con diferencia constante; si no, null. */
function seriesStep(raws) {
  if (raws.length < 2 || raws.some((raw) => raw.startsWith("=") || typeof parseLiteral(raw) !== "number")) return null
  const values = raws.map(parseLiteral)
  const step = values[1] - values[0]
  return values.every((v, i) => i === 0 || Math.abs(v - values[i - 1] - step) < 1e-9) ? step : null
}

/**
 * Copia el contenido y la negrita de `source` al resto de `target`, repitiendo el patrón.
 * Las fórmulas se desplazan y las series numéricas (1, 2 → 3, 4) continúan.
 */
export function fill(sheet, source, target) {
  const height = source.bottom - source.top + 1
  const width = source.right - source.left + 1
  const vertical = target.top !== source.top || target.bottom !== source.bottom

  for (let row = target.top; row <= target.bottom; row++) {
    for (let col = target.left; col <= target.right; col++) {
      if (inArea(source, row, col)) continue
      const fromRow = source.top + wrap(row - source.top, height)
      const fromCol = source.left + wrap(col - source.left, width)
      const line = Array.from({ length: vertical ? height : width }, (_, i) =>
        vertical ? sheet.getRaw(source.top + i, fromCol) : sheet.getRaw(fromRow, source.left + i))
      const step = seriesStep(line)
      const raw = step === null
        ? shiftFormula(sheet.getRaw(fromRow, fromCol), row - fromRow, col - fromCol)
        : formatNumber(parseLiteral(line[0]) + step * (vertical ? row - source.top : col - source.left))
      sheet.set(row, col, raw)
      sheet.setBold(row, col, sheet.isBold(fromRow, fromCol))
    }
  }
}
