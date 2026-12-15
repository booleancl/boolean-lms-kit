/**
 * Ingreso de referencias en una fórmula señalando celdas ("modo señalar"). No depende del DOM.
 */
import { refName } from "./engine.js"

/** ¿Cabe una referencia en la posición del cursor? (tras `=`, `(`, un separador o un operador) */
export function canPoint(text, start, end = start) {
  if (!text.startsWith("=")) return false
  const before = text.slice(0, start)
  if ((before.split('"').length - 1) % 2) return false // dentro de un texto
  return /[=(,;:+\-*/^&<>]\s*$/.test(before) && !/^[\w$.]/.test(text.slice(end))
}

/** "B2" o, si son celdas distintas, el rango de esquina superior izquierda a inferior derecha. */
export function rangeName(anchor, head) {
  const top = refName(Math.min(anchor.row, head.row), Math.min(anchor.col, head.col))
  const bottom = refName(Math.max(anchor.row, head.row), Math.max(anchor.col, head.col))
  return top === bottom ? top : `${top}:${bottom}`
}
