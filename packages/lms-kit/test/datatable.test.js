import { test } from "node:test"
import assert from "node:assert/strict"
import { Sheet, isError } from "../src/sheet/engine.js"
import {
  DataTableError, computeDataTable, parseTableSpec, rangeText, writeDataTable,
} from "../src/sheet/datatable.js"

// Modelo: B1 = capital, B2 = tasa, B3 = capital + interés (salida).
// Tablas de prueba en D5 (una variable en columna), D10 (una variable en fila) y H1 (dos variables).
const model = () => new Sheet([
  ["Capital", "1000"],
  ["Tasa", "0.1"],
  ["Total", "=B1*(1+B2)"],
  [],
  [null, null, null, "", "=B3", "=B1*B2"],
  [null, null, null, "0.05"],
  [null, null, null, "0.1"],
  [null, null, null, "0.2"],
])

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
  const range = { top: 4, left: 3, bottom: 7, right: 5 }
  const results = computeDataTable(sheet, range, { colInput: { row: 1, col: 1 } })
  near(results[0][0], 1050); near(results[0][1], 50)
  near(results[1][0], 1100); near(results[1][1], 100)
  near(results[2][0], 1200); near(results[2][1], 200)
  assert.equal(sheet.getRaw(1, 1), "0.1", "la celda de entrada vuelve a su valor")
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
  const range = { top: 4, left: 3, bottom: 6, right: 5 }
  const results = computeDataTable(sheet, range, { rowInput: { row: 0, col: 1 } })
  near(results[0][0], 550); near(results[0][1], 2200)
  near(results[1][0], 50); near(results[1][1], 200)
  assert.equal(sheet.getRaw(0, 1), "1000")
})

test("tabla de dos variables: fórmula arriba a la izquierda, valores de fila y columna", () => {
  // Tabla en H1:J3: H1 = fórmula, I1:J1 = tasas, H2:H3 = capitales.
  const sheet = new Sheet([
    ["Capital", "1000", "", "", "", "", "", "=B3", "0.1", "0.2"],
    ["Tasa", "0.1", "", "", "", "", "", "500"],
    ["Total", "=B1*(1+B2)", "", "", "", "", "", "2000"],
  ])
  const range = { top: 0, left: 7, bottom: 2, right: 9 }
  const results = computeDataTable(sheet, range, { colInput: { row: 0, col: 1 }, rowInput: { row: 1, col: 1 } })
  near(results[0][0], 550); near(results[0][1], 600)
  near(results[1][0], 2200); near(results[1][1], 2400)
  assert.equal(sheet.getRaw(0, 1), "1000")
  assert.equal(sheet.getRaw(1, 1), "0.1")
})

test("una celda de entrada con fórmula vuelve a tener su fórmula", () => {
  // A1 = 10; B1 = entrada con fórmula (=A1*2); B2 = salida (=B1+1). Tabla en D1:E4: valores 3 y 7 en D2:D3… 
  const sheet = new Sheet([
    ["10", "=A1*2", "", "", "=B2"],
    ["", "=B1+1", "", "3"],
    ["", "", "", "7"],
  ])
  const results = computeDataTable(sheet, { top: 0, left: 3, bottom: 2, right: 4 }, { colInput: { row: 0, col: 1 } })
  near(results[0][0], 4) // B1 = 3 → B2 = 4
  near(results[1][0], 8) // B1 = 7 → B2 = 8
  assert.equal(sheet.getRaw(0, 1), "=A1*2", "la fórmula de la entrada vuelve")
  near(sheet.get(1, 1), 21) // con A1 = 10, la entrada vuelve a valer 20
})

test("un error de la fórmula de salida se devuelve como valor de error", () => {
  // A1 = entrada (0 da división por cero); B1 = 10/A1; tabla en D1:E3: valores 2 y 0 en D2:D3, salida =B1 en E1.
  const sheet = new Sheet([
    ["0", "=10/A1", "", "", "=B1"],
    ["", "", "", "2"],
    ["", "", "", "0"],
  ])
  const results = computeDataTable(sheet, { top: 0, left: 3, bottom: 2, right: 4 }, { colInput: { row: 0, col: 0 } })
  near(results[0][0], 5)
  assert.ok(isError(results[1][0]), "10/0 da error")
  assert.equal(sheet.getRaw(0, 0), "0", "la entrada vuelve a su valor")
})

test("writeDataTable escribe valores (sin fórmulas) con 2 decimales", () => {
  const sheet = model()
  const range = { top: 4, left: 3, bottom: 7, right: 5 }
  const results = computeDataTable(sheet, range, { colInput: { row: 1, col: 1 } })
  writeDataTable(sheet, range, results)
  assert.equal(sheet.getRaw(5, 4).startsWith("="), false, "el resultado es valor, no fórmula")
  assert.equal(sheet.text(5, 4), "1050.00")
  assert.equal(sheet.text(7, 5), "200.00")
  assert.equal(sheet.getRaw(1, 1), "0.1", "la entrada no cambia")
})

test("validaciones: rango pequeño, sin entradas, entrada dentro de la tabla", () => {
  const sheet = model()
  const small = { top: 4, left: 3, bottom: 4, right: 5 }
  assert.throws(() => computeDataTable(sheet, small, { colInput: { row: 1, col: 1 } }), DataTableError)
  const range = { top: 4, left: 3, bottom: 7, right: 5 }
  assert.throws(() => computeDataTable(sheet, range, {}), /al menos una celda de entrada/)
  assert.throws(() => computeDataTable(sheet, range, { colInput: { row: 5, col: 4 } }), /fuera de la tabla/)
})

test("parseTableSpec: acepta rangos en cualquier orden y celdas de entrada", () => {
  const spec = parseTableSpec({ range: "d8:c5", colInput: "b2", rowInput: "" })
  assert.deepEqual(spec.range, { top: 4, left: 2, bottom: 7, right: 3 })
  assert.deepEqual(spec.colInput, { row: 1, col: 1 })
  assert.equal(spec.rowInput, null)
  assert.throws(() => parseTableSpec({ range: "A1", colInput: "B2" }), /forma A1:C4/)
  assert.throws(() => parseTableSpec({ range: "A1:B2", colInput: "¿?" }), /no es válida/)
})

test("rangeText da el rango en A1", () => {
  assert.equal(rangeText({ top: 4, left: 3, bottom: 7, right: 5 }), "D5:F8")
})
