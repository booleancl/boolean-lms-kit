import { test } from "node:test"
import assert from "node:assert/strict"
import { Sheet, isError } from "../src/sheet/engine.js"
import {
  DataTableError, parseTableSpec, rangeText, studentRaw, tableFormulas, writeDataTable,
} from "../src/sheet/datatable.js"

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-9, `${actual} ≠ ${expected}`)

test("tabla de una variable en columna: valores abajo, fórmulas arriba", () => {
  const sheet = new Sheet([
    ["Capital", "1000"],
    ["Tasa", "0.1"],
    ["Total", "=B1*(1+B2)"],
    [],
    ["", "", "", "", "=B3", "=B1*B2"],
    ["", "", "", "0.05"],
    ["", "", "", "0.1"],
    ["", "", "", "0.2"],
  ])
  writeDataTable(sheet, { top: 4, left: 3, bottom: 7, right: 5 }, { colInput: { row: 1, col: 1 } })
  near(sheet.get(5, 4), 1050); near(sheet.get(5, 5), 50)
  near(sheet.get(6, 4), 1100); near(sheet.get(6, 5), 100)
  near(sheet.get(7, 4), 1200); near(sheet.get(7, 5), 200)
  assert.equal(sheet.getRaw(1, 1), "0.1", "la celda de entrada no cambia")
  near(sheet.get(2, 1), 1100)
})

test("tabla de una variable en fila: valores arriba, fórmulas a la izquierda", () => {
  const sheet = new Sheet([
    ["Capital", "1000"],
    ["Tasa", "0.1"],
    ["Total", "=B1*(1+B2)"],
    [],
    ["", "", "", "", "500", "2000"],
    ["", "", "", "=B3"],
    ["", "", "", "=B1*B2"],
  ])
  writeDataTable(sheet, { top: 4, left: 3, bottom: 6, right: 5 }, { rowInput: { row: 0, col: 1 } })
  near(sheet.get(5, 4), 550); near(sheet.get(5, 5), 2200)
  near(sheet.get(6, 4), 50); near(sheet.get(6, 5), 200)
  assert.equal(sheet.getRaw(0, 1), "1000")
})

test("tabla de dos variables: fórmula arriba a la izquierda, valores de fila y columna", () => {
  // Tabla en H1:J3: H1 = fórmula, I1:J1 = tasas, H2:H3 = capitales.
  const sheet = new Sheet([
    ["Capital", "1000", "", "", "", "", "", "=B3", "0.1", "0.2"],
    ["Tasa", "0.1", "", "", "", "", "", "500"],
    ["Total", "=B1*(1+B2)", "", "", "", "", "", "2000"],
  ])
  writeDataTable(sheet, { top: 0, left: 7, bottom: 2, right: 9 }, { colInput: { row: 0, col: 1 }, rowInput: { row: 1, col: 1 } })
  near(sheet.get(1, 8), 550); near(sheet.get(1, 9), 600)
  near(sheet.get(2, 8), 2200); near(sheet.get(2, 9), 2400)
  assert.equal(sheet.getRaw(0, 1), "1000")
  assert.equal(sheet.getRaw(1, 1), "0.1")
})

test("las tablas se recalculan solas cuando cambia un valor", () => {
  const sheet = new Sheet([
    ["Capital", "1000"],
    ["Tasa", "0.1"],
    ["Total", "=B1*(1+B2)"],
    [],
    ["", "", "", "", "=B3", "=B1*B2"],
    ["", "", "", "0.05"],
    ["", "", "", "0.1"],
  ])
  writeDataTable(sheet, { top: 4, left: 3, bottom: 6, right: 5 }, { colInput: { row: 1, col: 1 } })
  near(sheet.get(5, 4), 1050)
  sheet.set(0, 1, "2000") // cambia el capital
  near(sheet.get(5, 4), 2100)
  near(sheet.get(6, 5), 200)
})

test("una cadena de fórmulas intermedias también se recalcula dentro de la tabla", () => {
  // B1 = entrada; B2 = B1*2; B3 = B2+1 (salida). La tabla prueba B1 = 3 y 7.
  const sheet = new Sheet([
    ["10", "=A1*2", "", "", "=B3"],
    ["", "=B1*2", "", "3"],
    ["", "=B2+1", "", "7"],
  ])
  writeDataTable(sheet, { top: 0, left: 3, bottom: 2, right: 4 }, { colInput: { row: 0, col: 1 } })
  near(sheet.get(1, 4), 7) // B1 = 3 → B3 = 7
  near(sheet.get(2, 4), 15) // B1 = 7 → B3 = 15
  assert.equal(sheet.getRaw(0, 1), "=A1*2", "la fórmula de la entrada vuelve")
  near(sheet.get(0, 1), 20)
})

test("un error de la fórmula de salida se devuelve como valor de error", () => {
  // A1 = entrada (0 da división por cero); B1 = 10/A1; tabla en D1:E3: valores 2 y 0 en D2:D3, salida =B1 en E1.
  const sheet = new Sheet([
    ["0", "=10/A1", "", "", "=B1"],
    ["", "", "", "2"],
    ["", "", "", "0"],
  ])
  writeDataTable(sheet, { top: 0, left: 3, bottom: 2, right: 4 }, { colInput: { row: 0, col: 0 } })
  near(sheet.get(1, 4), 5)
  assert.ok(isError(sheet.get(2, 4)), "10/0 da error")
  assert.equal(sheet.getRaw(0, 0), "0", "la entrada no cambia")
})

test("las celdas de resultado son fórmulas TABLA con la salida y el valor de su fila o columna", () => {
  const formulas = tableFormulas(
    { top: 4, left: 3, bottom: 6, right: 5 },
    { colInput: { row: 1, col: 1 } },
  )
  assert.deepEqual(formulas, [
    ["=TABLA(E$5; $B$2; $D6)", "=TABLA(F$5; $B$2; $D6)"],
    ["=TABLA(E$5; $B$2; $D7)", "=TABLA(F$5; $B$2; $D7)"],
  ])
})

test("validaciones: rango pequeño, sin entradas, entrada dentro de la tabla", () => {
  const range = { top: 4, left: 3, bottom: 7, right: 5 }
  assert.throws(() => tableFormulas({ top: 4, left: 3, bottom: 4, right: 5 }, { colInput: { row: 1, col: 1 } }), DataTableError)
  assert.throws(() => tableFormulas(range, {}), /al menos una celda de entrada/)
  assert.throws(() => tableFormulas(range, { colInput: { row: 5, col: 4 } }), /fuera de la tabla/)
})

test("parseTableSpec: acepta rangos en cualquier orden y celdas de entrada", () => {
  const spec = parseTableSpec({ range: "d8:c5", colInput: "b2", rowInput: "" })
  assert.deepEqual(spec.range, { top: 4, left: 2, bottom: 7, right: 3 })
  assert.deepEqual(spec.colInput, { row: 1, col: 1 })
  assert.equal(spec.rowInput, null)
  assert.throws(() => parseTableSpec({ range: "A1", colInput: "B2" }), /forma A1:C4/)
  assert.throws(() => parseTableSpec({ range: "A1:B2", colInput: "¿?" }), /no es válida/)
})

test("studentRaw: las celdas TABLA salen como valor, el resto como fórmula", () => {
  const sheet = new Sheet([
    ["Capital", "1000"],
    ["Tasa", "0.1"],
    ["Total", "=B1*(1+B2)"],
    [],
    ["", "", "", "", "=B3", "=B1*B2"],
    ["", "", "", "0.05"],
    ["", "", "", "0.1"],
  ])
  writeDataTable(sheet, { top: 4, left: 3, bottom: 6, right: 5 }, { colInput: { row: 1, col: 1 } })
  assert.equal(studentRaw(sheet, 5, 4), "1050", "resultado como valor")
  assert.equal(studentRaw(sheet, 2, 1), "=B1*(1+B2)", "fórmula normal se conserva")
  assert.equal(studentRaw(sheet, 1, 1), "0.1", "entrada se conserva")
  assert.ok(sheet.getRaw(5, 4).startsWith("=TABLA("), "la planilla conserva la fórmula")
})

test("studentRaw: decimales sin ruido de coma flotante", () => {
  // La salida es D1 = A1+B1: 0.1 + 0.2 = 0.30000000000000004 en JavaScript.
  const sheet = new Sheet([
    ["0.1", "0.2", "=TABLA(D1; A1; A1)", "=A1+B1"],
  ])
  assert.equal(studentRaw(sheet, 0, 2), "0.3")
})

test("una tabla que se usa a sí misma no se cuelga: da #REF!", () => {
  const sheet = new Sheet([["=TABLA(A1; B1; 1)", ""]])
  assert.ok(isError(sheet.get(0, 0)))
})

test("rangeText da el rango en A1", () => {
  assert.equal(rangeText({ top: 4, left: 3, bottom: 7, right: 5 }), "D5:F8")
})
