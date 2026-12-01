import { test } from "node:test"
import assert from "node:assert/strict"
import { matchesAE, score, summarizeLevels } from "../src/quiz/score.js"

test("puntaje y umbral de logro", () => {
  assert.deepEqual(score([true, true, true, false, false], 0.6), { correct: 3, total: 5, score: 0.6, passed: true })
  assert.equal(score([true, false], 0.6).passed, false)
  assert.equal(score([], 0).passed, false)
})

test("filtro por aprendizaje esperado", () => {
  assert.ok(matchesAE("1", null))
  assert.ok(matchesAE("2", 2))
  assert.ok(!matchesAE("1", "2"))
  assert.ok(!matchesAE("", "1"))
})

test("autoevaluación: cuenta los niveles elegidos y las preguntas sin responder", () => {
  const levels = ["Logrado", "Medianamente logrado", "No logrado"]
  assert.deepEqual(summarizeLevels(["Logrado", "No logrado", "Logrado", "Medianamente logrado"], levels), {
    counts: { Logrado: 2, "Medianamente logrado": 1, "No logrado": 1 },
    pending: 0,
    total: 4,
    complete: true,
  })
  const partial = summarizeLevels(["Logrado", null, null], levels)
  assert.equal(partial.pending, 2)
  assert.equal(partial.complete, false)
  assert.equal(partial.counts["No logrado"], 0)
})
