import { test } from "node:test"
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"
import { Sheet, colName, isError, toText } from "../src/sheet/engine.js"
import { SPANISH } from "../src/sheet/functions.js"
import { CATALOG, helpEntry, suggestions } from "../src/sheet/catalog.js"
import { FORMULAJS } from "../src/sheet/formula-index.js"
import { buildIndex } from "../scripts/formula-index.js"
import { lookupFunction } from "../src/sheet/functions.js"
import { DIDACTIC, didacticName } from "../src/sheet/didactic.js"
import { assistAt, closeParens } from "../src/sheet/assist.js"
import { buildSources, sourceNames } from "../scripts/formula-sources.js"

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SOURCES_FILE = path.resolve(HERE, "../src/sheet/sources.js")

/** Resultado de una fórmula en una celda de la hoja, con datos en A1 (una fila por array). */
const one = (formula, data = []) => shown(new Sheet([...data.map((r) => [...r]), [formula]]).get(data.length, 0))

/** Valor de una celda como lo muestra la planilla. */
const shown = (value) => (isError(value) ? value.code : toText(value, "es"))

// --- catálogo -----------------------------------------------------------------

test("cada nombre en español tiene ayuda", () => {
  for (const name of Object.keys(SPANISH)) assert.ok(helpEntry(name), name)
})

test("cada función de formulajs tiene ayuda, código y se puede calcular", () => {
  for (const name of Object.keys(FORMULAJS)) {
    assert.ok(helpEntry(name), name)
    assert.ok(lookupFunction(name), name)
    assert.ok(sourceNames().includes(name), name)
  }
})

test("los nombres en inglés se encuentran y sugieren, sin duplicar los que tienen nombre en español", () => {
  assert.equal(helpEntry("PMT").name, "PAGO", "PMT usa la ayuda en español de PAGO")
  assert.equal(helpEntry("PAGO").english, "PMT")
  assert.equal(helpEntry("SUM").name, "SUMA")
  assert.equal(helpEntry("SUM").key, "SUMA", "SUM usa la ayuda en español de SUMA")
  assert.deepEqual(suggestions("pm"), ["PMT"])
  assert.ok(!suggestions("su").includes("SUM"), "SUM no se repite junto a SUMA")
  assert.equal(helpEntry("NO_EXISTE"), null)
})

test("las financieras en español calculan lo mismo que en inglés", () => {
  const args = "0.05/12;360;200000"
  assert.equal(one(`=PAGO(${args})`), one(`=PMT(${args})`))
  assert.equal(one("=VNA(0.1;-10000;3000;4200;6800)"), one("=NPV(0.1;-10000;3000;4200;6800)"))
  for (const [es, en] of Object.entries(SPANISH)) {
    if (!FORMULAJS[en]) continue
    assert.notEqual(one(`=${es}()`), "#NAME?", `${es} debe existir`)
  }
})

test("los archivos generados están al día con sus scripts", () => {
  assert.equal(fs.readFileSync(path.resolve(HERE, "../src/sheet/formula-index.js"), "utf8"), buildIndex(), "ejecuta: npm run help:generate")
})

for (const name of Object.keys(CATALOG)) {
  test(`ejemplo de ${name}`, () => {
    const entry = CATALOG[name]
    const data = entry.data ?? []
    // Los datos van desde A1 y la fórmula en la fila siguiente, para que sus rangos apunten a ellos.
    const sheet = new Sheet([...data.map((row) => [...row]), [entry.example]])
    const value = sheet.get(data.length, 0)
    assert.notEqual(shown(value), "#NAME?", `${entry.example} no reconoce la función`)
    assert.notEqual(shown(value), "#ERROR!", `${entry.example} no se puede leer`)
    if (entry.result !== undefined) assert.equal(shown(value), entry.result, entry.example)
  })
}

// --- versiones didácticas ---------------------------------------------------------

/** Texto de la celda que corresponde a un valor de JavaScript, para armar una hoja de prueba. */
function raw(value) {
  if (value === null || value === undefined) return ""
  if (typeof value === "boolean") return value ? "VERDADERO" : "FALSO"
  if (typeof value === "number") return String(value)
  return `'${value}` // el apóstrofo hace que el texto no se lea como número
}

/**
 * Pone los argumentos en una hoja (un rango es una matriz de filas) y devuelve el valor de una fórmula
 * que los llama con esa función, como lo calcularía la planilla.
 */
function sheetCall(name, args) {
  const rows = []
  const refs = []
  let col = 0
  const put = (r, c, value) => {
    rows[r] ??= []
    rows[r][c] = raw(value)
  }
  for (const arg of args) {
    if (Array.isArray(arg)) {
      arg.forEach((fila, r) => fila.forEach((v, j) => put(r, col + j, v)))
      refs.push(`${colName(col)}1:${colName(col + arg[0].length - 1)}${arg.length}`)
      col += arg[0].length
    } else {
      put(0, col, arg)
      refs.push(`${colName(col)}1`)
      col++
    }
  }
  const formulaRow = rows.length
  rows.push([`=${name}(${refs.join(";")})`])
  return new Sheet(rows).get(formulaRow, 0)
}

const JS_CASES = {
  SUMA: [[1, 2, 3], [[[1], ["x"], [null], [4]]], [[[1, 2], [3, 4]], 5]],
  PRODUCTO: [[2, 3, 4], [[[2], ["x"], [5]]]],
  PROMEDIO: [[2, 4, 9], [[[1], ["x"], [3]]]],
  MEDIANA: [[1, 5, 9], [[[1], [2], [3], [4]]], [[[5], ["x"], [1], [9]]]],
  CONTAR: [[[[1], ["x"], [3]]]],
  CONTARA: [[[[1], ["x"], [null]]]],
  "CONTAR.SI": [[[[1], [2], [3]], ">1"], [[[1], ["x"], [3]], "3"], [[[1], [2], [3]], "<=2"]],
  "SUMAR.SI": [[[[1], [2], [3]], ">1"], [[[1], [2], [3]], "=2"]],
  REDONDEAR: [[3.14159, 2], [-2.5, 0], [2.5, 0]],
  ENTERO: [[-2.5], [7.9]],
  RESIDUO: [[10, 3], [-3, 2]],
  POTENCIA: [[2, 10]],
  RAIZ: [[16]],
  SIGNO: [[-7], [0]],
  SI: [[true, "a", "b"], [false, 1, 2]],
  "SI.ERROR": [[5, "x"]],
  Y: [[true, true], [true, false]],
  O: [[false, true], [false, false]],
  NO: [[true], [false]],
  BUSCARV: [["b", [["a", 1], ["b", 2], ["c", 3]], 2]],
  CONCATENAR: [["a", "b", 1], [[["x"], ["y"]], "z"]],
  IZQUIERDA: [["Boolean", 4]],
  DERECHA: [["Boolean", 3]],
  LARGO: [["hola"]],
  MAYUSC: [["hola"]],
}

for (const [name, cases] of Object.entries(JS_CASES)) {
  test(`la versión didáctica de ${name} da lo mismo que la planilla`, () => {
    const fn = new Function(`${DIDACTIC[name]}\nreturn ${didacticName(name)}`)()
    cases.forEach((args) => {
      // Argumentos de JavaScript: en un rango, las filas tal como las leería la función.
      const jsArgs = args.map((a) => a)
      const expected = fn(...jsArgs)
      const actual = sheetCall(name, args)
      assert.ok(!isError(actual), `${name}(${JSON.stringify(args)}) dio error ${shown(actual)}`)
      if (typeof expected === "number") assert.ok(Math.abs(actual - expected) < 1e-9, `${name}(${JSON.stringify(args)})`)
      else assert.equal(actual, expected, `${name}(${JSON.stringify(args)})`)
    })
  })
}

test("cada versión didáctica compila", () => {
  for (const [name, code] of Object.entries(DIDACTIC)) {
    assert.doesNotThrow(() => new Function(code), name)
    assert.ok(DIDACTIC[name].includes(`function ${didacticName(name)}(`), name)
  }
})

// --- motor: vista previa ------------------------------------------------------------

test("preview calcula sin cambiar la celda ni lo que depende de ella", () => {
  const sheet = new Sheet([["2"], ["=A1*3"]])
  assert.equal(sheet.get(1, 0), 6)
  assert.equal(sheet.preview(0, 0, "=10"), 10)
  assert.equal(sheet.getRaw(0, 0), "2")
  assert.equal(sheet.get(1, 0), 6)
  assert.equal(sheet.preview(1, 0, "=A1+1"), 3)
  assert.equal(sheet.getRaw(1, 0), "=A1*3")
})

test("preview de una fórmula incompleta da error, sin dejar nada cambiado", () => {
  const sheet = new Sheet([["1"]])
  assert.equal(isError(sheet.preview(0, 1, "=SUMA(")), true)
  assert.equal(sheet.getRaw(0, 1), "")
})

test("preview detecta referencias circulares como al confirmar", () => {
  const sheet = new Sheet([["=A2"], [""]])
  assert.equal(shown(sheet.preview(1, 0, "=A1")), "#REF!")
})

// --- ayuda al escribir ---------------------------------------------------------------

test("sugiere funciones que empiezan igual, en orden alfabético", () => {
  assert.deepEqual(suggestions("su").slice(0, 3), ["SUMA", "SUMAPRODUCTO", "SUMAR.SI"])
  assert.deepEqual(suggestions("sumá"), suggestions("SUMA"), "ignora tildes y mayúsculas")
  assert.deepEqual(suggestions("zzz"), [])
})

test("con un nombre a medio escribir, sugiere con el rango a reemplazar", () => {
  const a = assistAt("=SU", 3)
  assert.equal(a.kind, "suggest")
  assert.equal(a.prefix, "SU")
  assert.equal(a.start, 1)
  assert.equal(a.end, 3)
  assert.ok(a.items.includes("SUMA"))
})

test("no sugiere con una sola letra ni con referencias de celda", () => {
  assert.equal(assistAt("=S", 2), null)
  assert.equal(assistAt("=A1", 3), null)
  assert.equal(assistAt("=B2+SU", 6).kind, "suggest")
})

test("dentro de los paréntesis muestra la función y el argumento del cursor", () => {
  assert.deepEqual(assistAt("=SI(A1>2;"), { kind: "help", name: "SI", arg: 1 })
  assert.deepEqual(assistAt("=SUMA(1;2"), { kind: "help", name: "SUMA", arg: 1 })
  assert.deepEqual(assistAt("=SUMA(1;SI(2;"), { kind: "help", name: "SI", arg: 1 })
  // Después de cerrar la función interna, el cursor vuelve al argumento de la externa.
  assert.deepEqual(assistAt("=SUMA(1;SI(2;3);"), { kind: "help", name: "SUMA", arg: 2 })
})

test("regresión: MEDIANA y K.ESIMO ignoran el texto y las vacías de un rango", () => {
  assert.equal(one("=MEDIANA(A1:A4)", [["5"], ["x"], ["1"], ["9"]]), "5")
  assert.equal(one("=K.ESIMO.MENOR(A1:A4;1)", [["5"], [""], ["1"], ["'x"]]), "1")
})

test("regresión: una función perezosa sin argumentos da error de celda, no una excepción", () => {
  assert.equal(one("=SI.ERROR()"), "#VALUE!")
  assert.equal(one("=SI()"), "#N/A")
  assert.equal(one("=SI.CONJUNTO()"), "#N/A")
})

test("funciones con dígitos y referencias dentro de una función", () => {
  assert.deepEqual(assistAt("=DAYS360(", 9), { kind: "help", name: "DAYS360", arg: 0 })
  assert.deepEqual(assistAt("=SUMA(B2", 8), { kind: "help", name: "SUMA", arg: 0 })
  assert.equal(assistAt("=B2", 3), null)
})

test("los paréntesis de agrupación no tapan la función de afuera", () => {
  assert.deepEqual(assistAt("=SUMA((1+2"), { kind: "help", name: "SUMA", arg: 0 })
})

test("dentro de un texto, o sin función, no hay ayuda", () => {
  assert.equal(assistAt('=SUMA("a;b', 9), null)
  assert.equal(assistAt("=1+2", 4), null)
  assert.equal(assistAt("SUMA(", 5), null, "sin = no es fórmula")
  assert.equal(assistAt("=FOO(1;", 7), null, "función desconocida")
})

test("closeParens cierra los paréntesis que faltan, fuera de los textos", () => {
  assert.equal(closeParens("=SUMA((1;2"), "=SUMA((1;2))")
  assert.equal(closeParens('=SI(A1;"(";2'), '=SI(A1;"(";2)')
  assert.equal(closeParens("=SUMA(1)"), "=SUMA(1)")
  assert.equal(closeParens("hola("), "hola(")
})

// --- código real ---------------------------------------------------------------------

test("sources.js está al día con scripts/formula-sources.js", () => {
  assert.equal(fs.readFileSync(SOURCES_FILE, "utf8"), buildSources(), "ejecuta: node scripts/formula-sources.js")
})

test("cada función tiene código real que compila, con su nombre en formulajs", async () => {
  const { SOURCES, sourceOf } = await import("../src/sheet/sources.js")
  assert.deepEqual(Object.keys(SOURCES).sort(), sourceNames())
  for (const key of Object.keys(SOURCES)) {
    const code = sourceOf(key)
    assert.doesNotThrow(() => new Function(code), key)
    assert.match(code, /^\/\/ .* → /, key)
  }
  assert.match(sourceOf("SUMA"), /function SUM\(\)/)
  assert.match(sourceOf("SI"), /function IF\(/)
  assert.match(sourceOf("PMT"), /function PMT\(/)
})
