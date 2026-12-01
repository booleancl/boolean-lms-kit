/** Filtra por aprendizaje esperado. Sin `ae`, todas las preguntas aplican. */
export function matchesAE(itemAE, ae) {
  return !ae || String(itemAE) === String(ae)
}

/** `results` es un arreglo de booleanos (true = respuesta correcta). */
export function score(results, minScore) {
  const total = results.length
  const correct = results.filter(Boolean).length
  const ratio = total ? correct / total : 0
  return { correct, total, score: ratio, passed: total > 0 && ratio >= minScore }
}

/**
 * Autoevaluación: `chosen` es el nivel elegido en cada pregunta (null = sin responder) y `levels` los niveles
 * en el orden en que se muestran. Devuelve cuántas preguntas quedaron en cada nivel y cuántas faltan.
 */
export function summarizeLevels(chosen, levels) {
  const counts = new Map(levels.map((level) => [level, 0]))
  let pending = 0
  for (const level of chosen) {
    if (level == null) pending++
    else counts.set(level, (counts.get(level) ?? 0) + 1)
  }
  return { counts: Object.fromEntries(counts), pending, total: chosen.length, complete: pending === 0 }
}
