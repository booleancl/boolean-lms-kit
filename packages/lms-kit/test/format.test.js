import { test } from "node:test"
import assert from "node:assert/strict"
import { Sheet, groupThousands } from "../src/sheet/engine.js"

const SEP = "\u202F"

test("groupThousands separa los miles de la parte entera y no toca los decimales", () => {
  assert.equal(groupThousands("1050.00"), `1${SEP}050.00`)
  assert.equal(groupThousands("1234567.5"), `1${SEP}234${SEP}567.5`)
  assert.equal(groupThousands("-1050.00"), `-1${SEP}050.00`)
  assert.equal(groupThousands("999"), "999")
  assert.equal(groupThousands("0.12345"), "0.12345")
})

test("la celda muestra los miles; el valor, la barra de fórmulas y el CSV no cambian", () => {
  const sheet = new Sheet([
    ["1234.5"],
    ["=A1*2"],
    ["=A1*-1"],
  ])
  assert.equal(sheet.text(0, 0), `1${SEP}234.5`, "número escrito: como se escribió, con miles")
  assert.equal(sheet.text(1, 0), `2${SEP}469.00`, "cálculo: 2 decimales y miles")
  assert.equal(sheet.text(2, 0), `-1${SEP}234.50`)
  assert.equal(sheet.get(1, 0), 2469, "el valor sigue siendo un número")
  assert.equal(sheet.getRaw(1, 0), "=A1*2", "la fórmula no cambia")
})

test("los números pequeños y el texto no cambian", () => {
  const sheet = new Sheet([["42"], ["hola"], ["=A1/0"]])
  assert.equal(sheet.text(0, 0), "42")
  assert.equal(sheet.text(1, 0), "hola")
  assert.equal(sheet.text(2, 0), "#DIV/0!")
})
