/**
 * Selector de fecha (calendario) junto a una celda. Semanas de lunes a domingo, como en Chile.
 * El clic en el calendario no quita el foco de la celda que se edita: así la celda no se confirma antes
 * de elegir el día.
 */
import { dateToISO, parseDate } from "./engine.js"

/**
 * Semanas de un mes: arreglos de 7 días (lunes primero), con el número del día o null fuera del mes.
 * @param {number} year
 * @param {number} month  0 = enero
 */
export function calendarWeeks(year, month) {
  const first = new Date(year, month, 1)
  const days = new Date(year, month + 1, 0).getDate()
  const offset = (first.getDay() + 6) % 7 // días antes del 1 desde el lunes
  const cells = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)]
  while (cells.length % 7) cells.push(null)
  const weeks = []
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7))
  return weeks
}

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/**
 * @param {HTMLElement} container  dónde se agrega el calendario (el `.lms-sheet`)
 * @param {{locale?: string}} [options]
 * @returns {{open: Function, close: Function, isOpen: () => boolean}}
 */
export function createDatePicker(container, { locale = "es" } = {}) {
  const panel = el("div", "lms-datepicker")
  panel.hidden = true
  panel.addEventListener("mousedown", (e) => e.preventDefault())
  container.append(panel)

  let anchor = null // elemento junto al que se muestra
  let selected = null // fecha elegida (ISO) o null
  let view = null // { year, month } que se muestra
  let onPick = null

  const monthTitle = (d) => {
    const text = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(d)
    return text.charAt(0).toUpperCase() + text.slice(1)
  }

  /** Letras de los días de la semana, lunes primero (2024-01-01 fue lunes). */
  const weekdayNames = Array.from({ length: 7 }, (_, i) =>
    new Intl.DateTimeFormat(locale, { weekday: "narrow" }).format(new Date(2024, 0, 1 + i)))

  function render() {
    const today = dateToISO(new Date())
    const title = el("span", "lms-datepicker-title", monthTitle(new Date(view.year, view.month, 1)))
    const nav = (step, label) => {
      const b = el("button", "lms-datepicker-nav", label)
      b.type = "button"
      b.setAttribute("aria-label", step < 0 ? "Mes anterior" : "Mes siguiente")
      b.addEventListener("click", () => {
        const d = new Date(view.year, view.month + step, 1)
        view = { year: d.getFullYear(), month: d.getMonth() }
        render()
      })
      return b
    }
    const head = el("div", "lms-datepicker-head", "")
    head.append(nav(-1, "‹"), title, nav(1, "›"))

    const week = el("div", "lms-datepicker-week")
    weekdayNames.forEach((name) => week.append(el("span", "", name)))

    const grid = el("div", "lms-datepicker-grid")
    for (const row of calendarWeeks(view.year, view.month)) {
      for (const day of row) {
        if (day === null) {
          grid.append(el("span", "lms-datepicker-empty"))
          continue
        }
        const iso = dateToISO(new Date(view.year, view.month, day))
        const b = el("button", "lms-datepicker-day", String(day))
        b.type = "button"
        b.dataset.iso = iso
        if (iso === selected) b.classList.add("is-selected")
        if (iso === today) b.classList.add("is-today")
        b.addEventListener("click", () => {
          const pick = onPick
          close()
          pick?.(iso)
        })
        grid.append(b)
      }
    }
    panel.replaceChildren(head, week, grid)
  }

  function place() {
    if (!anchor?.isConnected) return close()
    const r = anchor.getBoundingClientRect()
    const width = panel.offsetWidth || 220
    panel.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - width - 4))}px`
    panel.style.top = `${r.bottom + 4}px`
    if (r.bottom + 4 + panel.offsetHeight > window.innerHeight - 4) {
      panel.style.top = `${Math.max(4, r.top - panel.offsetHeight - 4)}px`
    }
  }

  /**
   * Muestra el calendario junto a `element`, en el mes de `iso` (o el de hoy). `pick(iso)` recibe la
   * fecha elegida, como 2026-03-15.
   */
  function open(element, iso, pick) {
    anchor = element
    onPick = pick
    const date = (iso && parseDate(iso)) || new Date()
    selected = iso && parseDate(iso) ? dateToISO(date) : null
    view = { year: date.getFullYear(), month: date.getMonth() }
    panel.hidden = false
    render()
    place()
  }

  function close() {
    panel.hidden = true
    anchor = null
    onPick = null
  }

  return { open, close, isOpen: () => !panel.hidden }
}
