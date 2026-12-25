/**
 * Panel de la tabla de datos: rango y celdas de entrada, con Calcular. No es modal: se puede seleccionar
 * el rango en la planilla y pulsar "Usar selección". El cálculo está en datatable.js.
 */

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/**
 * @param {HTMLElement} container  donde se agrega el panel (el `.lms-sheet`)
 * @param {{
 *   onSelection: () => string,                       // texto del rango seleccionado, p. ej. "A1:C4"
 *   onRun: (spec: {range: string, rowInput: string, colInput: string}) => string, // devuelve "" o el error
 * }} handlers
 * @returns {{open: Function, close: Function}}
 */
export function createDataTableDialog(container, { onSelection, onRun }) {
  const panel = el("div", "lms-datatable")
  panel.hidden = true

  const title = el("div", "lms-datatable-title", "Tabla de datos")
  const hint = el("p", "lms-datatable-hint",
    "Valores de prueba en la columna de la izquierda (desde la 2.ª fila) o en la fila de arriba. " +
    "La fórmula de salida va en la esquina superior izquierda (dos variables) o en la primera fila o columna. " +
    "Calcular escribe fórmulas TABLA en los resultados: se recalculan solas al cambiar los valores.")

  const field = (text, placeholder) => {
    const label = el("label", "lms-datatable-field")
    label.append(el("span", "", text))
    const input = el("input")
    input.type = "text"
    input.placeholder = placeholder
    input.spellcheck = false
    input.autocomplete = "off"
    label.append(input)
    return { label, input }
  }
  const range = field("Rango de la tabla", "A1:C4")
  const colInput = field("Celda de entrada para valores en columna", "B2")
  const rowInput = field("Celda de entrada para valores en fila", "")

  const error = el("p", "lms-datatable-error")
  error.setAttribute("role", "alert")

  const button = (text, className, onClick) => {
    const b = el("button", `lms-button ${className}`, text)
    b.type = "button"
    b.addEventListener("click", onClick)
    return b
  }
  const actions = el("div", "lms-datatable-actions")
  actions.append(
    button("Usar selección", "", () => { range.input.value = onSelection(); range.input.focus() }),
    button("Cerrar", "", () => close()),
    button("Calcular", "lms-datatable-run", () => calculate()),
  )

  panel.append(title, hint, range.label, colInput.label, rowInput.label, error, actions)
  panel.addEventListener("keydown", (e) => {
    if (e.key === "Escape") { e.preventDefault(); close() }
    if (e.key === "Enter" && e.target.tagName === "INPUT") { e.preventDefault(); calculate() }
  })
  container.append(panel)

  function calculate() {
    const message = onRun({ range: range.input.value, colInput: colInput.input.value, rowInput: rowInput.input.value })
    error.textContent = message
    if (!message) close()
  }

  function place() {
    const r = container.getBoundingClientRect()
    panel.style.top = `${r.top + 12}px`
    panel.style.left = `${Math.max(8, r.right - panel.offsetWidth - 12)}px`
  }

  function open() {
    range.input.value = onSelection()
    error.textContent = ""
    panel.hidden = false
    place()
    colInput.input.focus()
  }

  function close() {
    panel.hidden = true
  }

  return { open, close }
}
