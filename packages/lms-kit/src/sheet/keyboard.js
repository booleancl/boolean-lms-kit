/**
 * Destino de las teclas de navegación, como en Excel / Google Sheets. No depende del DOM.
 */
const ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }

export const isArrow = (key) => key in ARROWS

/**
 * @param {{key: string, ctrl?: boolean}} press  `ctrl` es Ctrl o ⌘
 * @param {{row: number, col: number}} from
 * @param {{rows: number, cols: number, used: {rows: number, cols: number},
 *          page: number, filled: (row: number, col: number) => boolean}} grid
 * @returns {{row: number, col: number} | null}  null si la tecla no es de navegación
 */
export function navigate({ key, ctrl = false }, from, grid) {
  const { row, col } = from
  const { rows, cols, used, page, filled } = grid
  const clamp = (r, c) => ({ row: Math.max(0, Math.min(r, rows - 1)), col: Math.max(0, Math.min(c, cols - 1)) })

  if (ARROWS[key]) {
    const [dr, dc] = ARROWS[key]
    if (!ctrl) return clamp(row + dr, col + dc)
    return jump(from, dr, dc, grid)
  }
  if (key === "Home") return ctrl ? { row: 0, col: 0 } : { row, col: 0 }
  if (key === "End") {
    if (ctrl) return clamp(used.rows - 1, used.cols - 1)
    let c = used.cols - 1
    while (c > 0 && !filled(row, c)) c--
    return clamp(row, c)
  }
  if (key === "PageUp") return clamp(row - page, col)
  if (key === "PageDown") return clamp(row + page, col)
  return null
}

/** Ctrl+flecha: al final del bloque de datos o, desde un borde, al siguiente bloque. */
function jump({ row, col }, dr, dc, { rows, cols, filled }) {
  const inside = (r, c) => r >= 0 && c >= 0 && r < rows && c < cols
  let r = row + dr
  let c = col + dc
  if (!inside(r, c)) return { row, col }
  const inBlock = filled(row, col) && filled(r, c)
  // Dentro de un bloque se avanza mientras siga habiendo datos; si no, hasta encontrarlos.
  while (inside(r + dr, c + dc) && (inBlock ? filled(r + dr, c + dc) : !filled(r, c))) {
    r += dr
    c += dc
  }
  return { row: r, col: c }
}
