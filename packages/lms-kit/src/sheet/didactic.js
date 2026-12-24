/**
 * Versiones didácticas de algunas funciones: JavaScript corto que hace lo mismo para los casos
 * comunes. No maneja todos los errores ni todos los tipos (eso lo hace el motor de la planilla); los
 * tests comprueban que coincidan en esos casos. Cada texto declara una función con el nombre de la
 * clave, con "." reemplazado por "_".
 */
export const DIDACTIC = {
  SUMA: `function SUMA(...args) {
  let total = 0
  for (const arg of args) {
    // En un rango se suman solo los números; un valor suelto se suma tal cual.
    if (Array.isArray(arg)) {
      for (const fila of arg) for (const v of fila) if (typeof v === "number") total += v
    } else {
      total += Number(arg ?? 0)
    }
  }
  return total
}`,

  PRODUCTO: `function PRODUCTO(...args) {
  let total = 1
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const fila of arg) for (const v of fila) if (typeof v === "number") total *= v
    } else {
      total *= Number(arg)
    }
  }
  return total
}`,

  PROMEDIO: `function PROMEDIO(...args) {
  const numeros = []
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const fila of arg) for (const v of fila) if (typeof v === "number") numeros.push(v)
    } else {
      numeros.push(Number(arg))
    }
  }
  // Suma todos y divide entre la cantidad.
  const suma = numeros.reduce((acum, n) => acum + n, 0)
  return suma / numeros.length
}`,

  MEDIANA: `function MEDIANA(...args) {
  const numeros = []
  for (const arg of args) {
    if (Array.isArray(arg)) {
      for (const fila of arg) for (const v of fila) if (typeof v === "number") numeros.push(v)
    } else {
      numeros.push(Number(arg))
    }
  }
  // Ordenados, el del medio; si hay dos del medio, su promedio.
  numeros.sort((a, b) => a - b)
  const mitad = Math.floor(numeros.length / 2)
  if (numeros.length % 2 === 1) return numeros[mitad]
  return (numeros[mitad - 1] + numeros[mitad]) / 2
}`,

  CONTAR: `function CONTAR(...args) {
  let n = 0
  for (const arg of args) {
    // Cuenta los números: en un rango, las celdas con número; un valor suelto, si es número.
    const valores = Array.isArray(arg) ? arg.flat() : [arg]
    for (const v of valores) if (typeof v === "number") n++
  }
  return n
}`,

  CONTARA: `function CONTARA(...args) {
  let n = 0
  for (const arg of args) {
    // Cuenta lo que no está vacío (null es una celda vacía).
    const valores = Array.isArray(arg) ? arg.flat() : [arg]
    for (const v of valores) if (v !== null) n++
  }
  return n
}`,

  "CONTAR.SI": `function CONTAR_SI(rango, criterio) {
  // El criterio puede empezar con un operador: ">1", "<=3", "<>5"... Sin operador es igualdad.
  const operadores = [">=", "<=", "<>", ">", "<", "="]
  let op = "="
  let limite = String(criterio)
  for (const o of operadores) {
    if (limite.startsWith(o)) {
      op = o
      limite = limite.slice(o.length)
      break
    }
  }
  limite = Number(limite)
  let n = 0
  for (const v of rango.flat()) {
    if (typeof v !== "number") continue
    if (op === ">" && v > limite) n++
    else if (op === "<" && v < limite) n++
    else if (op === ">=" && v >= limite) n++
    else if (op === "<=" && v <= limite) n++
    else if (op === "<>" && v !== limite) n++
    else if (op === "=" && v === limite) n++
  }
  return n
}`,

  "SUMAR.SI": `function SUMAR_SI(rango, criterio) {
  // Como CONTAR.SI, pero suma en vez de contar.
  const operadores = [">=", "<=", "<>", ">", "<", "="]
  let op = "="
  let limite = String(criterio)
  for (const o of operadores) {
    if (limite.startsWith(o)) {
      op = o
      limite = limite.slice(o.length)
      break
    }
  }
  limite = Number(limite)
  let total = 0
  for (const v of rango.flat()) {
    if (typeof v !== "number") continue
    if (op === ">" && v > limite) total += v
    else if (op === "<" && v < limite) total += v
    else if (op === ">=" && v >= limite) total += v
    else if (op === "<=" && v <= limite) total += v
    else if (op === "<>" && v !== limite) total += v
    else if (op === "=" && v === limite) total += v
  }
  return total
}`,

  REDONDEAR: `function REDONDEAR(numero, decimales) {
  // Trabaja con el valor absoluto para que -2.5 vaya a -3 (lejos de cero), como en la planilla.
  const factor = 10 ** decimales
  const redondeado = Math.round(Math.abs(numero) * factor) / factor
  return Math.sign(numero) * redondeado
}`,

  ENTERO: `function ENTERO(numero) {
  // Hacia abajo: -2.5 queda en -3.
  return Math.floor(numero)
}`,

  RESIDUO: `function RESIDUO(numero, divisor) {
  // El resto tiene el signo del divisor: RESIDUO(-3; 2) es 1.
  return numero - divisor * Math.floor(numero / divisor)
}`,

  POTENCIA: `function POTENCIA(base, exponente) {
  return base ** exponente
}`,

  RAIZ: `function RAIZ(numero) {
  return Math.sqrt(numero)
}`,

  SIGNO: `function SIGNO(numero) {
  return Math.sign(numero)
}`,

  SI: `function SI(prueba, valorSiVerdadero, valorSiFalso) {
  // Aquí se reciben ya calculados ambos valores. La planilla solo calcula el que corresponde.
  return prueba ? valorSiVerdadero : valorSiFalso
}`,

  "SI.ERROR": `function SI_ERROR(valor, valorSiError) {
  // Un error (como #DIV/0!) se representa aquí como un objeto Error.
  return valor instanceof Error ? valorSiError : valor
}`,

  Y: `function Y(...valores) {
  // Verdadero solo si todos lo son.
  for (const v of valores) if (v !== true) return false
  return true
}`,

  O: `function O(...valores) {
  // Verdadero si alguno lo es.
  for (const v of valores) if (v === true) return true
  return false
}`,

  NO: `function NO(valor) {
  return !valor
}`,

  BUSCARV: `function BUSCARV(valorBuscado, matriz, columna) {
  // Recorre la primera columna; al encontrar el valor, devuelve la celda de la columna pedida.
  for (const fila of matriz) {
    if (fila[0] === valorBuscado) return fila[columna - 1]
  }
  return "#N/A"
}`,

  CONCATENAR: `function CONCATENAR(...textos) {
  let resultado = ""
  for (const t of textos) {
    if (Array.isArray(t)) resultado += t.flat().map((v) => v ?? "").join("")
    else resultado += String(t ?? "")
  }
  return resultado
}`,

  IZQUIERDA: `function IZQUIERDA(texto, cantidad = 1) {
  return texto.slice(0, cantidad)
}`,

  DERECHA: `function DERECHA(texto, cantidad = 1) {
  if (cantidad === 0) return ""
  return texto.slice(-cantidad)
}`,

  LARGO: `function LARGO(texto) {
  return texto.length
}`,

  MAYUSC: `function MAYUSC(texto) {
  return texto.toUpperCase()
}`,
}

/** Nombre de la función que declara la versión didáctica de `name`. */
export const didacticName = (name) => name.replace(/\./g, "_")
