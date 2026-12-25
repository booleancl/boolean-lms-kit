# boolean-lms-kit

Layouts, includes y frontend interactivo para sitios LMS Jamstack con Jekyll
(just-the-docs + jekyll-vite). MIT © Academia Boolean SpA.

Los ejemplos se escriben **en archivos de su lenguaje**, con celdas estilo Jupytext:

```python
# title: Variables

# %% Asignación
x = 1
print(x)

# %% Otra pestaña
print(x + 1)
```

Cada archivo de `_examples/` se convierte en una página `/interactive/<ruta>.html`:

| Archivo | Página | Celdas |
| --- | --- | --- |
| `.py` | editor + Python (Pyodide) | `# %%` |
| `.js` | editor + JavaScript en el navegador | `// %%` |
| `.sql` | editor + SQLite (sql.js), resultados en tabla | `-- %%` |
| `.csv` | planilla de cálculo editable con fórmulas | — |
| `.md` | mapa mental (markmap) | — |

Cada celda es una pestaña. Los archivos y carpetas que empiezan con `_` no generan página
(sirven para esquemas SQL o bases de datos compartidas).

### Gráficos en Python

Basta con `import matplotlib.pyplot as plt`: Pyodide descarga el paquete la primera vez y cada figura
se muestra en la consola del editor con `plt.show()` (o al terminar la ejecución, como en Jupyter).
Usa `{% python_example python/graficos.py height=700 %}` para dar espacio al gráfico.

### SQL

```sql
-- title: Consultas a una tienda
-- schema: _schemas/tienda.sql      (uno o más .sql separados por coma, se ejecutan al cargar)
-- db: _db/estudiantes.sqlite       (opcional: base SQLite existente, se publica junto a la página)

-- %% JOIN
SELECT c.nombre, SUM(p.precio) FROM pedidos ...
```

Las rutas son relativas al archivo y no pueden salir de `_examples/`. La base se mantiene entre
ejecuciones (un `INSERT` se acumula) y **Reset** la vuelve a crear.

### Planilla

```csv
# title: Notas del curso
Estudiante,Nota 1,Nota 2,Promedio
Ana,6.5,5.8,=PROMEDIO(B2:C2)
Benjamín,3.2,4.5,"=SI(PROMEDIO(B3:C3)>=4;""Aprobado"";""Reprobado"")"
```

- Las celdas que empiezan con `=` son fórmulas: referencias (`A1`, `$A$1`), rangos (`A1:C3`),
  operadores `+ - * / ^ & %` y comparaciones.
- Funciones en español (`SUMA`, `PROMEDIO`, `SI`, `CONTAR.SI`, `BUSCARV`, `BUSCARX`, `REDONDEAR`, `HOY`…)
  y en inglés (`SUM`, `AVERAGE`, `IF`, `COUNTIF`, `VLOOKUP`… y el resto de [formulajs](https://formulajs.info/functions/)).
  Los argumentos se separan con `;` o `,`. Los decimales usan punto (`6.5`).
- Una fórmula con `,` o `"` debe ir entre comillas, como en cualquier CSV (las comillas internas se duplican).
  Con `# delimiter: ;` el archivo usa `;` como separador de columnas.
- Valores: números, `50%`, `VERDADERO`/`FALSO`, fechas `2026-03-15`; `'123` fuerza texto.
- Errores como en Sheets/Excel: `#DIV/0!`, `#VALUE!`, `#NAME?`, `#N/A`, `#REF!` (incluye referencias circulares).
- Teclado como en Excel / Google Sheets:
  - Flechas, Inicio, Fin, RePág y AvPág mueven la selección; Ctrl/⌘ + flecha salta al borde de los datos.
  - Enter baja y Mayús+Enter sube; Tab y Mayús+Tab van a los lados (después, Enter vuelve a la columna inicial).
  - Escribir reemplaza el contenido y las flechas confirman y mueven; F2 o doble clic editan el contenido.
  - Al escribir una fórmula, las flechas eligen la celda y Mayús + flechas el rango; también con clic, arrastre
    y Mayús + clic. Con F2 las flechas vuelven a mover el cursor dentro del texto.
  - F4 (en portátiles puede ser Fn+F4) fija la referencia donde está el cursor: `A1` → `$A$1` → `A$1` → `$A1`.
  - Arrastre, Mayús + clic o Mayús + flechas seleccionan un rango.
  - Ctrl/⌘+C y Ctrl/⌘+V copian y pegan celdas o rangos; las fórmulas se ajustan igual que al arrastrar. Hacia
    otras aplicaciones se copian los valores.
  - Ctrl/⌘+X corta: al pegar, las celdas se mueven sin ajustar sus referencias y las fórmulas que las usaban las
    siguen. Esc (o cambiar la planilla) cancela el corte.
  - Al editar una fórmula (F2, doble clic o la barra), cada celda o rango que menciona se marca con un color.
  - Ctrl/⌘+D repite hacia abajo la primera fila de la selección y Ctrl/⌘+R hacia la derecha la primera columna; con
    una sola celda o fila, copia la de arriba (o la de la izquierda).
  - Esc cancela, Supr borra y Ctrl/⌘+B pone o quita la negrita (también con el botón **N**).
- Copiar arrastrando: el cuadro de la esquina de la selección copia a filas o columnas contiguas. Las referencias
  sin `$` se desplazan (una que quede fuera de la hoja da `#REF!`), dos o más números en progresión continúan
  la serie (`1, 2` → `3, 4`) y lo demás se repite.
- Ayuda al escribir una fórmula: al escribir `=SU` aparecen las funciones que empiezan igual (↑/↓ eligen, Tab o
  Enter las escriben). Dentro de los paréntesis se ve la firma con el argumento actual resaltado, un ejemplo con su
  resultado, y el resultado de la fórmula mientras se escribe. Todas las funciones de formulajs tienen ayuda; las
  financieras (`PAGO`, `VA`, `VF`, `TASA`, `PAGOINT`, `PAGOPRIN`, `VNA`, `TIR`, `TIRM`, `TIR.NO.PER`…) tienen nombre
  y ayuda en español, y las demás muestran la descripción en inglés de formulajs, su categoría y un enlace a su
  documentación. Cada función tiene su código real de formulajs, que se carga al abrirlo; las de la versión
  didáctica también tienen una explicación simple. Esc cierra la ayuda; los paréntesis que faltan se cierran al
  confirmar.
- Decimales: los cálculos (fórmulas) muestran 2 decimales. Los botones **+.0** y **−.0** aumentan o disminuyen los
  de las celdas seleccionadas, a partir de lo que muestran; los números escritos se muestran como se escribieron.
  Los decimales son de la sesión: como la negrita del formato, no se guardan en el CSV.
- Miles: la celda separa los miles con un espacio (`1 050.00`); el punto sigue siendo el decimal. El separador solo
  se ve en la celda: la barra de fórmulas, el CSV y el portapapeles llevan el número sin espacios (`1050.00`).
- Fechas: al escribir una fecha en una celda (`15/03/2026`, `15-03-2026` o `2026-03-15`) se abre un calendario junto
  a ella, en el mes de esa fecha; elegir un día confirma la celda. El botón **Fecha** de la barra abre el calendario
  también en celdas vacías o con texto, y cambia la fecha de la celda seleccionada. Las semanas empiezan en lunes.
  Las fechas se muestran como `dd-mm-aaaa`, y las que se eligen con el calendario se guardan como `2026-03-15` (formato
  que entiende cualquier hoja de cálculo). Las fechas que no existen (`31/02/2026`) quedan como texto.
- Tablas de datos (análisis de hipótesis): el botón **Tabla** calcula cómo cambia una fórmula al cambiar uno o dos
  valores de entrada. Se selecciona el rango (o se escribe, p. ej. `D5:F8`), se indican las celdas de entrada y se pulsa
  **Calcular**. Para una variable, los valores de prueba van en la columna de la izquierda (con la fórmula de salida
  arriba) o en la fila de arriba (con la fórmula a la izquierda). Para dos variables, la fórmula va en la esquina superior
  izquierda, con los valores de la fila y de la columna. **Calcular** escribe en cada resultado una fórmula
  `=TABLA(salida; entrada; valor)`: se recalcula sola al cambiar cualquier valor, y las celdas de entrada no cambian.
  Al calcular, las fórmulas reemplazan lo que había en la tabla, y no hay deshacer.
  En el archivo que se descarga desde el sitio publicado, las celdas `TABLA` salen con su valor: el estudiante recibe
  el resultado, no la tabla, y puede rehacer el análisis en su hoja de cálculo (en Excel: Datos → Análisis de hipótesis →
  Tabla de datos, con la misma disposición). En desarrollo (`jekyll serve`), la descarga conserva las fórmulas `TABLA`,
  para que el creador del material pueda guardar ejemplos con el análisis.
- Negrita desde el archivo: `**Total**` o `**=SUMA(B2:B5)**`. Es el único formato.
- "Descargar CSV" guarda la planilla con sus fórmulas (se puede abrir en Sheets o Excel); el CSV no lleva formato,
  así que la negrita no se descarga.
  En desarrollo (`jekyll serve`), la descarga conserva las líneas `# title: …` del inicio del archivo, para sobreescribirlo
  y recargar el navegador. En producción no se incluyen.

### Cuestionarios

Cada `.yml` de `_quizzes/` genera una página `/quizzes/<ruta>.html`:

```yaml
- ae: 1                                    # opcional: aprendizaje esperado
  pregunta: ¿Qué cláusula filtra filas?
  opciones:                                # dos o más; exactamente una correcta
    - texto: WHERE
      feedback: Correcto.                  # opcional
      correcta: true
    - texto: ORDER BY
      feedback: Ordena, no filtra.
```

Para definir título, umbral o mensajes en un archivo, usa un mapa con las preguntas en `preguntas:`:

```yaml
title: Control de lectura
min_logro: 0.8                             # proporción mínima de respuestas correctas
mensaje_aprobado: ¡Bien hecho!
mensaje_repaso: Repasa la unidad y vuelve a intentarlo.
preguntas:
  - pregunta: ...
```

Los valores por defecto de `min_logro` y los mensajes se cambian en `_config.yml` con `lms_kit.quiz`.

### Autoevaluación

Con `modo: autoevaluacion` las alternativas son niveles de desempeño (p. ej. *Logrado*, *Medianamente logrado*,
*No logrado*): ninguna lleva `correcta` (si alguna la lleva, el archivo se rechaza), el botón dice **Ver resumen**
y el resultado cuenta cuántas preguntas quedaron en cada nivel, en el orden de las alternativas de la primera
pregunta. Si falta responder alguna, lo indica. `feedback` se muestra al elegir ese nivel.

```yaml
title: Autoevaluación
modo: autoevaluacion
mensaje_resumen: Repasa los indicadores que aún no están logrados.   # opcional
preguntas:
  - pregunta: 'Evalúa tu desempeño en el siguiente indicador: "..."'
    opciones: &niveles
      - texto: Logrado
        feedback: Reúne una evidencia concreta de tu trabajo.
      - texto: Medianamente logrado
      - texto: No logrado
  - pregunta: ...
    opciones: *niveles
```

El mensaje `quiz-result` que recibe la página contenedora trae `modo`, `counts` (por nivel), `pending`,
`total` y `complete` en lugar de `correct`, `score` y `passed`.

```liquid
{% quiz sql/control.yml %}
{% quiz sql/control.yml ae=2 %}            <!-- solo las preguntas de ese aprendizaje -->
{% quiz sql/control.yml height=700 %}      <!-- altura fija; sin height se ajusta al contenido -->
```

Un archivo inválido se informa en la salida de Jekyll y no genera página; la compilación continúa.
Las respuestas correctas están en el HTML: sirve para autoevaluación, no para calificar.

Al revisar las respuestas, el cuestionario envía el resultado a la página que lo contiene:

```js
window.addEventListener("message", (event) => {
  if (event.origin !== location.origin || event.data?.type !== "lms-kit:quiz-result") return
  const { quiz, ae, correct, total, score, passed } = event.data
})
```

El ajuste de altura lo hace `_includes/lms-kit/iframe.html`. Si tu sitio sobrescribe ese include,
actualízalo para conservarlo.

## Laboratorios

Tarjeta que enlaza el repositorio de partida de un laboratorio. A diferencia de las demás etiquetas, no
genera una página ni usa un iframe.

```liquid
{% lab nombre-del-repositorio %}
{% lab nombre-del-repositorio org=otra-organizacion host=gitlab.com %}
```

`org` y `host` por defecto son `booleancl` y `github.com`; se cambian en `_config.yml`:

```yaml
lms_kit:
  lab:
    org: mi-organizacion
```

El HTML y los estilos están en `_includes/lms-kit/lab.html`, que un sitio puede sobrescribir.

## Paginación

Enlaces **anterior / siguiente** que recorren las páginas en el orden del menú lateral de just-the-docs:
la portada y las páginas bajo `/docs/` que tienen `title` y no tienen `nav_exclude`.

just-the-docs define su propio `footer_custom.html`, que tiene prioridad sobre los includes de la gema, así
que el sitio debe incluirlos en su `_includes/footer_custom.html`:

```liquid
{% include lms-kit/page-nav.html %}
```

```yaml
lms_kit:
  pagination:
    root: /docs/
    prev_label: Atrás                  # opcional
    next_label: Siguiente              # opcional
    aria_label: Paginación del curso   # opcional
```

- La jerarquía se arma con `parent`, `grand_parent` y `ancestor`. Una página cuyo padre no existe queda fuera.
- El orden es `nav_order` (primero números, luego texto) y después el título. No se consideran
  `child_nav_order` ni otras opciones de orden de just-the-docs.
- No incluye colecciones.
- El color de los bordes se cambia con la variable CSS `--lms-nav-border`.
- `pagination: false` la desactiva.

La referencia de includes, layouts y tags (parámetros, valores por defecto y opciones de los mapas mentales) está en [API.md](API.md).

## Paquetes

| Carpeta | Paquete | Contenido |
| --- | --- | --- |
| `packages/jekyll-boolean-lms-kit` | gem `jekyll-boolean-lms-kit` | generator, Liquid tags, paginación, tarjeta de laboratorio, layouts `lms-editor` / `lms-sheet` / `lms-mindmap` / `lms-reveal` / `lms-quiz` / `lms-katex`, includes |
| `packages/lms-kit` | npm `@booleancl/lms-kit` | editor CodeMirror 6, runners (Pyodide, JS, SQLite), planilla con motor de fórmulas, mapas mentales (markmap), cuestionarios, reveal.js, plugin de Vite |
| `demo/` | — | sitio de ejemplo y documentación |

## Uso en un sitio Jekyll

1. `Gemfile` (la gema se instala desde GitHub; `glob` le indica a Bundler dónde está el `.gemspec`):
   ```ruby
   group :jekyll_plugins do
     gem "jekyll-vite", "~> 3.0"
     gem "jekyll-boolean-lms-kit",
         git: "https://github.com/booleancl/boolean-lms-kit",
         glob: "packages/jekyll-boolean-lms-kit/*.gemspec",
         tag: "v0.1.11"
   end
   ```
   y en `_config.yml`:
   ```yaml
   plugins: [jekyll/vite, jekyll-boolean-lms-kit]
   lms_kit:                     # todo opcional; estos son los valores por defecto
     source: _examples
     url_prefix: /interactive
     slides_source: _slides
     slides_prefix: /slides
     quiz_source: _quizzes
     quiz_prefix: /quizzes
     quiz: { min_logro: 0.6 }   # además: mensaje_aprobado, mensaje_repaso
     pagination: { root: /docs/ }   # false la desactiva
     lab: { org: booleancl, host: github.com }
     pyodide_version: "0.26.4"
     entrypoints: { python: lms-python, javascript: lms-javascript, sql: lms-sql, sheet: lms-sheet, reveal: lms-reveal, mindmap: lms-mindmap, quiz: lms-quiz }
   ```
2. Instala el paquete npm desde [npm](https://www.npmjs.com/package/@booleancl/lms-kit)
   (usa la misma versión que el `tag` de la gema):
   ```sh
   npm install @booleancl/lms-kit@0.1.11
   ```
   y agrega el plugin en `vite.config.ts` (es el único archivo de Vite que se toca):
   ```ts
   import { defineConfig } from 'vite'
   import RubyPlugin from 'vite-plugin-ruby'
   import lmsKit from '@booleancl/lms-kit/vite'

   export default defineConfig({ plugins: [RubyPlugin(), lmsKit()] })
   ```
   El plugin crea los entrypoints `lms-python`, `lms-javascript`, `lms-sql`, `lms-sheet`, `lms-reveal`, `lms-mindmap` y `lms-quiz` como módulos virtuales:
   no hace falta crear archivos en `_frontend/entrypoints/`. Si quieres personalizar uno, crea el archivo real
   con ese nombre (p. ej. `_frontend/entrypoints/lms-python.js` con `import "@booleancl/lms-kit/python"` y lo tuyo)
   y se usa ese. Si cambias los nombres en `lms_kit.entrypoints`, pásalos también al plugin:
   `lmsKit({ entrypoints: { python: "mi-python" } })`.
3. En cualquier página:
   ```liquid
   {% python_example python/hola.py %}
   {% js_example js/hola.js height=400 %}
   {% sql_example sql/tienda.sql height=500 %}
   {% sheet_example planillas/notas.csv %}
   {% slides intro.md %}
   {% quiz lenguajes.yml %}      # un .yml en lms_kit.quiz_source

   # Mapas mentales: un .md en lms_kit.source (solo visualización)
   {% mindmap mapas/lenguajes.md height=500 %}
   ```
   Todos respetan `site.baseurl`. Para fórmulas, usa `layout: lms-katex`.

Puedes sobrescribir cualquier layout o include del kit creando un archivo con el mismo nombre en el sitio
(p. ej. `_includes/lms-kit/iframe.html`).

## Desarrollo

```sh
npm install                       # raíz: workspaces (packages/lms-kit + demo)
cd packages/jekyll-boolean-lms-kit && bundle install && bundle exec rake test
npm test -w @booleancl/lms-kit      # planilla y cuestionarios
cd demo && bundle install
bin/dev                           # Vite + Jekyll con overmind (requiere tmux) → http://localhost:4000
```

`bin/dev` usa `demo/Procfile.dev`. Con overmind: `bundle exec overmind connect jekyll` para ver un proceso,
`bundle exec overmind restart vite` para reiniciarlo, `bin/dev -D` para dejarlo en segundo plano y `bundle exec overmind quit` para detenerlo.

## Publicar una versión

1. Sube la versión en `packages/jekyll-boolean-lms-kit/lib/jekyll/boolean_lms_kit/version.rb` y en
   `packages/lms-kit/package.json` (deben coincidir).
2. Commit, `git tag -a vX.Y.Z -m vX.Y.Z` y `git push --follow-tags` (solo sube etiquetas anotadas).
3. El workflow `.github/workflows/release.yml` verifica las versiones, corre los tests y crea la GitHub Release
   con `booleancl-lms-kit-X.Y.Z.tgz` adjunto.
4. Publica el paquete npm: `cd packages/lms-kit && npm publish --access public` (requiere sesión o token con permiso
   sobre el scope `@booleancl`; con 2FA, usa `--otp=<código>` o un token granular con bypass 2FA).
5. Los sitios actualizan el `tag:` del `Gemfile` y la versión de `@booleancl/lms-kit` en `package.json`.
