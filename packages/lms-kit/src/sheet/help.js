/**
 * Ayuda al escribir una fórmula: lista de funciones que empiezan igual, tarjeta con la firma, el
 * ejemplo y el código (versión didáctica y código real), y el resultado mientras se escribe.
 * No depende del motor: recibe una función que calcula el valor de un texto.
 */
import { helpEntry } from "./catalog.js"
import { DIDACTIC } from "./didactic.js"
import { assistAt, closeParens } from "./assist.js"
import { isError, toText } from "./engine.js"

const el = (tag, className, text) => {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

/** Índice del parámetro que corresponde al argumento `arg`: si la lista termina en "…", se repite el anterior. */
function activeParam(params, arg) {
  const last = params.at(-1) === "…" ? params.length - 2 : params.length - 1
  return Math.min(arg, last)
}

/**
 * @param {HTMLElement} container  dónde se agregan los paneles (el `.lms-sheet`)
 * @param {{locale?: string}} [options]
 * @returns {{update: Function, handleKey: Function, hide: Function}}
 */
export function createHelp(container, { locale = "es" } = {}) {
  const panel = el("div", "lms-help")
  panel.hidden = true
  // Un clic en la ayuda no debe quitar el foco del campo: si no, la celda se confirmaría.
  panel.addEventListener("mousedown", (e) => e.preventDefault())
  const tag = el("div", "lms-preview")
  tag.hidden = true
  container.append(panel, tag)

  let open = true // false después de Escape, hasta que el usuario vuelva a escribir
  let target = null // el campo que se está editando
  let state = null // { kind: "suggest", items, start, end, index } o { kind: "help", name }
  let shownName = null // función cuya tarjeta está en pantalla (para no rehacerla al mover el cursor)

  /** Oculta lo que se muestra; no cambia si la ayuda estaba cerrada con Escape. */
  function close() {
    panel.hidden = true
    tag.hidden = true
    state = null
    target = null
    shownName = null
  }

  /** Para cuando la celda se confirma o se cancela: la próxima vez la ayuda vuelve a abrirse. */
  function hide() {
    close()
    open = true
  }

  function place() {
    if (!target?.isConnected) return close()
    const r = target.getBoundingClientRect()
    const width = panel.offsetWidth || 320
    panel.style.left = `${Math.max(4, Math.min(r.left, window.innerWidth - width - 4))}px`
    panel.style.top = `${r.bottom + 4}px`
    // Si no cabe debajo (las hojas embebidas son bajas), va encima de la celda.
    if (r.bottom + 4 + panel.offsetHeight > window.innerHeight - 4) {
      panel.style.top = `${Math.max(4, r.top - panel.offsetHeight - 4)}px`
    }
    tag.style.left = `${Math.max(4, r.right - tag.offsetWidth)}px`
    tag.style.top = `${r.bottom + 2}px`
  }

  /** Desplegable de código. El código real se carga la primera vez que se abre. */
  function details(summary, didactic, realName) {
    const d = el("details", "lms-help-more")
    d.append(el("summary", "", summary))
    const code = el("code")
    const pre = el("pre")
    pre.append(code)
    d.append(pre)
    if (didactic) code.textContent = `// Versión simplificada, para entender la idea.\n${didactic}`
    else if (realName) {
      d.addEventListener("toggle", async () => {
        if (!d.open || code.textContent) return
        const { sourceOf } = await import("./sources.js")
        code.textContent = sourceOf(realName) ?? "Sin código disponible."
      })
    } else return null
    return d
  }

  /** Tarjeta de una función. Al cambiar el argumento solo se mueve el resaltado. */
  function showCard(name, arg, value) {
    const entry = helpEntry(name)
    if (shownName !== name) {
      shownName = name
      panel.replaceChildren(
        el("div", "lms-help-sig"),
        el("div", "lms-help-desc", entry.desc),
        el("div", "lms-help-ex"),
        el("div", "lms-help-value"),
        el("div", "lms-help-note"),
        ...[details("Cómo funciona", DIDACTIC[entry.key]), details("Código real (formulajs)", null, entry.key)].filter(Boolean),
      )
    }
    const param = entry.params.length ? activeParam(entry.params, arg) : -1
    const sig = panel.querySelector(".lms-help-sig")
    sig.replaceChildren(`${entry.name}(`)
    entry.params.forEach((p, i) => {
      if (i > 0) sig.append("; ")
      sig.append(el("span", i === param ? "lms-help-arg" : "", p))
    })
    sig.append(")")

    const ex = panel.querySelector(".lms-help-ex")
    ex.replaceChildren()
    if (entry.example) {
      ex.append(el("code", "", entry.example))
      if (entry.result !== undefined) ex.append(" → ", el("b", "", entry.result))
    }

    const valueRow = panel.querySelector(".lms-help-value")
    valueRow.textContent = value === undefined ? "" : `Resultado al escribir: ${value}`
    valueRow.hidden = value === undefined

    // Las funciones sin ayuda escrita a mano dicen su categoría y enlazan a su documentación en formulajs.
    const note = panel.querySelector(".lms-help-note")
    note.replaceChildren()
    if (!entry.generated && entry.english && entry.english !== entry.name) note.append(`En inglés: ${entry.english}`)
    if (entry.generated) {
      const link = el("a", "", "Documentación de formulajs")
      link.href = `https://formulajs.info/functions/${entry.name}/`
      link.target = "_blank"
      link.rel = "noopener"
      note.append(`${entry.category}. `, link)
    }
    note.hidden = note.childNodes.length === 0
  }

  /** Lista de nombres que empiezan igual. */
  function showList(items) {
    panel.replaceChildren(...items.map((name, i) => {
      const item = el("div", "lms-help-item")
      item.dataset.index = String(i)
      item.append(el("b", "", name), el("span", "lms-help-desc", helpEntry(name).desc))
      item.addEventListener("mousedown", (e) => {
        e.preventDefault()
        state.index = i
        accept()
      })
      return item
    }))
    markItem()
  }

  function markItem() {
    panel.querySelectorAll(".lms-help-item").forEach((item) => {
      item.classList.toggle("is-selected", Number(item.dataset.index) === state.index)
    })
  }

  /** Reemplaza el nombre a medio escribir por la función elegida, con "(". */
  function accept() {
    const name = state.items[state.index]
    const text = target.value
    const { start, end } = state
    target.value = `${text.slice(0, start)}${name}(${text.slice(end)}`
    const cursor = start + name.length + 1
    target.setSelectionRange(cursor, cursor)
    // Como si se hubiera escrito: la planilla actualiza la barra, la celda y la ayuda.
    target.dispatchEvent(new Event("input", { bubbles: true }))
  }

  /**
   * Se llama al cambiar el campo o su cursor. `preview(texto)` devuelve el valor de la fórmula con
   * ese texto, o un error. `typed` indica que el usuario escribió: vuelve a abrir la ayuda si la cerró.
   */
  function update(input, preview, typed = false) {
    target = input
    if (typed) open = true
    const text = input.value
    const assist = open ? assistAt(text, input.selectionStart ?? text.length) : null

    let value
    if (text.startsWith("=")) {
      const v = preview(closeParens(text))
      if (!isError(v) && v !== null && v !== "") value = toText(v, locale)
    }

    if (assist?.kind === "suggest") {
      const index = state?.kind === "suggest" ? Math.min(state.index, assist.items.length - 1) : 0
      state = { kind: "suggest", items: assist.items, start: assist.start, end: assist.end, index }
      shownName = null
      showList(assist.items)
    } else if (assist?.kind === "help") {
      state = { kind: "help", name: assist.name }
      showCard(assist.name, assist.arg, value)
    } else {
      state = null
      shownName = null
      panel.hidden = true
    }

    if (state) {
      panel.hidden = false
      tag.hidden = true
      place()
    } else if (value !== undefined) {
      tag.textContent = `= ${value}`
      tag.hidden = false
      place()
    } else {
      close()
    }
  }

  /** Teclas con la ayuda abierta. Devuelve true si las usó: la celda no debe actuar con ellas. */
  function handleKey(e) {
    if (!state) return false
    if (state.kind === "suggest") {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        const n = state.items.length
        state.index = (state.index + (e.key === "ArrowDown" ? 1 : -1) + n) % n
        markItem()
        e.preventDefault()
        return true
      }
      if (e.key === "Tab" || e.key === "Enter") {
        e.preventDefault()
        accept()
        return true
      }
    }
    if (e.key === "Escape") {
      e.preventDefault()
      open = false
      close()
      return true
    }
    return false
  }

  return { update, handleKey, hide }
}
