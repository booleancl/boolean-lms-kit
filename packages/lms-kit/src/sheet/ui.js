import { Sheet, colName, isError, refName, toText } from "./engine.js"
import { parseCSV, toCSV } from "./csv.js"
import { isArrow, navigate } from "./keyboard.js"
import { canPoint, rangeName } from "./pointing.js"

/**
 * Monta una planilla editable sobre el markup del layout `lms-sheet`.
 * Teclado como en Excel / Google Sheets:
 * - Flechas, Inicio, Fin, RePág y AvPág mueven la selección; Ctrl/⌘ + flecha salta al borde de los datos.
 * - Enter baja y Mayús+Enter sube; Tab / Mayús+Tab van a los lados (Enter vuelve a la columna inicial).
 * - Escribir reemplaza el contenido (las flechas confirman y mueven); F2 o doble clic lo editan.
 * - En una fórmula, las flechas (con Mayús, un rango), el clic y el arrastre insertan la referencia.
 * - Escape cancela, Supr / Retroceso borran y Ctrl/⌘+B pone o quita la negrita.
 */
export function createSheet({ root = "#lms-sheet" } = {}) {
  const el = typeof root === "string" ? document.querySelector(root) : root
  if (!el) throw new Error(`lms-kit: no se encontró ${root}`)

  const locale = document.documentElement.lang || "es"
  const delimiter = el.dataset.delimiter || ","
  const source = el.querySelector(".lms-sheet-data")?.textContent ?? ""
  const initial = parseCSV(source, delimiter)

  const table = el.querySelector(".lms-grid")
  const nameBox = el.querySelector(".lms-cell-name")
  const formulaInput = el.querySelector(".lms-formula-input")

  let sheet
  let rows
  let cols
  let sel = { row: 0, col: 0 }
  // Edición en la celda: "enter" (se empezó escribiendo; las flechas confirman) o "edit" (F2, doble clic).
  let editor = null // { input, row, col, mode }
  let draft = null // { row, col } mientras se escribe en la barra de fórmulas
  let tabStart = null // columna donde empezó una serie de Tab
  let point = null // { start, end, anchor, head }: referencia que se está señalando en una fórmula
  const boldButton = el.querySelector('[data-action="bold"]')

  function load(data) {
    editor = null
    draft = null
    point = null
    tabStart = null
    sheet = new Sheet(data, { locale })
    const { rows: r, cols: c } = sheet.size
    rows = Math.max(r + 3, 12)
    cols = Math.max(c + 2, 6)
    build()
    select(0, 0, { scroll: false }) // dentro de un iframe, desplazar movería también la página
  }

  // --- render -------------------------------------------------------------

  function build() {
    const head = `<tr><th class="lms-corner"></th>${Array.from({ length: cols }, (_, c) => `<th scope="col">${colName(c)}</th>`).join("")}</tr>`
    const body = Array.from({ length: rows }, (_, r) =>
      `<tr><th scope="row">${r + 1}</th>${Array.from({ length: cols }, (_, c) => `<td data-row="${r}" data-col="${c}"></td>`).join("")}</tr>`
    ).join("")
    table.innerHTML = `<thead>${head}</thead><tbody>${body}</tbody>`
    renderValues()
  }

  const cellEl = (row, col) => table.querySelector(`td[data-row="${row}"][data-col="${col}"]`)

  function renderValues() {
    for (const td of table.querySelectorAll("td")) {
      if (editor && td.contains(editor.input)) continue
      const row = Number(td.dataset.row)
      const col = Number(td.dataset.col)
      const value = sheet.get(row, col)
      td.className = ""
      td.removeAttribute("title")
      if (isError(value)) {
        td.textContent = value.code
        td.classList.add("lms-error")
        if (value.message) td.title = value.message
      } else {
        td.textContent = toText(value, locale)
        if (typeof value === "number" || value instanceof Date) td.classList.add("lms-num")
        if (typeof value === "boolean") td.classList.add("lms-bool")
      }
      if (sheet.getRaw(row, col).startsWith("=")) td.classList.add("lms-formula")
      if (sheet.isBold(row, col)) td.classList.add("lms-bold")
    }
    markSelection()
  }

  function markSelection() {
    table.querySelector("td.lms-selected")?.classList.remove("lms-selected")
    table.querySelectorAll("th.lms-active").forEach((th) => th.classList.remove("lms-active"))
    const td = cellEl(sel.row, sel.col)
    td?.classList.add("lms-selected")
    table.tHead.rows[0].cells[sel.col + 1]?.classList.add("lms-active")
    table.tBodies[0].rows[sel.row]?.cells[0].classList.add("lms-active")
    boldButton?.setAttribute("aria-pressed", String(sheet.isBold(sel.row, sel.col)))
  }

  // --- selección y edición ---------------------------------------------------

  function select(row, col, { scroll = true } = {}) {
    if (row >= rows - 1) { rows++; build() }
    if (col >= cols - 1) { cols++; build() }
    sel = { row: Math.max(0, row), col: Math.max(0, col) }
    nameBox.textContent = refName(sel.row, sel.col)
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    markSelection()
    if (scroll) cellEl(sel.row, sel.col)?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  const focusGrid = () => table.focus({ preventScroll: true })

  function startEdit(initialText) {
    if (editor) return
    const td = cellEl(sel.row, sel.col)
    const input = document.createElement("input")
    input.className = "lms-cell-input"
    input.value = initialText ?? sheet.getRaw(sel.row, sel.col)
    input.setAttribute("aria-label", `Editar ${refName(sel.row, sel.col)}`)
    td.textContent = ""
    td.append(input)
    editor = { input, row: sel.row, col: sel.col, mode: initialText === undefined ? "edit" : "enter" }
    formulaInput.value = input.value
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
    input.addEventListener("input", () => { formulaInput.value = input.value; endPoint() })
    input.addEventListener("mousedown", () => { editor.mode = "edit"; endPoint() })
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return
      if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
      else if (e.key === "Enter") { e.preventDefault(); commit(); enter(e.shiftKey) }
      else if (e.key === "Tab") { e.preventDefault(); commit(); tab(e.shiftKey) }
      else if (e.key === "Escape") { e.preventDefault(); cancel() }
      else if (e.key === "F2") { e.preventDefault(); endPoint(); editor.mode = editor.mode === "edit" ? "enter" : "edit" }
      else if (isArrow(e.key) || e.key === "PageUp" || e.key === "PageDown") {
        const formula = input.value.startsWith("=")
        if (point || (editor.mode === "enter" && canPoint(input.value, input.selectionStart, input.selectionEnd))) {
          e.preventDefault()
          const next = navigate({ key: e.key, ctrl: e.ctrlKey || e.metaKey }, point?.head ?? editor, gridInfo())
          pointTo(next, e.shiftKey)
        }
        // En el resto de una fórmula las flechas mueven el cursor, para corregirla sin confirmarla a medias.
        else if (editor.mode === "enter" && isArrow(e.key) && !e.shiftKey && !formula) {
          e.preventDefault()
          commit()
          go(e)
        }
      }
      else if (e.key === "Home" || e.key === "End") endPoint()
    })
    input.addEventListener("blur", () => { if (editor?.input === input) commit({ refocus: false }) })
  }

  // --- referencias en fórmulas -----------------------------------------------

  /** Campo donde se está escribiendo: la celda o la barra de fórmulas. */
  const typingInput = () => editor?.input ?? (draft ? formulaInput : null)

  /** Inserta (o reemplaza) la referencia a `cell`; con `extend`, el rango desde la celda ancla. */
  function pointTo(cell, extend = false) {
    const input = typingInput()
    const anchor = extend && point ? point.anchor : cell
    const start = point?.start ?? input.selectionStart
    const end = point?.end ?? input.selectionEnd
    const ref = rangeName(anchor, cell)
    input.value = input.value.slice(0, start) + ref + input.value.slice(end)
    input.setSelectionRange(start + ref.length, start + ref.length)
    formulaInput.value = input.value
    point = { start, end: start + ref.length, anchor, head: cell }
    markPoint()
    cellEl(cell.row, cell.col)?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  function markPoint() {
    table.querySelectorAll("td.lms-point").forEach((td) => td.classList.remove("lms-point"))
    if (!point) return
    const { anchor, head } = point
    for (let r = Math.min(anchor.row, head.row); r <= Math.max(anchor.row, head.row); r++) {
      for (let c = Math.min(anchor.col, head.col); c <= Math.max(anchor.col, head.col); c++) cellEl(r, c)?.classList.add("lms-point")
    }
  }

  function endPoint() {
    point = null
    markPoint()
  }

  /** Guarda lo que se esté escribiendo, en la celda o en la barra de fórmulas. */
  function commit({ refocus = true } = {}) {
    endPoint()
    const target = editor ?? draft
    if (target) {
      const value = editor ? editor.input.value : formulaInput.value
      editor = null
      draft = null
      sheet.set(target.row, target.col, value)
      renderValues()
      formulaInput.value = sheet.getRaw(sel.row, sel.col)
    }
    if (refocus) focusGrid()
  }

  function cancel() {
    endPoint()
    editor = null
    draft = null
    renderValues()
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    focusGrid()
  }

  function erase() {
    sheet.set(sel.row, sel.col, "")
    renderValues()
    formulaInput.value = ""
  }

  function toggleBold() {
    const { row, col } = editor ?? draft ?? sel
    sheet.toggleBold(row, col)
    cellEl(row, col)?.classList.toggle("lms-bold", sheet.isBold(row, col))
    markSelection()
  }

  const isBoldKey = (e) => (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "b"

  function enter(back) {
    const col = tabStart ?? sel.col
    tabStart = null
    select(Math.max(0, sel.row + (back ? -1 : 1)), col)
  }

  function tab(back) {
    tabStart ??= sel.col
    select(sel.row, Math.max(0, sel.col + (back ? -1 : 1)))
  }

  function gridInfo() {
    const rowHeight = cellEl(sel.row, sel.col)?.offsetHeight || 26
    return {
      rows,
      cols,
      used: sheet.size,
      page: Math.max(1, Math.floor(table.parentElement.clientHeight / rowHeight) - 2),
      filled: (row, col) => sheet.getRaw(row, col) !== "",
    }
  }

  /** Mueve la selección con una tecla de navegación; devuelve false si no lo es. */
  function go(e) {
    const target = navigate({ key: e.key, ctrl: e.ctrlKey || e.metaKey }, sel, gridInfo())
    if (!target) return false
    tabStart = null
    select(target.row, target.col)
    return true
  }

  // --- eventos ---------------------------------------------------------------

  table.tabIndex = 0
  table.addEventListener("mousedown", (e) => {
    const td = e.target.closest("td")
    if (!td || (editor && td.contains(editor.input))) return
    e.preventDefault() // el foco queda en la grilla, para seguir con el teclado
    if (e.button !== 0 && typingInput()) return
    const cell = { row: Number(td.dataset.row), col: Number(td.dataset.col) }
    const input = typingInput()
    if (input && (point || canPoint(input.value, input.selectionStart, input.selectionEnd))) {
      pointTo(cell, e.shiftKey)
      return
    }
    commit()
    tabStart = null
    select(cell.row, cell.col)
  })
  // Arrastrar mientras se señala extiende el rango.
  table.addEventListener("mouseover", (e) => {
    const td = e.target.closest("td")
    if (!td || !point || !(e.buttons & 1)) return
    pointTo({ row: Number(td.dataset.row), col: Number(td.dataset.col) }, true)
  })
  table.addEventListener("dblclick", (e) => { if (e.target.closest("td")) startEdit() })
  table.addEventListener("keydown", (e) => {
    // Las teclas del editor de celda suben hasta aquí cuando ya se confirmó: no deben actuar dos veces.
    if (editor || e.target !== table) return
    // AltGr llega como Ctrl+Alt en Windows: sigue siendo escritura (@, #, \\…).
    const typing = e.key.length === 1 && (e.getModifierState("AltGraph") || (!e.ctrlKey && !e.metaKey && !e.altKey))
    if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
    else if (typing) { e.preventDefault(); startEdit(e.key) }
    else if (e.altKey) return // Alt+flecha es del navegador (atrás / adelante)
    else if (e.key === "Enter") { e.preventDefault(); enter(e.shiftKey) }
    else if (e.key === "Tab") { e.preventDefault(); tab(e.shiftKey) }
    else if (e.key === "F2") { e.preventDefault(); startEdit() }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); erase() }
    else if (go(e)) e.preventDefault()
  })

  formulaInput.addEventListener("mousedown", endPoint)
  formulaInput.addEventListener("input", () => {
    endPoint()
    if (editor) editor.input.value = formulaInput.value
    else draft = { row: sel.row, col: sel.col }
  })
  formulaInput.addEventListener("keydown", (e) => {
    if (e.isComposing) return
    if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
    else if (e.key === "Enter") { e.preventDefault(); commit(); enter(e.shiftKey) }
    else if (e.key === "Tab") { e.preventDefault(); commit(); tab(e.shiftKey) }
    else if (e.key === "Escape") { e.preventDefault(); cancel() }
  })
  formulaInput.addEventListener("blur", () => { if (draft) commit({ refocus: false }) })

  boldButton?.addEventListener("mousedown", (e) => e.preventDefault()) // no quita el foco
  boldButton?.addEventListener("click", toggleBold)
  el.querySelector('[data-action="reset"]')?.addEventListener("click", () => load(initial))
  el.querySelector('[data-action="download"]')?.addEventListener("click", () => {
    const { rows: r, cols: c } = sheet.size
    const data = Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => sheet.getRaw(i, j)))
    const a = document.createElement("a")
    a.href = URL.createObjectURL(new Blob([toCSV(data, delimiter)], { type: "text/csv" }))
    a.download = `${el.dataset.filename || "planilla"}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  })

  load(initial)
  return { get sheet() { return sheet }, select }
}
