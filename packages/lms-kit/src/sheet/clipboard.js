/**
 * Copiar y pegar celdas, como en Excel. No depende del DOM.
 * Un bloque copiado es { top, left, cells: [[{ raw, bold }]] }.
 */
import { moveReferences, shiftFormula } from "./references.js"

export function copyCells(sheet, { top, left, bottom, right }) {
  const cells = Array.from({ length: bottom - top + 1 }, (_, r) =>
    Array.from({ length: right - left + 1 }, (_, c) => ({ raw: sheet.getRaw(top + r, left + c), bold: sheet.isBold(top + r, left + c) })))
  return { top, left, cells }
}

/**
 * Pega el bloque en la esquina de `selection`; si en la selección cabe un número exacto de veces, lo repite.
 * Las fórmulas se desplazan lo que se movió cada celda (las referencias con `$` no). Un bloque sin origen
 * (`top` nulo, texto de otra aplicación) se pega tal cual y conserva la negrita del destino.
 * @returns {{top: number, left: number, bottom: number, right: number}} el área pegada
 */
export function pasteCells(sheet, { top, left, cells }, selection) {
  const height = cells.length
  const width = Math.max(...cells.map((row) => row.length))
  const selected = { rows: selection.bottom - selection.top + 1, cols: selection.right - selection.left + 1 }
  const repeats = selected.rows % height === 0 && selected.cols % width === 0
  const rows = repeats ? selected.rows : height
  const cols = repeats ? selected.cols : width

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const cell = cells[r % height][c % width]
      const row = selection.top + r
      const col = selection.left + c
      if (top === null) sheet.set(row, col, cell?.raw ?? "")
      else {
        sheet.set(row, col, shiftFormula(cell.raw, row - (top + (r % height)), col - (left + (c % width))))
        sheet.setBold(row, col, cell.bold)
      }
    }
  }
  return { top: selection.top, left: selection.left, bottom: selection.top + rows - 1, right: selection.left + cols - 1 }
}

/**
 * Cortar y pegar: mueve el área `source` a la esquina `to`. Sus fórmulas no se ajustan, y las
 * referencias de toda la hoja a las celdas movidas pasan a apuntar a su nuevo lugar.
 * @returns {{top: number, left: number, bottom: number, right: number}} el área de destino
 */
export function moveCells(sheet, source, to) {
  const rows = to.row - source.top
  const cols = to.col - source.left
  const { cells } = copyCells(sheet, source)

  const used = sheet.size
  for (let r = 0; r < used.rows; r++) {
    for (let c = 0; c < used.cols; c++) {
      const raw = sheet.getRaw(r, c)
      const next = moveReferences(raw, source, rows, cols)
      if (next !== raw) sheet.set(r, c, next)
    }
  }
  // Primero se vacía el origen: el destino puede solaparse con él.
  cells.forEach((line, r) => line.forEach((_, c) => {
    sheet.set(source.top + r, source.left + c, "")
    sheet.setBold(source.top + r, source.left + c, false)
  }))
  cells.forEach((line, r) => line.forEach(({ raw, bold }, c) => {
    sheet.set(to.row + r, to.col + c, moveReferences(raw, source, rows, cols))
    sheet.setBold(to.row + r, to.col + c, bold)
  }))
  return { top: to.row, left: to.col, bottom: source.bottom + rows, right: source.right + cols }
}
