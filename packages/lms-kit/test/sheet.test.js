import { test } from "node:test"
import assert from "node:assert/strict"
import { Sheet, parseRef, colName, isError, parseDate, dateToISO } from "../src/sheet/engine.js"
import { parseCSV, toCSV } from "../src/sheet/csv.js"
import { navigate } from "../src/sheet/keyboard.js"
import { canPoint, rangeName } from "../src/sheet/pointing.js"
import { cycleReference, referencedAreas, shiftFormula } from "../src/sheet/references.js"
import { areaOf, fill, fillArea } from "../src/sheet/fill.js"
import { copyCells, moveCells, pasteCells } from "../src/sheet/clipboard.js"
import { calendarWeeks } from "../src/sheet/datepicker.js"

const calc = (cells, ref = "A1") => {
  const s = new Sheet(cells)
  const { row, col } = parseRef(ref)
  const v = s.get(row, col)
  return isError(v) ? v.code : v
}
const one = (formula, extra = []) => calc([[formula], ...extra])

test("referencias A1", () => {
  assert.deepEqual(parseRef("B3"), { row: 2, col: 1 })
  assert.deepEqual(parseRef("$AA$10"), { row: 9, col: 26 })
  assert.equal(colName(0), "A")
  assert.equal(colName(27), "AB")
})

test("aritmética y precedencia", () => {
  assert.equal(one("=1+2*3"), 7)
  assert.equal(one("=(1+2)*3"), 9)
  assert.equal(one("=2^3^2"), 64) // izquierda a derecha, como Excel
  assert.equal(one("=-2^2"), 4) // la negación va antes que ^, como Excel
  assert.equal(one("=50%*10"), 5)
  assert.equal(one("=1/0"), "#DIV/0!")
  assert.equal(one('="a"&1&VERDADERO'), "a1VERDADERO")
  assert.equal(one("=0.1+0.2"), 0.30000000000000004) // el valor exacto; el formato redondea al mostrar
})

test("comparaciones", () => {
  assert.equal(one("=1<2"), true)
  assert.equal(one('="Hola"="hola"'), true)
  assert.equal(one("=B1=0", []), true) // vacío = 0
})

test("referencias, rangos y literales", () => {
  const cells = [["10", "20", "=A1+B1"], ["3.5", "50%", "=SUMA(A1:B2)"], ["texto", "", "=A3*2"]]
  assert.equal(calc(cells, "C1"), 30)
  assert.equal(calc(cells, "C2"), 34)
  assert.equal(calc(cells, "C3"), "#VALUE!")
  assert.equal(calc(cells, "B2"), 0.5)
})

test("funciones en español e inglés, con ; o ,", () => {
  const data = [["1"], ["5"], ["7"]].map((r) => ["", ...r])
  const at = (f) => calc([[f], ...data.slice(1)].map((r, i) => (i === 0 ? [f, "1"] : r)))
  assert.equal(at("=SUMA(B1:B3)"), 13)
  assert.equal(at("=SUM(B1:B3)"), 13)
  assert.equal(at("=PROMEDIO(B1:B3)"), 13 / 3)
  assert.equal(at('=CONTAR.SI(B1:B3;">4")'), 2)
  assert.equal(at('=COUNTIF(B1:B3,">4")'), 2)
  assert.equal(at("=MAX(B1:B3)"), 7)
  assert.equal(at("=REDONDEAR(PROMEDIO(B1:B3);2)"), 4.33)
  assert.equal(at('=SI(B2>4;"alto";"bajo")'), "alto")
  assert.equal(at("=sumar.si(B1:B3;\">1\")"), 12)
  assert.equal(at("=FOO(1)"), "#NAME?")
})

test("SI es perezoso y SI.ERROR atrapa errores", () => {
  assert.equal(one('=SI(VERDADERO;1;1/0)'), 1)
  assert.equal(one('=SI.ERROR(1/0;"div")'), "div")
  assert.equal(one('=IFERROR(B1;"x")', []), null)
  assert.equal(one("=ESERROR(1/0)"), true)
})

test("texto", () => {
  assert.equal(one('=MAYUSC("hola")'), "HOLA")
  assert.equal(one('=IZQUIERDA("Boolean";4)'), "Bool")
  assert.equal(one('=LARGO("año")'), 3)
  assert.equal(one('=CONCATENAR("a";"b";"c")'), "abc")
})

test("búsquedas", () => {
  const t = [["", "1", "uno"], ["", "2", "dos"], ["", "3", "tres"]]
  const at = (f) => calc(t.map((r, i) => (i === 0 ? [f, ...r.slice(1)] : r)))
  assert.equal(at("=BUSCARV(2;B1:C3;2;FALSO)"), "dos")
  assert.equal(at('=BUSCARX(3;B1:B3;C1:C3)'), "tres")
  assert.equal(at('=BUSCARX(9;B1:B3;C1:C3;"no")'), "no")
  assert.equal(at("=INDICE(C1:C3;COINCIDIR(2;B1:B3;0))"), "dos")
  assert.equal(at("=BUSCARV(9;B1:C3;2;FALSO)"), "#N/A")
})

test("fechas", () => {
  const cells = [["2024-03-15", "=AÑO(A1)", "=A1+10", "=C1-A1", "=DIA(FECHA(2024;2;29))"]]
  assert.equal(calc(cells, "B1"), 2024)
  assert.ok(calc(cells, "C1") instanceof Date)
  assert.equal(calc(cells, "C1").getDate(), 25)
  assert.equal(calc(cells, "D1"), 10)
  assert.equal(calc(cells, "E1"), 29)
})

test("errores de sintaxis, ciclos y propagación", () => {
  assert.equal(one("=1+"), "#ERROR!")
  assert.equal(one('="abc'), "#ERROR!")
  assert.equal(calc([["=B1", "=A1"]]), "#REF!")
  assert.equal(calc([["=A1"]]), "#REF!")
  assert.equal(calc([["=1/0", "=A1+1", "=SUMA(A1:B1)"]], "C1"), "#DIV/0!")
  assert.equal(one("=SUMA(A2:A3)", [["1/0"], ["2"]]), 2) // "1/0" sin "=" es texto y SUMA lo ignora
})

test("recalcula al editar", () => {
  const s = new Sheet([["1", "=A1*2"]])
  assert.equal(s.get(0, 1), 2)
  s.set(0, 0, "5")
  assert.equal(s.get(0, 1), 10)
})

test("CSV", () => {
  const rows = parseCSV('a,"b,c","=SUMA(A1,A2)"\n1,"dice ""hola""",\n')
  assert.deepEqual(rows, [["a", "b,c", "=SUMA(A1,A2)"], ["1", 'dice "hola"', ""]])
  assert.equal(toCSV(rows), 'a,"b,c","=SUMA(A1,A2)"\n1,"dice ""hola""",\n')
  assert.deepEqual(parseCSV('x;"=SUMA(A1;A2)"', ";"), [["x", "=SUMA(A1;A2)"]])
})

test("negrita: **contenido** marca la celda y no llega al valor", () => {
  const s = new Sheet([["**Total**", "**=1+2**", "'**no**", "****"]])
  assert.equal(s.get(0, 0), "Total")
  assert.equal(s.get(0, 1), 3)
  assert.equal(s.getRaw(0, 1), "=1+2")
  assert.deepEqual([0, 1, 2, 3].map((c) => s.isBold(0, c)), [true, true, false, false])
  s.set(0, 0, "Suma")
  assert.equal(s.isBold(0, 0), true)
  s.toggleBold(0, 0)
  assert.equal(s.isBold(0, 0), false)
})

test("teclas de navegación", () => {
  const data = ["xxx..x", "......", "x....."]
  const grid = {
    rows: 8, cols: 8, used: { rows: 3, cols: 6 }, page: 5,
    filled: (r, c) => data[r]?.[c] === "x",
  }
  const go = (key, row, col, ctrl) => {
    const to = navigate({ key, ctrl }, { row, col }, grid)
    return to && [to.row, to.col]
  }
  assert.deepEqual(go("ArrowDown", 0, 0), [1, 0])
  assert.deepEqual(go("ArrowUp", 0, 0), [0, 0])
  assert.deepEqual(go("ArrowRight", 0, 0, true), [0, 2]) // fin del bloque
  assert.deepEqual(go("ArrowRight", 0, 2, true), [0, 5]) // siguiente bloque
  assert.deepEqual(go("ArrowRight", 0, 5, true), [0, 7]) // sin más datos: borde
  assert.deepEqual(go("ArrowLeft", 0, 5, true), [0, 2])
  assert.deepEqual(go("ArrowDown", 0, 0, true), [2, 0])
  assert.deepEqual(go("Home", 2, 4), [2, 0])
  assert.deepEqual(go("Home", 2, 4, true), [0, 0])
  assert.deepEqual(go("End", 0, 1), [0, 5])
  assert.deepEqual(go("End", 0, 1, true), [2, 5])
  assert.deepEqual(go("PageDown", 0, 1), [5, 1])
  assert.deepEqual(go("PageUp", 3, 1), [0, 1])
  assert.equal(go("a", 0, 0), null)
})

test("referencias señaladas en fórmulas", () => {
  const at = (text) => canPoint(text.replace("|", ""), text.indexOf("|"))
  for (const t of ["=|", "=SUMA(|)", "=A1+|", "=SI(A1>|", "=SUMA(A1;|", "=SUMA(A1:|"]) assert.equal(at(t), true, t)
  for (const t of ["|", "hola+|", "=A1|", "=SUMA(A1)|", "=12|", '="a(|"', "=|A1"]) assert.equal(at(t), false, t)
  assert.equal(rangeName({ row: 1, col: 1 }, { row: 1, col: 1 }), "B2")
  assert.equal(rangeName({ row: 4, col: 2 }, { row: 1, col: 1 }), "B2:C5")
})

test("F4 recorre los anclajes de la referencia bajo el cursor", () => {
  const press = (text, start = text.length) => cycleReference(text, start)?.text
  assert.equal(press("=A1"), "=$A$1")
  assert.equal(press("=$A$1"), "=A$1")
  assert.equal(press("=A$1"), "=$A1")
  assert.equal(press("=$A1"), "=A1")
  assert.equal(press("=B1*A1", 3), "=$B$1*A1")
  assert.equal(press("=SUMA(A1:B3"), "=SUMA($A$1:$B$3")
  assert.equal(press('="A1"'), undefined) // texto, no referencia
  assert.equal(press("=LOG10(5)", 6), undefined) // función, no referencia
  assert.equal(press("A1"), undefined)
  assert.deepEqual(cycleReference("=A1+2", 3), { text: "=$A$1+2", start: 1, end: 5 })
})

test("copiar una fórmula desplaza solo lo que no está fijo", () => {
  assert.equal(shiftFormula("=A1*$B$1+C$2+$D3", 2, 1), "=B3*$B$1+D$2+$D5")
  assert.equal(shiftFormula('=SUMA(A1:A3)&"A1"', 1, 0), '=SUMA(A2:A4)&"A1"')
  assert.equal(shiftFormula("=SUMA(A1:B2)", -1, 0), "=SUMA(#REF!)")
  assert.equal(shiftFormula("A1", 1, 1), "A1")
  assert.equal(one("=#REF!+1"), "#REF!")
})

test("relleno: fórmulas, negrita, series y repetición", () => {
  const s = new Sheet([["1", "=A1*$D$1", "x", "10"], ["2"]])
  s.toggleBold(0, 1)
  const b1 = areaOf({ row: 0, col: 1 })
  fill(s, b1, fillArea(b1, { row: 2, col: 1 }))
  assert.equal(s.getRaw(2, 1), "=A3*$D$1")
  assert.equal(s.isBold(2, 1), true)

  const series = areaOf({ row: 0, col: 0 }, { row: 1, col: 0 })
  fill(s, series, fillArea(series, { row: 3, col: 0 }))
  assert.deepEqual([s.getRaw(2, 0), s.getRaw(3, 0)], ["3", "4"])
  assert.equal(s.get(2, 1), 30)

  const c1 = areaOf({ row: 0, col: 2 })
  fill(s, c1, fillArea(c1, { row: 1, col: 2 }))
  assert.equal(s.getRaw(1, 2), "x")
})

test("el relleno crece en una sola dirección", () => {
  const source = areaOf({ row: 2, col: 2 })
  assert.deepEqual(fillArea(source, { row: 5, col: 3 }), { top: 2, left: 2, bottom: 5, right: 2 })
  assert.deepEqual(fillArea(source, { row: 2, col: 0 }), { top: 2, left: 0, bottom: 2, right: 2 })
  assert.deepEqual(fillArea(source, { row: 2, col: 2 }), source)
})

test("copiar y pegar respeta las referencias fijas", () => {
  const s = new Sheet([["1", "2", "=A1+$A1+A$1+$A$1"]])
  const c1 = areaOf({ row: 0, col: 2 })
  s.toggleBold(0, 2)
  const clip = copyCells(s, c1)
  pasteCells(s, clip, areaOf({ row: 2, col: 3 }))
  assert.equal(s.getRaw(2, 3), "=B3+$A3+B$1+$A$1")
  assert.equal(s.isBold(2, 3), true)

  // En una selección múltiplo del bloque, se repite.
  assert.deepEqual(pasteCells(s, clip, areaOf({ row: 1, col: 2 }, { row: 2, col: 2 })), { top: 1, left: 2, bottom: 2, right: 2 })
  assert.equal(s.getRaw(2, 2), "=A3+$A3+A$1+$A$1")

  // Texto de otra aplicación: sin desplazamiento.
  pasteCells(s, { top: null, cells: [[{ raw: "=A1" }, { raw: "7" }]] }, areaOf({ row: 4, col: 0 }))
  assert.deepEqual([s.getRaw(4, 0), s.getRaw(4, 1)], ["=A1", "7"])
})

test("cortar y pegar mueve las celdas y las referencias las siguen", () => {
  const s = new Sheet([["1", "2", "=A1+$B$1"], ["=SUMA(A1:B1)", "=A1:C1"]])
  s.toggleBold(0, 0)
  const source = areaOf({ row: 0, col: 0 }, { row: 0, col: 1 })
  assert.deepEqual(moveCells(s, source, { row: 3, col: 1 }), { top: 3, left: 1, bottom: 3, right: 2 })
  assert.deepEqual([s.getRaw(3, 1), s.getRaw(3, 2), s.getRaw(0, 0)], ["1", "2", ""])
  assert.equal(s.getRaw(0, 2), "=B4+$C$4")
  assert.equal(s.getRaw(1, 0), "=SUMA(B4:C4)")
  assert.equal(s.getRaw(1, 1), "=A1:C1") // el rango no estaba entero en lo cortado
  assert.deepEqual([s.isBold(3, 1), s.isBold(0, 0)], [true, false])

  // Destino solapado, y la fórmula movida conserva sus referencias a lo que no se movió.
  const t = new Sheet([["5", "=A1*2"]])
  moveCells(t, areaOf({ row: 0, col: 1 }), { row: 0, col: 2 })
  assert.equal(t.getRaw(0, 2), "=A1*2")
})

test("áreas referenciadas por una fórmula", () => {
  assert.deepEqual(referencedAreas('=A1+$A$1+SUMA(B3:B2)&"C1"'), [
    { top: 0, left: 0, bottom: 0, right: 0 },
    { top: 1, left: 1, bottom: 2, right: 1 },
  ])
  assert.deepEqual(referencedAreas("A1"), [])
})

test("decimales: los cálculos muestran 2 y los números escritos, como se escribieron", () => {
  const text = (cells, ref = "A1") => { const { row, col } = parseRef(ref); return new Sheet(cells).text(row, col) }
  assert.equal(text([["=1/3"]]), "0.33")
  assert.equal(text([["=SUMA(1;2)"]]), "3.00")
  assert.equal(text([["6.5"]]), "6.5")
  assert.equal(text([["=-0.001"]]), "0.00", "sin signo menos en un cero")
  assert.equal(text([["hola"]]), "hola")
  assert.equal(text([["=1=1"]]), "VERDADERO")
})

test("decimales: aumentar y disminuir a partir de lo que se muestra", () => {
  const after = (cells, deltas, ref = "A1") => {
    const sheet = new Sheet(cells)
    const { row, col } = parseRef(ref)
    for (const d of deltas) sheet.shiftDecimals(row, col, d)
    return sheet.text(row, col)
  }
  assert.equal(after([["6.5"]], [1]), "6.50", "un número escrito gana un decimal")
  assert.equal(after([["=1/3"]], [1]), "0.333", "un cálculo parte de 2")
  assert.equal(after([["=1/3"]], [-1]), "0.3")
  assert.equal(after([["=1/3"]], [-1, -1, -1]), "0", "no baja de cero")
  assert.equal(after([["6"]], [-1]), "6", "un entero no baja de cero")
  assert.equal(after([["=1/3"]], [...Array(20).fill(1)]), "0.3333333333", "el máximo son 10 decimales")
  assert.equal(after([["=1/3"]], [1, -1, -1]), "0.3", "los pasos parten de lo que se muestra: 2, 3, 2, 1")
  assert.equal(after([["hola"]], [1]), "hola", "el texto no tiene decimales")
  assert.equal(after([["=1=1"]], [1]), "VERDADERO", "ni los booleanos")
})

test("decimales: el valor sigue exacto y no se guardan en el CSV", () => {
  const sheet = new Sheet([["=1/3"]])
  sheet.shiftDecimals(0, 0, 1)
  assert.equal(sheet.get(0, 0), 1 / 3)
  assert.equal(sheet.getRaw(0, 0), "=1/3")
})

test("fechas: ISO, día primero (15/03/2026) y rechazo de fechas que no existen", () => {
  const iso = (t) => { const d = parseDate(t); return d ? dateToISO(d) : null }
  assert.equal(iso("2026-03-15"), "2026-03-15")
  assert.equal(iso("15/03/2026"), "2026-03-15")
  assert.equal(iso("15-03-2026"), "2026-03-15")
  assert.equal(iso("1/2/2026"), "2026-02-01")
  assert.equal(iso("31/02/2026"), null)
  assert.equal(iso("2026-02-29"), null)
  assert.equal(iso("15/3"), null)
  assert.equal(iso("hola"), null)
})

test("fechas escritas como 15/03/2026 se calculan y se muestran dd-mm-aaaa", () => {
  const sheet = new Sheet([["15/03/2026"], ["=DIA(A1)"], ["=DIAS(A1;\"2026-03-01\")"]])
  assert.equal(sheet.get(1, 0), 15)
  assert.equal(sheet.get(2, 0), 14)
  assert.equal(sheet.text(0, 0), "15-03-2026")
  assert.equal(sheet.getRaw(0, 0), "15/03/2026", "lo escrito se conserva")
})

test("el calendario empieza en lunes y tiene las semanas del mes", () => {
  const weeks = calendarWeeks(2026, 2) // marzo de 2026 empieza domingo
  assert.equal(weeks.length, 6)
  assert.deepEqual(weeks[0], [null, null, null, null, null, null, 1])
  assert.deepEqual(weeks[5], [30, 31, null, null, null, null, null])
  assert.equal(weeks.flat().filter((d) => d !== null).length, 31)
})
