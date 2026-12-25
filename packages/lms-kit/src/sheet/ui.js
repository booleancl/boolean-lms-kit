import { Sheet, colName, dateToISO, isError, parseDate, refName, toText } from "./engine.js"
import { parseCSV, toCSV } from "./csv.js"
import { isArrow, navigate } from "./keyboard.js"
import { canPoint, rangeName } from "./pointing.js"
import { cycleReference, referencedAreas } from "./references.js"
import { areaOf, fill, fillArea, inArea } from "./fill.js"
import { copyCells, moveCells, pasteCells } from "./clipboard.js"
import { closeParens } from "./assist.js"
import { createHelp } from "./help.js"
import { createDatePicker } from "./datepicker.js"
import { createDataTableDialog } from "./datatable-dialog.js"
import { DataTableError, parseTableSpec, rangeText, studentRaw, writeDataTable } from "./datatable.js"

// Formato propio en el portapapeles: lleva las fórmulas. El texto plano lleva los valores, para otras aplicaciones.
const CLIP_TYPE = "application/x-lms-sheet"
const REF_COLORS = ["#1a73e8", "#d93025", "#188038", "#9334e6", "#e37400", "#007b83"]

/**
 * Monta una planilla editable sobre el markup del layout `lms-sheet`.
 * Teclado como en Excel / Google Sheets:
 * - Flechas, Inicio, Fin, RePág y AvPág mueven la selección; Ctrl/⌘ + flecha salta al borde de los datos.
 * - Enter baja y Mayús+Enter sube; Tab / Mayús+Tab van a los lados (Enter vuelve a la columna inicial).
 * - Escribir reemplaza el contenido (las flechas confirman y mueven); F2 o doble clic lo editan.
 * - En una fórmula, las flechas (con Mayús, un rango), el clic y el arrastre insertan la referencia.
 * - F4 fija la referencia con `$` (A1 → $A$1 → A$1 → $A1).
 * - Arrastre o Mayús + flechas / clic seleccionan un rango; el cuadro de su esquina, al arrastrarlo,
 *   copia el contenido a filas o columnas contiguas.
 * - Ctrl/⌘+C y Ctrl/⌘+V copian y pegan; las referencias sin `$` se desplazan.
 * - Ctrl/⌘+X corta: al pegar, las celdas se mueven y las fórmulas que las usaban las siguen.
 * - Al editar una fórmula (F2), las celdas que menciona se marcan con un color cada una.
 * - Ctrl/⌘+D rellena hacia abajo y Ctrl/⌘+R hacia la derecha.
 * - Escape cancela, Supr / Retroceso borran y Ctrl/⌘+B pone o quita la negrita.
 * - Al escribir una fórmula, la ayuda sugiere funciones (↑/↓ y Tab/Enter), muestra firma, ejemplo y
 *   el resultado (ver `help.js`); Escape la cierra y, sin ayuda abierta, cancela.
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
  let sel = { row: 0, col: 0 } // celda activa
  let head = null // esquina opuesta del rango seleccionado, si hay uno
  let cut = null // { area, data } de lo cortado, pendiente de pegar
  let cutData = null // el último corte, para no volver a pegarlo
  let selecting = false // se está arrastrando para seleccionar
  let dragging = null // { source, target } mientras se arrastra el controlador de relleno
  const handle = document.createElement("span")
  handle.className = "lms-fill-handle"
  handle.title = "Arrastra para copiar"
  // Edición en la celda: "enter" (se empezó escribiendo; las flechas confirman) o "edit" (F2, doble clic).
  let editor = null // { input, row, col, mode }
  let draft = null // { row, col } mientras se escribe en la barra de fórmulas
  let tabStart = null // columna donde empezó una serie de Tab
  let point = null // { start, end, anchor, head }: referencia que se está señalando en una fórmula
  const boldButton = el.querySelector('[data-action="bold"]')
  const dateButton = el.querySelector('[data-action="date"]')
  const dataTableButton = el.querySelector('[data-action="datatable"]')
  const decimalButtons = { more: el.querySelector('[data-action="decimals-more"]'), less: el.querySelector('[data-action="decimals-less"]') }
  const help = createHelp(el, { locale })
  const datePicker = createDatePicker(el, { locale })
  const dataTable = createDataTableDialog(el, {
    onSelection: () => rangeText(area()),
    onRun: runDataTable,
  })

  function load(data) {
    help.hide()
    datePicker.close()
    editor = null
    draft = null
    point = null
    tabStart = null
    dragging = null
    cut = null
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
        td.textContent = sheet.text(row, col)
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
    markArea()
  }

  const area = () => areaOf(sel, head ?? sel)

  function eachCell({ top, left, bottom, right }, fn) {
    for (let r = top; r <= bottom; r++) for (let c = left; c <= right; c++) fn(r, c)
  }

  /** Borde punteado en lo cortado y un color por cada referencia de la fórmula que se está editando. */
  function markReferences() {
    table.querySelectorAll("td.lms-cut").forEach((td) => td.classList.remove("lms-cut"))
    table.querySelectorAll("td.lms-ref").forEach((td) => {
      td.classList.remove("lms-ref")
      td.style.removeProperty("--lms-ref")
    })
    if (cut) eachCell(cut.area, (r, c) => cellEl(r, c)?.classList.add("lms-cut"))
    const input = editor?.input ?? (document.activeElement === formulaInput ? formulaInput : null)
    referencedAreas(input?.value ?? "").forEach((ref, i) => {
      eachCell({ ...ref, bottom: Math.min(ref.bottom, rows - 1), right: Math.min(ref.right, cols - 1) }, (r, c) => {
        const td = cellEl(r, c)
        td?.classList.add("lms-ref")
        td?.style.setProperty("--lms-ref", REF_COLORS[i % REF_COLORS.length])
      })
    })
  }

  function dropCut() {
    cut = null
    markReferences()
  }

  /** Pinta el rango seleccionado (o el que se va a rellenar) y ubica el controlador de relleno. */
  function markArea() {
    markReferences()
    table.querySelectorAll("td.lms-range").forEach((td) => td.classList.remove("lms-range"))
    table.querySelector("td.lms-fill-cell")?.classList.remove("lms-fill-cell")
    handle.remove()
    const shown = dragging?.target ?? area()
    if (dragging || head) eachCell(shown, (r, c) => cellEl(r, c)?.classList.add("lms-range"))
    if (editor) return
    const corner = cellEl(shown.bottom, shown.right)
    corner?.classList.add("lms-fill-cell")
    corner?.append(handle)
  }

  // --- selección y edición ---------------------------------------------------

  function select(row, col, { scroll = true } = {}) {
    datePicker.close()
    if (row >= rows - 1) { rows++; build() }
    if (col >= cols - 1) { cols++; build() }
    sel = { row: Math.max(0, row), col: Math.max(0, col) }
    head = null
    nameBox.textContent = refName(sel.row, sel.col)
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    markSelection()
    if (scroll) cellEl(sel.row, sel.col)?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  /** Extiende la selección desde la celda activa hasta `cell`. */
  function extend(cell) {
    head = cell
    markSelection()
    cellEl(cell.row, cell.col)?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  const focusGrid = () => table.focus({ preventScroll: true })

  function startEdit(initialText) {
    if (editor) return
    head = null
    markSelection()
    handle.remove()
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
    markReferences()
    refreshHelp()
    input.addEventListener("input", () => { formulaInput.value = input.value; endPoint(); markReferences(); refreshHelp(true); showDatePicker() })
    input.addEventListener("mousedown", () => { editor.mode = "edit"; endPoint() })
    input.addEventListener("keyup", () => refreshHelp())
    input.addEventListener("mouseup", () => refreshHelp())
    input.addEventListener("keydown", (e) => {
      if (e.isComposing) return
      if (help.handleKey(e)) return
      if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
      else if (e.key === "Enter") { e.preventDefault(); commit(); enter(e.shiftKey) }
      else if (e.key === "Tab") { e.preventDefault(); commit(); tab(e.shiftKey) }
      else if (e.key === "Escape") { e.preventDefault(); cancel() }
      else if (e.key === "F4") { e.preventDefault(); anchorReference(input) }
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

  /** F4: cambia el anclaje de la referencia donde está el cursor. */
  function anchorReference(input) {
    const next = cycleReference(input.value, input.selectionStart, input.selectionEnd)
    if (!next) return
    input.value = next.text
    // La referencia recién señalada queda señalada; si no, el cursor queda tras lo cambiado.
    if (point) point = { ...point, start: next.start, end: next.end }
    input.setSelectionRange(next.end, next.end)
    if (input !== formulaInput) formulaInput.value = input.value
    else if (editor) editor.input.value = input.value
    else draft = { row: sel.row, col: sel.col }
    markReferences()
    refreshHelp()
  }

  /** Campo donde se está escribiendo: la celda o la barra de fórmulas. */
  const typingInput = () => editor?.input ?? (draft ? formulaInput : null)

  /**
   * Calendario para elegir una fecha. Con una celda en edición, sigue al texto (solo si es fecha, salvo que
   * `force`); sin edición, cambia la fecha de la celda seleccionada.
   */
  function showDatePicker(force = false) {
    if (editor) {
      const { input, row, col } = editor
      const date = parseDate(input.value)
      if (!date && !force) return datePicker.close()
      return datePicker.open(cellEl(row, col), date ? dateToISO(date) : "", (picked) => {
        input.value = picked
        commit()
      })
    }
    const { row, col } = sel
    const value = sheet.get(row, col)
    datePicker.open(cellEl(row, col), value instanceof Date ? dateToISO(value) : "", (picked) => {
      cut = null
      sheet.set(row, col, picked)
      renderValues()
      formulaInput.value = sheet.getRaw(sel.row, sel.col)
    })
  }

  /** Actualiza la ayuda de la fórmula que se escribe, en la celda o en la barra. */
  function refreshHelp(typed = false) {
    const input = typingInput()
    if (!input) return help.hide()
    const at = editor ?? draft
    help.update(input, (raw) => sheet.preview(at.row, at.col, raw), typed)
  }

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
    markReferences()
    refreshHelp()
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
    help.hide()
    datePicker.close()
    const target = editor ?? draft
    if (target) {
      const value = closeParens(editor ? editor.input.value : formulaInput.value)
      editor = null
      draft = null
      if (value !== sheet.getRaw(target.row, target.col)) cut = null
      sheet.set(target.row, target.col, value)
      renderValues()
      formulaInput.value = sheet.getRaw(sel.row, sel.col)
    }
    if (refocus) focusGrid()
  }

  function cancel() {
    endPoint()
    help.hide()
    datePicker.close()
    editor = null
    draft = null
    renderValues()
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    focusGrid()
  }

  function erase() {
    cut = null
    eachCell(area(), (r, c) => sheet.set(r, c, ""))
    renderValues()
    formulaInput.value = ""
  }

  function toggleBold() {
    const typing = editor ?? draft
    const target = typing ? areaOf(typing) : area()
    let bold = false // si alguna celda no está en negrita, se ponen todas
    eachCell(target, (r, c) => { bold ||= !sheet.isBold(r, c) })
    eachCell(target, (r, c) => {
      sheet.setBold(r, c, bold)
      cellEl(r, c)?.classList.toggle("lms-bold", bold)
    })
    markSelection()
  }

  /**
   * Calcula la tabla de datos y escribe los resultados. Devuelve "" si salió bien, o el mensaje de error.
   */
  function runDataTable(spec) {
    try {
      const { range, rowInput, colInput } = parseTableSpec(spec)
      writeDataTable(sheet, range, { rowInput, colInput })
      renderValues()
      return ""
    } catch (err) {
      if (err instanceof DataTableError) return err.message
      throw err
    }
  }

  /** Aumenta o disminuye los decimales de lo seleccionado (o de lo que se está escribiendo). */
  function shiftDecimals(delta) {
    const typing = editor ?? draft
    const target = typing ? areaOf(typing) : area()
    eachCell(target, (r, c) => sheet.shiftDecimals(r, c, delta))
    renderValues()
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

  // --- relleno ---------------------------------------------------------------

  function dragFill(e) {
    const td = document.elementFromPoint(e.clientX, e.clientY)?.closest("td")
    if (!td || !table.contains(td)) return
    const cell = { row: Number(td.dataset.row), col: Number(td.dataset.col) }
    dragging.target = fillArea(dragging.source, cell)
    // Al llegar al borde la hoja crece, como al moverse con el teclado.
    const grow = { rows: cell.row >= rows - 1, cols: cell.col >= cols - 1 }
    if (grow.rows) rows++
    if (grow.cols) cols++
    if (grow.rows || grow.cols) build()
    else markArea()
    cellEl(cell.row, cell.col)?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }

  function endFill(e) {
    window.removeEventListener("pointermove", dragFill)
    window.removeEventListener("pointerup", endFill)
    window.removeEventListener("pointercancel", endFill)
    if (!dragging) return
    const { source, target } = dragging
    dragging = null
    if (e.type === "pointerup") {
      cut = null
      fill(sheet, source, target)
      // Queda seleccionado todo lo relleno, para poder seguir arrastrando en la otra dirección.
      sel = { row: target.top, col: target.left }
      head = target.bottom > target.top || target.right > target.left ? { row: target.bottom, col: target.right } : null
      nameBox.textContent = refName(sel.row, sel.col)
    }
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    renderValues()
  }

  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()
    commit()
    dragging = { source: area(), target: area() }
    window.addEventListener("pointermove", dragFill)
    window.addEventListener("pointerup", endFill)
    window.addEventListener("pointercancel", endFill)
  })

  /** Mueve la selección con una tecla de navegación; devuelve false si no lo es. */
  function go(e) {
    const target = navigate({ key: e.key, ctrl: e.ctrlKey || e.metaKey }, sel, gridInfo())
    if (!target) return false
    tabStart = null
    select(target.row, target.col)
    return true
  }

  /**
   * Ctrl+D / Ctrl+R: repite la primera fila (o columna) de la selección en el resto. Si la selección
   * tiene una sola, copia la anterior.
   */
  function fillSelection(down) {
    const target = area()
    const [start, end] = down ? ["top", "bottom"] : ["left", "right"]
    const from = target[start] < target[end] ? target[start] : target[start] - 1
    if (from < 0) return
    cut = null
    fill(sheet, { ...target, [start]: from, [end]: from }, { ...target, [start]: from })
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    renderValues()
  }

  // --- portapapeles ------------------------------------------------------------

  let copied = null // { text, data } de la última copia, por si el navegador no devuelve el formato propio

  /** Solo con el foco en la grilla: al escribir, copiar y pegar son los del texto. */
  const onGrid = () => !editor && document.activeElement === table

  /** Ctrl+C y Ctrl+X: con `isCut`, el pegado moverá las celdas en vez de copiarlas. */
  function copy(e) {
    if (!onGrid()) return
    const isCut = e.type === "cut"
    e.preventDefault()
    const source = area()
    const values = Array.from({ length: source.bottom - source.top + 1 }, (_, r) =>
      Array.from({ length: source.right - source.left + 1 }, (_, c) => toText(sheet.get(source.top + r, source.left + c), locale)))
    copied = { text: values.map((row) => row.join("\t")).join("\n"), data: JSON.stringify({ ...copyCells(sheet, source), cut: isCut }) }
    cut = isCut ? { area: source, data: copied.data } : null
    if (isCut) cutData = copied.data
    markReferences()
    e.clipboardData.setData("text/plain", copied.text)
    e.clipboardData.setData(CLIP_TYPE, copied.data)
  }

  function paste(e) {
    if (!onGrid()) return
    e.preventDefault()
    const text = e.clipboardData.getData("text/plain")
    const own = e.clipboardData.getData(CLIP_TYPE) || (text.replace(/\r\n/g, "\n") === copied?.text ? copied.data : "")
    if (!own && !text) return
    const block = own ? JSON.parse(own) : { top: null, cells: parseCSV(text, "\t").map((row) => row.map((raw) => ({ raw }))) }
    let target
    if (cut && own === cut.data) target = moveCells(sheet, cut.area, sel)
    else if (block.cut && own === cutData) return // ya se pegó o se canceló
    // Cortado en otra planilla: las fórmulas llegan tal cual.
    else target = pasteCells(sheet, block.cut ? { ...block, top: null } : block, area())
    cut = null
    if (target.bottom >= rows - 1 || target.right >= cols - 1) {
      rows = Math.max(rows, target.bottom + 2)
      cols = Math.max(cols, target.right + 2)
      build()
    }
    sel = { row: target.top, col: target.left }
    head = target.bottom > target.top || target.right > target.left ? { row: target.bottom, col: target.right } : null
    nameBox.textContent = refName(sel.row, sel.col)
    formulaInput.value = sheet.getRaw(sel.row, sel.col)
    renderValues()
  }

  // --- eventos ---------------------------------------------------------------

  document.addEventListener("copy", copy)
  document.addEventListener("cut", copy)
  document.addEventListener("paste", paste)

  table.tabIndex = 0
  table.addEventListener("mousedown", (e) => {
    const td = e.target.closest("td")
    if (!td || e.target === handle || (editor && td.contains(editor.input))) return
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
    if (e.shiftKey) extend(cell)
    else select(cell.row, cell.col)
    selecting = e.button === 0
  })
  // Arrastrar extiende la selección o, al señalar, la referencia.
  table.addEventListener("mouseover", (e) => {
    const td = e.target.closest("td")
    if (!(e.buttons & 1)) selecting = false
    if (!td || dragging || !(e.buttons & 1)) return
    const cell = { row: Number(td.dataset.row), col: Number(td.dataset.col) }
    if (point) pointTo(cell, true)
    else if (selecting && !inArea(areaOf(head ?? sel), cell.row, cell.col)) extend(cell)
  })
  table.addEventListener("dblclick", (e) => { if (e.target !== handle && e.target.closest("td")) startEdit() })
  table.addEventListener("keydown", (e) => {
    // Las teclas del editor de celda suben hasta aquí cuando ya se confirmó: no deben actuar dos veces.
    if (editor || e.target !== table) return
    // AltGr llega como Ctrl+Alt en Windows: sigue siendo escritura (@, #, \\…).
    const typing = e.key.length === 1 && (e.getModifierState("AltGraph") || (!e.ctrlKey && !e.metaKey && !e.altKey))
    const command = (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey ? e.key.toLowerCase() : ""
    if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
    else if (command === "d" || command === "r") { e.preventDefault(); fillSelection(command === "d") } // no marcador ni recarga
    else if (typing) { e.preventDefault(); startEdit(e.key) }
    else if (e.altKey) return // Alt+flecha es del navegador (atrás / adelante)
    else if (e.key === "Enter") { e.preventDefault(); enter(e.shiftKey) }
    else if (e.key === "Tab") { e.preventDefault(); tab(e.shiftKey) }
    else if (e.key === "F2") { e.preventDefault(); startEdit() }
    else if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); erase() }
    else if (e.key === "Escape") { e.preventDefault(); dropCut(); select(sel.row, sel.col) }
    else if (e.shiftKey && (isArrow(e.key) || e.key === "PageUp" || e.key === "PageDown" || e.key === "Home" || e.key === "End")) {
      e.preventDefault()
      extend(navigate({ key: e.key, ctrl: e.ctrlKey || e.metaKey }, head ?? sel, gridInfo()))
    }
    else if (go(e)) e.preventDefault()
  })

  formulaInput.addEventListener("focus", markReferences)
  formulaInput.addEventListener("mousedown", endPoint)
  formulaInput.addEventListener("input", () => {
    endPoint()
    if (editor) editor.input.value = formulaInput.value
    else draft = { row: sel.row, col: sel.col }
    markReferences()
    refreshHelp(true)
  })
  formulaInput.addEventListener("keyup", () => refreshHelp())
  formulaInput.addEventListener("mouseup", () => refreshHelp())
  formulaInput.addEventListener("keydown", (e) => {
    if (e.isComposing) return
    if (help.handleKey(e)) return
    if (isBoldKey(e)) { e.preventDefault(); toggleBold() }
    else if (e.key === "F4") { e.preventDefault(); endPoint(); anchorReference(formulaInput) }
    else if (e.key === "Enter") { e.preventDefault(); commit(); enter(e.shiftKey) }
    else if (e.key === "Tab") { e.preventDefault(); commit(); tab(e.shiftKey) }
    else if (e.key === "Escape") { e.preventDefault(); cancel() }
  })
  formulaInput.addEventListener("blur", () => {
    if (draft) commit({ refocus: false })
    markReferences()
  })

  boldButton?.addEventListener("mousedown", (e) => e.preventDefault()) // no quita el foco
  boldButton?.addEventListener("click", toggleBold)
  dataTableButton?.addEventListener("click", () => dataTable.open())
  dateButton?.addEventListener("mousedown", (e) => e.preventDefault())
  dateButton?.addEventListener("click", () => (datePicker.isOpen() ? datePicker.close() : showDatePicker(true)))
  decimalButtons.more?.addEventListener("mousedown", (e) => e.preventDefault())
  decimalButtons.less?.addEventListener("mousedown", (e) => e.preventDefault())
  decimalButtons.more?.addEventListener("click", () => shiftDecimals(1))
  decimalButtons.less?.addEventListener("click", () => shiftDecimals(-1))
  el.querySelector('[data-action="reset"]')?.addEventListener("click", () => load(initial))
  el.querySelector('[data-action="download"]')?.addEventListener("click", () => {
    const { rows: r, cols: c } = sheet.size
    // En desarrollo (data-header presente), el archivo conserva las fórmulas TABLA para seguir editándolas.
    // En el sitio publicado, esas celdas salen con su valor: el estudiante no recibe la tabla, solo su resultado.
    const authoring = el.hasAttribute("data-header")
    const data = Array.from({ length: r }, (_, i) => Array.from({ length: c }, (_, j) => (
      authoring ? sheet.getRaw(i, j) : studentRaw(sheet, i, j)
    )))
    const a = document.createElement("a")
    // En desarrollo, el archivo trae sus líneas `# title: …` al inicio (data-header): se vuelven a escribir igual.
    const header = el.dataset.header ? `${el.dataset.header}\n` : ""
    a.href = URL.createObjectURL(new Blob([header + toCSV(data, delimiter)], { type: "text/csv" }))
    a.download = `${el.dataset.filename || "planilla"}.csv`
    a.click()
    URL.revokeObjectURL(a.href)
  })

  load(initial)
  return { get sheet() { return sheet }, select }
}
