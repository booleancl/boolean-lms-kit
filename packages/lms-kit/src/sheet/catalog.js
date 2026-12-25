import { SPANISH, FORMULAJS_NAMES } from "./functions.js"
import { FORMULAJS } from "./formula-index.js"

/**
 * Ayuda de cada función de la planilla: firma, descripción, ejemplo y resultado.
 * Los parámetros se listan en orden; "…" indica que el último se repite. `result` es el texto que
 * muestra la celda; `data` (si existe) son las filas que el ejemplo necesita en A1, para las funciones
 * que trabajan con rangos. Los tests comprueban que cada ejemplo dé el resultado anunciado.
 */
export const CATALOG = {
  // --- matemáticas -------------------------------------------------------------
  SUMA: { params: ["número1", "[número2]", "…"], desc: "Suma los números. En los rangos ignora el texto.", example: "=SUMA(1;2;3)", result: "6" },
  PRODUCTO: { params: ["número1", "[número2]", "…"], desc: "Multiplica los números.", example: "=PRODUCTO(2;3;4)", result: "24" },
  PROMEDIO: { params: ["número1", "[número2]", "…"], desc: "Promedio de los números.", example: "=PROMEDIO(2;4;9)", result: "5" },
  MEDIANA: { params: ["número1", "[número2]", "…"], desc: "Valor central de los números.", example: "=MEDIANA(1;5;9)", result: "5" },
  MODA: { params: ["número1", "[número2]", "…"], desc: "Número que más se repite.", example: "=MODA(1;2;2;3)", result: "2" },
  "MODA.UNO": { params: ["número1", "[número2]", "…"], desc: "Como MODA: el número que más se repite.", example: "=MODA.UNO(1;2;2;3)", result: "2" },
  CONTAR: { params: ["valor1", "[valor2]", "…"], desc: "Cuenta los valores que son números.", example: '=CONTAR(1;"a";3)', result: "2" },
  CONTARA: { params: ["valor1", "[valor2]", "…"], desc: "Cuenta los valores que no están vacíos.", example: '=CONTARA(1;"a";3)', result: "3" },
  "CONTAR.BLANCO": { params: ["rango"], desc: "Cuenta las celdas vacías de un rango.", example: "=CONTAR.BLANCO(A1:A3)", result: "1", data: [["1"], [""], ["3"]] },
  "CONTAR.SI": { params: ["rango", "criterio"], desc: "Cuenta las celdas del rango que cumplen el criterio.", example: '=CONTAR.SI(A1:A3;">1")', result: "2", data: [["1"], ["2"], ["3"]] },
  "CONTAR.SI.CONJUNTO": { params: ["rango1", "criterio1", "[rango2]", "[criterio2]", "…"], desc: "Cuenta las filas que cumplen todos los criterios.", example: '=CONTAR.SI.CONJUNTO(A1:A3;">1";B1:B3;"x")', result: "1", data: [["1", "x"], ["2", "x"], ["3", "y"]] },
  "SUMAR.SI": { params: ["rango", "criterio", "[rango_suma]"], desc: "Suma las celdas del rango que cumplen el criterio.", example: '=SUMAR.SI(A1:A3;">1")', result: "5", data: [["1"], ["2"], ["3"]] },
  "SUMAR.SI.CONJUNTO": { params: ["rango_suma", "rango1", "criterio1", "…"], desc: "Suma las celdas que cumplen todos los criterios.", example: '=SUMAR.SI.CONJUNTO(A1:A3;B1:B3;"x")', result: "3", data: [["1", "x"], ["2", "x"], ["3", "y"]] },
  "PROMEDIO.SI": { params: ["rango", "criterio", "[rango_promedio]"], desc: "Promedio de las celdas que cumplen el criterio.", example: '=PROMEDIO.SI(A1:A3;">1")', result: "3", data: [["1"], ["2"], ["4"]] },
  "PROMEDIO.SI.CONJUNTO": { params: ["rango_promedio", "rango1", "criterio1", "…"], desc: "Promedio de las celdas que cumplen todos los criterios.", example: '=PROMEDIO.SI.CONJUNTO(A1:A3;B1:B3;"x")', result: "1.5", data: [["1", "x"], ["2", "x"], ["4", "y"]] },
  SUMAPRODUCTO: { params: ["matriz1", "[matriz2]", "…"], desc: "Multiplica los rangos término a término y suma los resultados.", example: "=SUMAPRODUCTO(A1:A2;B1:B2)", result: "11", data: [["1", "3"], ["2", "4"]] },
  RESIDUO: { params: ["número", "divisor"], desc: "Resto de dividir un número por otro.", example: "=RESIDUO(10;3)", result: "1" },
  POTENCIA: { params: ["número", "potencia"], desc: "Eleva un número a una potencia.", example: "=POTENCIA(2;10)", result: "1024" },
  RAIZ: { params: ["número"], desc: "Raíz cuadrada.", example: "=RAIZ(16)", result: "4" },
  SIGNO: { params: ["número"], desc: "1 si es positivo, -1 si es negativo y 0 si es cero.", example: "=SIGNO(-7)", result: "-1" },
  REDONDEAR: { params: ["número", "núm_decimales"], desc: "Redondea al número de decimales indicado.", example: "=REDONDEAR(3.14159;2)", result: "3.14" },
  "REDONDEAR.MAS": { params: ["número", "núm_decimales"], desc: "Redondea siempre hacia arriba, alejándose de cero.", example: "=REDONDEAR.MAS(2.1;0)", result: "3" },
  "REDONDEAR.MENOS": { params: ["número", "núm_decimales"], desc: "Redondea siempre hacia abajo, acercándose a cero.", example: "=REDONDEAR.MENOS(2.9;0)", result: "2" },
  ENTERO: { params: ["número"], desc: "Redondea hacia abajo al entero más cercano.", example: "=ENTERO(-2.5)", result: "-3" },
  TRUNCAR: { params: ["número", "[núm_decimales]"], desc: "Quita los decimales sin redondear.", example: "=TRUNCAR(2.789;1)", result: "2.7" },
  "MULTIPLO.SUPERIOR": { params: ["número", "factor"], desc: "Redondea hacia arriba al múltiplo del factor.", example: "=MULTIPLO.SUPERIOR(7;5)", result: "10" },
  "MULTIPLO.INFERIOR": { params: ["número", "factor"], desc: "Redondea hacia abajo al múltiplo del factor.", example: "=MULTIPLO.INFERIOR(7;5)", result: "5" },
  ALEATORIO: { params: [], desc: "Número aleatorio entre 0 y 1. Cambia cada vez que se recalcula.", example: "=ALEATORIO()" },
  "ALEATORIO.ENTRE": { params: ["inferior", "superior"], desc: "Entero aleatorio entre dos valores. Cambia al recalcular.", example: "=ALEATORIO.ENTRE(1;6)" },

  // --- estadística -------------------------------------------------------------
  "DESVEST": { params: ["número1", "[número2]", "…"], desc: "Desviación estándar muestral.", example: "=DESVEST(1;3)", result: "1.41421356237" },
  "DESVEST.M": { params: ["número1", "[número2]", "…"], desc: "Como DESVEST: desviación estándar muestral.", example: "=DESVEST.M(1;3)", result: "1.41421356237" },
  "DESVEST.P": { params: ["número1", "[número2]", "…"], desc: "Desviación estándar de toda la población.", example: "=DESVEST.P(1;3)", result: "1" },
  DESVESTP: { params: ["número1", "[número2]", "…"], desc: "Como DESVEST.P: desviación estándar de la población.", example: "=DESVESTP(1;3)", result: "1" },
  "VAR.S": { params: ["número1", "[número2]", "…"], desc: "Varianza muestral.", example: "=VAR.S(1;3)", result: "2" },
  "VAR.P": { params: ["número1", "[número2]", "…"], desc: "Varianza de toda la población.", example: "=VAR.P(1;3)", result: "1" },
  VARP: { params: ["número1", "[número2]", "…"], desc: "Como VAR.P: varianza de la población.", example: "=VARP(1;3)", result: "1" },
  "K.ESIMO.MAYOR": { params: ["matriz", "k"], desc: "El k-ésimo valor más grande de un rango.", example: "=K.ESIMO.MAYOR(A1:A4;2)", result: "4", data: [["1"], ["5"], ["3"], ["4"]] },
  "K.ESIMO.MENOR": { params: ["matriz", "k"], desc: "El k-ésimo valor más pequeño de un rango.", example: "=K.ESIMO.MENOR(A1:A4;2)", result: "3", data: [["1"], ["5"], ["3"], ["4"]] },
  JERARQUIA: { params: ["número", "referencia", "[orden]"], desc: "Posición de un número dentro de una lista. Con orden 0 (o vacío), el mayor es 1.", example: "=JERARQUIA(3;A1:A4)", result: "3", data: [["1"], ["5"], ["3"], ["4"]] },
  "JERARQUIA.EQV": { params: ["número", "referencia", "[orden]"], desc: "Como JERARQUIA: posición de un número dentro de una lista.", example: "=JERARQUIA.EQV(3;A1:A4)", result: "3", data: [["1"], ["5"], ["3"], ["4"]] },

  // --- lógica ------------------------------------------------------------------
  SI: { params: ["prueba_lógica", "valor_si_verdadero", "[valor_si_falso]"], desc: "Devuelve un valor si la condición es verdadera y otro si es falsa.", example: '=SI(2>1;"sí";"no")', result: "sí" },
  "SI.CONJUNTO": { params: ["prueba1", "valor1", "[prueba2]", "[valor2]", "…"], desc: "Devuelve el valor de la primera condición que se cumple.", example: '=SI.CONJUNTO(1>2;"a";2>1;"b")', result: "b" },
  "SI.ERROR": { params: ["valor", "valor_si_error"], desc: "Devuelve el valor alternativo si la fórmula da error.", example: '=SI.ERROR(1/0;"error")', result: "error" },
  "SI.ND": { params: ["valor", "valor_si_nd"], desc: "Como SI.ERROR, pero solo para el error #N/D.", example: '=SI.ND(COINCIDIR(9;A1:A2;0);"no está")', result: "no está", data: [["1"], ["2"]] },
  Y: { params: ["valor_lógico1", "[valor_lógico2]", "…"], desc: "VERDADERO si todos los valores son verdaderos.", example: "=Y(1<2;2<3)", result: "VERDADERO" },
  O: { params: ["valor_lógico1", "[valor_lógico2]", "…"], desc: "VERDADERO si alguno de los valores es verdadero.", example: "=O(1>2;2<3)", result: "VERDADERO" },
  NO: { params: ["valor_lógico"], desc: "Invierte un valor lógico.", example: "=NO(1>2)", result: "VERDADERO" },
  XO: { params: ["valor_lógico1", "[valor_lógico2]", "…"], desc: "VERDADERO si una cantidad impar de valores es verdadera.", example: "=XO(VERDADERO;FALSO)", result: "VERDADERO" },

  // --- búsqueda ----------------------------------------------------------------
  BUSCARV: { params: ["valor_buscado", "matriz_buscar_en", "indicador_columnas", "[ordenado]"], desc: "Busca en la primera columna y devuelve un valor de la misma fila.", example: '=BUSCARV("b";A1:B3;2;FALSO)', result: "2", data: [["a", "1"], ["b", "2"], ["c", "3"]] },
  BUSCARH: { params: ["valor_buscado", "matriz", "indicador_filas", "[ordenado]"], desc: "Como BUSCARV, pero busca en la primera fila.", example: '=BUSCARH("b";A1:C2;2;FALSO)', result: "2", data: [["a", "b", "c"], ["1", "2", "3"]] },
  BUSCARX: { params: ["valor_buscado", "matriz_buscar", "matriz_devolver", "[si_no_encuentra]"], desc: "Busca un valor en un rango y devuelve el valor de la misma posición en otro.", example: '=BUSCARX("b";A1:A3;B1:B3)', result: "2", data: [["a", "1"], ["b", "2"], ["c", "3"]] },
  INDICE: { params: ["matriz", "núm_fila", "[núm_columna]"], desc: "Devuelve el valor de una fila y columna de un rango.", example: "=INDICE(A1:B2;2;2)", result: "d", data: [["a", "b"], ["c", "d"]] },
  COINCIDIR: { params: ["valor_buscado", "matriz_buscar", "[tipo]"], desc: "Posición de un valor dentro de un rango. Con 0, coincidencia exacta.", example: '=COINCIDIR("c";A1:A3;0)', result: "3", data: [["a"], ["b"], ["c"]] },
  ELEGIR: { params: ["índice", "valor1", "[valor2]", "…"], desc: "Devuelve el valor que ocupa la posición indicada.", example: '=ELEGIR(2;"a";"b";"c")', result: "b" },

  // --- texto -------------------------------------------------------------------
  CONCATENAR: { params: ["texto1", "[texto2]", "…"], desc: "Une varios textos en uno.", example: '=CONCATENAR("a";"b";"c")', result: "abc" },
  UNIRCADENAS: { params: ["delimitador", "ignorar_vacías", "texto1", "…"], desc: "Une textos separados por un delimitador.", example: '=UNIRCADENAS("-";VERDADERO;"a";"b")', result: "a-b" },
  IZQUIERDA: { params: ["texto", "[núm_caracteres]"], desc: "Primeros caracteres de un texto.", example: '=IZQUIERDA("Boolean";4)', result: "Bool" },
  DERECHA: { params: ["texto", "[núm_caracteres]"], desc: "Últimos caracteres de un texto.", example: '=DERECHA("Boolean";3)', result: "ean" },
  EXTRAE: { params: ["texto", "posición_inicial", "núm_caracteres"], desc: "Caracteres de un texto desde una posición.", example: '=EXTRAE("Boolean";2;3)', result: "ool" },
  LARGO: { params: ["texto"], desc: "Cantidad de caracteres de un texto.", example: '=LARGO("hola")', result: "4" },
  MAYUSC: { params: ["texto"], desc: "Convierte el texto a mayúsculas.", example: '=MAYUSC("hola")', result: "HOLA" },
  MINUSC: { params: ["texto"], desc: "Convierte el texto a minúsculas.", example: '=MINUSC("HOLA")', result: "hola" },
  NOMPROPIO: { params: ["texto"], desc: "Pone en mayúscula la primera letra de cada palabra.", example: '=NOMPROPIO("ana pérez")', result: "Ana Pérez" },
  ESPACIOS: { params: ["texto"], desc: "Quita los espacios sobrantes: al inicio, al final y dobles.", example: '=ESPACIOS("  a   b ")', result: "a b" },
  SUSTITUIR: { params: ["texto", "texto_original", "texto_nuevo", "[núm_coincidencia]"], desc: "Reemplaza un texto por otro dentro de un texto.", example: '=SUSTITUIR("a-b-c";"-";"+")', result: "a+b+c" },
  REEMPLAZAR: { params: ["texto_original", "núm_inicial", "núm_caracteres", "texto_nuevo"], desc: "Reemplaza caracteres según su posición.", example: '=REEMPLAZAR("Hola";1;1;"J")', result: "Jola" },
  ENCONTRAR: { params: ["texto_buscado", "dentro_del_texto", "[núm_inicial]"], desc: "Posición de un texto dentro de otro. Distingue mayúsculas.", example: '=ENCONTRAR("b";"abc")', result: "2" },
  HALLAR: { params: ["texto_buscado", "dentro_del_texto", "[núm_inicial]"], desc: "Como ENCONTRAR, pero no distingue mayúsculas.", example: '=HALLAR("B";"abc")', result: "2" },
  VALOR: { params: ["texto"], desc: "Convierte un texto que es número en número.", example: '=VALOR("12.5")', result: "12.5" },
  REPETIR: { params: ["texto", "núm_veces"], desc: "Repite un texto varias veces.", example: '=REPETIR("ab";3)', result: "ababab" },
  IGUAL: { params: ["texto1", "texto2"], desc: "VERDADERO si los textos son idénticos (distingue mayúsculas).", example: '=IGUAL("a";"A")', result: "FALSO" },
  TEXTO: { params: ["valor", "formato"], desc: "Da formato a un número como texto. Por ejemplo, 0.00 muestra dos decimales.", example: '=TEXTO(3.14159;"0.00")', result: "3.14" },

  // --- fechas ------------------------------------------------------------------
  HOY: { params: [], desc: "Fecha de hoy. Cambia cada día.", example: "=HOY()" },
  AHORA: { params: [], desc: "Fecha y hora actuales.", example: "=AHORA()" },
  FECHA: { params: ["año", "mes", "día"], desc: "Crea una fecha a partir de año, mes y día.", example: "=FECHA(2024;3;15)", result: "15-03-2024" },
  ANO: { params: ["fecha"], desc: "Año de una fecha.", example: "=ANO(FECHA(2024;3;15))", result: "2024" },
  MES: { params: ["fecha"], desc: "Mes de una fecha (1 a 12).", example: "=MES(FECHA(2024;3;15))", result: "3" },
  DIA: { params: ["fecha"], desc: "Día del mes de una fecha.", example: "=DIA(FECHA(2024;3;15))", result: "15" },
  DIASEM: { params: ["fecha", "[tipo]"], desc: "Día de la semana. Con tipo 1 (o vacío), el domingo es 1.", example: "=DIASEM(FECHA(2024;3;15))", result: "6" },
  DIAS: { params: ["fecha_final", "fecha_inicial"], desc: "Cantidad de días entre dos fechas.", example: "=DIAS(FECHA(2024;3;15);FECHA(2024;3;1))", result: "14" },
  "FECHA.MES": { params: ["fecha_inicial", "meses"], desc: "Fecha que queda una cantidad de meses antes o después.", example: "=MES(FECHA.MES(FECHA(2024;1;15);2))", result: "3" },
  SIFECHA: { params: ["fecha_inicial", "fecha_final", "unidad"], desc: "Diferencia entre dos fechas: Y años, M meses, D días.", example: '=SIFECHA(FECHA(2000;1;1);FECHA(2024;3;15);"Y")', result: "24" },

  // --- información -------------------------------------------------------------
  ESBLANCO: { params: ["valor"], desc: "VERDADERO si la celda está vacía.", example: "=ESBLANCO(A1)", result: "VERDADERO", data: [[""]] },
  TABLA: { params: ["salida", "entrada", "valor", "[entrada2]", "[valor2]"], desc: "Lo que daría la celda salida si la entrada valiera valor. Es la base de las tablas de datos: se recalcula sola.", example: "=TABLA(B1;A1;5)", result: "10", data: [["10", "=A1*2"]] },
  ESNUMERO: { params: ["valor"], desc: "VERDADERO si el valor es un número.", example: "=ESNUMERO(5)", result: "VERDADERO" },
  ESTEXTO: { params: ["valor"], desc: "VERDADERO si el valor es texto.", example: '=ESTEXTO("a")', result: "VERDADERO" },
  ESERROR: { params: ["valor"], desc: "VERDADERO si el valor es un error (de cualquier tipo).", example: "=ESERROR(1/0)", result: "VERDADERO" },
  ESNOD: { params: ["valor"], desc: "VERDADERO si el valor es el error #N/D.", example: "=ESNOD(COINCIDIR(9;A1:A2;0))", result: "VERDADERO", data: [["1"], ["2"]] },
  NOD: { params: [], desc: "Devuelve el error #N/D, que significa que no se encontró el valor.", example: "=NOD()", result: "#N/A" },

  // --- financieras (las demás, de formulajs, tienen ayuda generada: ver formula-index.js) ---
  PAGO: { params: ["tasa", "nper", "va", "[vf]", "[tipo]"], desc: "Pago periódico de un préstamo o una inversión, con tasa y cuotas constantes. Sale negativo: es dinero que se paga.", example: "=PAGO(0.05/12;360;200000)", result: "-1073.64324602" },
  VA: { params: ["tasa", "nper", "pago", "[vf]", "[tipo]"], desc: "Valor presente de una serie de pagos iguales: cuánto valen hoy.", example: "=VA(0.05/12;360;-1000)", result: "186281.617046" },
  VF: { params: ["tasa", "nper", "pago", "[va]", "[tipo]"], desc: "Valor futuro de una inversión con pagos periódicos y tasa constante.", example: "=VF(0.06/12;120;-100)", result: "16387.9346806" },
  NPER: { params: ["tasa", "pago", "va", "[vf]", "[tipo]"], desc: "Cantidad de períodos necesarios para pagar un préstamo o llegar a un monto.", example: "=NPER(0.06/12;-100;-1000;10000)", result: "71.5131780155" },
  TASA: { params: ["nper", "pago", "va", "[vf]", "[tipo]", "[estimación]"], desc: "Tasa de interés por período de una anualidad.", example: "=TASA(48;-200;8000)", result: "0.0077014724882" },
  PAGOINT: { params: ["tasa", "periodo", "nper", "va", "[vf]", "[tipo]"], desc: "Parte de interés de la cuota de un período determinado.", example: "=PAGOINT(0.1/12;1;36;8000)", result: "-66.6666666667" },
  PAGOPRIN: { params: ["tasa", "periodo", "nper", "va", "[vf]", "[tipo]"], desc: "Parte de capital (amortización) de la cuota de un período determinado.", example: "=PAGOPRIN(0.1/12;1;36;8000)", result: "-191.470830884" },
  VNA: { params: ["tasa", "valor1", "[valor2]", "…"], desc: "Valor presente neto de flujos periódicos descontados a una tasa. El primer flujo ocurre al final del primer período.", example: "=VNA(0.1;-10000;3000;4200;6800)", result: "1188.44341234" },
  TIR: { params: ["valores", "[estimación]"], desc: "Tasa interna de retorno de flujos periódicos: la tasa que deja en cero el valor presente neto. Los flujos van en un rango.", example: "=TIR(A1:A6)", result: "0.0866309480595", data: [["-70000"], ["12000"], ["15000"], ["18000"], ["21000"], ["26000"]] },
  TIRM: { params: ["valores", "tasa_financiamiento", "tasa_reinversión"], desc: "Tasa interna de retorno modificada: considera la tasa a la que se financian las salidas y la de reinversión de las entradas.", example: "=TIRM(A1:A6;0.1;0.12)", result: "0.0986691073372", data: [["-70000"], ["12000"], ["15000"], ["18000"], ["21000"], ["26000"]] },
  "VNA.NO.PER": { params: ["tasa", "valores", "fechas"], desc: "Valor presente neto de flujos que no ocurren en períodos iguales, según sus fechas. La primera fecha es el inicio.", example: "=VNA.NO.PER(0.1;A1:A3;B1:B3)", result: "112.991030004", data: [["-1000", "2024-01-01"], ["500", "2024-07-01"], ["700", "2025-01-01"]] },
  "TIR.NO.PER": { params: ["valores", "fechas", "[estimación]"], desc: "Tasa interna de retorno de flujos que no ocurren en períodos iguales, según sus fechas.", example: "=TIR.NO.PER(A1:A3;B1:B3)", result: "0.261263509779", data: [["-1000", "2024-01-01"], ["500", "2024-07-01"], ["700", "2025-01-01"]] },
  "INT.EFECTIVO": { params: ["tasa_nominal", "npery"], desc: "Tasa efectiva anual equivalente a una tasa nominal capitalizada n veces al año.", example: "=INT.EFECTIVO(0.1;12)", result: "0.104713067441" },
  "TASA.NOMINAL": { params: ["tasa_efectiva", "npery"], desc: "Tasa nominal anual que, capitalizada n veces al año, da la tasa efectiva indicada.", example: "=TASA.NOMINAL(0.10471;12)", result: "0.0999972001714" },
  DB: { params: ["costo", "valor_residual", "vida", "período", "[mes]"], desc: "Depreciación de un bien por saldo fijo, en un período.", example: "=DB(1000000;100000;6;1)", result: "319000" },
  DDB: { params: ["costo", "valor_residual", "vida", "período", "[factor]"], desc: "Depreciación por saldo doble decreciente, en un período.", example: "=DDB(2400;300;10;1)", result: "480" },
  SLN: { params: ["costo", "valor_residual", "vida"], desc: "Depreciación lineal: el mismo monto en cada período.", example: "=SLN(30000;7500;10)", result: "2250" },
  SYD: { params: ["costo", "valor_residual", "vida", "período"], desc: "Depreciación por suma de dígitos de los años, en un período.", example: "=SYD(30000;7500;10;1)", result: "4090.90909091" },
}

const stripAccents = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "")
/** Nombre sin tildes y en mayúsculas: así se busca en la planilla. */
export const normName = (s) => stripAccents(s).toUpperCase()

/** Nombre en español -> nombre en inglés -> español, para saber si una función de formulajs ya tiene nombre en español. */
const ENGLISH_TO_SPANISH = {}
for (const [es, en] of Object.entries(SPANISH)) ENGLISH_TO_SPANISH[en] ??= es

/**
 * Ayuda de una función escrita con su nombre en español o en inglés. Devuelve `null` si la función no existe.
 * `key` identifica el código real (en sources.js); `english` es el nombre en inglés, si lo tiene.
 */
export function helpEntry(rawName) {
  const up = normName(rawName)
  if (CATALOG[up]) return { name: up, key: up, english: SPANISH[up] ?? null, ...CATALOG[up] }
  const en = SPANISH[up] ?? up
  const es = ENGLISH_TO_SPANISH[en]
  if (es && CATALOG[es]) return { name: es, key: es, english: en, ...CATALOG[es] }
  const fjs = [en, FORMULAJS_NAMES[en], en.replace(/\./g, "")].find((n) => n && FORMULAJS[n])
  if (!fjs) return null
  return { name: up, key: fjs, english: fjs, ...FORMULAJS[fjs], generated: true }
}

/**
 * Nombres que empiezan con `prefix`: primero los del español, después los de formulajs en inglés, en
 * orden alfabético. Un nombre en inglés se omite si su equivalente en español ya aparece (SUM y SUMA).
 */
export function suggestions(prefix, limit = 8) {
  const p = normName(prefix)
  const spanish = Object.keys(SPANISH).filter((n) => n.startsWith(p)).sort()
  const english = Object.keys(FORMULAJS)
    .filter((n) => n.startsWith(p) && !(ENGLISH_TO_SPANISH[n]?.startsWith(p)))
    .sort()
  return [...spanish, ...english].slice(0, limit)
}

