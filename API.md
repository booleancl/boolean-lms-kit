# Referencia de includes, layouts y tags

API de las piezas que el gem `jekyll-boolean-lms-kit` agrega al sitio. Los includes están en
`packages/jekyll-boolean-lms-kit/_includes/lms-kit/`, los layouts en `_layouts/` y los tags en
`lib/jekyll/boolean_lms_kit/tags.rb`. La configuración (`lms_kit:` en `_config.yml`) y sus valores por defecto
están en `config.rb`.

## Includes

Se usan con `{% include lms-kit/<nombre>.html parametro=valor %}`. Los tags Liquid (más abajo) son la forma
habitual de invocar `iframe.html` y `lab.html`.

### `lms-kit/iframe.html`

Iframe con una página interactiva y el botón "Full Screen". Lo usan `python_example`, `js_example`, `sql_example`,
`sheet_example`, `mindmap`, `slides` y `quiz`.

| Parámetro    | Por defecto             | Descripción |
|--------------|-------------------------|-------------|
| `src`        | — (obligatorio)         | URL de la página; se pasa por `relative_url`, así que respeta `site.baseurl`. |
| `height`     | `450`                   | Alto del iframe en px. |
| `title`      | `Ejemplo interactivo`   | Título accesible del iframe. |
| `autoheight` | desactivado             | Si está presente, la página interna informa su alto con `postMessage` (`lms-kit:resize`) y el iframe se ajusta. Solo se aceptan mensajes del mismo origen. |

Los tags pasan los argumentos en la variable `lms_iframe` en vez de como parámetros del include.

### `lms-kit/lab.html`

Tarjeta de laboratorio que enlaza al repositorio de partida. No crea página ni iframe.

| Parámetro | Por defecto                          | Descripción |
|-----------|--------------------------------------|-------------|
| `repo`    | — (obligatorio)                      | Nombre del repositorio. Sin él se muestra un aviso de error. |
| `org`     | `lms_kit.lab.org` (`booleancl`)      | Organización o usuario. |
| `host`    | `lms_kit.lab.host` (`github.com`)    | Servidor; el texto del botón dice GitHub, GitLab o el host. |

Estilos: se sobrescriben con las clases `.lab-card*`.

### `lms-kit/page-nav.html`

Enlaces "anterior / siguiente". No recibe parámetros: lee `page.prev_page` y `page.next_page`, que calcula
`pagination.rb` a partir del orden del menú de just-the-docs. Se incluye desde `_includes/footer_custom.html`
del sitio. No muestra nada si la página no tiene vecinos.

Configuración en `lms_kit.pagination` (`false` la desactiva): `root` (por defecto `/docs/`), `prev_label`
(`Atrás`), `next_label` (`Siguiente`) y `aria_label`. Estilos: clase `.page-nav` o variable `--lms-nav-border`.

### `lms-kit/katex.html`

Carga KaTeX 0.16.3 desde jsDelivr (CSS, JS y auto-render) y renderiza `\( \)`, `\[ \]` y `$$ $$` en todo el
`body`. No recibe parámetros.

## Layouts

Los layouts `lms-editor`, `lms-sheet`, `lms-mindmap`, `lms-reveal` y `lms-quiz` son páginas completas
(`<!DOCTYPE html>`) pensadas para mostrarse dentro de un iframe. Cada uno carga su entrypoint de Vite con
`{% lms_entrypoint nombre %}`. Las páginas las crea el generator; los sitios no las escriben a mano.

| Layout        | Origen                                  | Datos de la página (`page.*`) |
|---------------|-----------------------------------------|-------------------------------|
| `lms-editor`  | `.py`, `.js`, `.sql` en `lms_kit.source` | `lang` (`python`, `javascript`, `sql`), `cells` (`[{title, code}]`), `setup_sql` y `db_url` (solo SQL), `lms_kit.pyodide_version` (solo Python). |
| `lms-sheet`   | `.csv` en `lms_kit.source`              | `csv` (contenido crudo, fórmulas con `=`), `delimiter` (metadato `# delimiter:`, por defecto `,`), `lms_source_path` (da el nombre del CSV descargado). |
| `lms-mindmap` | `.md` en `lms_kit.source`               | `md` (Markdown sin front matter) y `markmap` (opciones del bloque `markmap:`). |
| `lms-reveal`  | `.md` en `lms_kit.slides_source`        | `content` en Markdown. Separadores: `---` horizontal, `--` vertical, `Note:` notas. |
| `lms-quiz`    | `.yml` en `lms_kit.quiz_source`         | `questions` (ya validadas), `quiz` (`min_logro`, `modo`, mensajes) y `quiz_path`. |
| `lms-katex`   | —                                       | Layout de just-the-docs (`layout: default`) que incluye `katex.html`. Se usa con `layout: lms-katex` en el front matter. |

Todas las páginas generadas llevan `nav_exclude` y `search_exclude`, y su `permalink` se arma con el prefijo
de `lms_kit` (`url_prefix`, `slides_prefix`, `quiz_prefix`).

### Mapas mentales (`lms-mindmap`)

Solo visualización. El `.md` lleva front matter con `title:` y el bloque `markmap:`; el resto del archivo es
el árbol del mapa. El layout entrega las opciones como JSON en `data-options` y el botón **Ajustar** llama a
`map.fit()`.

```md
---
title: Lenguajes de programación
markmap:
  wrapWidth: 240
  theme: minimal
  colorFreezeLevel: 2
  initialExpandLevel: 0
---
# Lenguajes
## Python
```

Opciones de `markmap:` (las interpreta `resolveOptions` en `packages/lms-kit/src/mindmap/view.js`):

| Opción      | Por defecto | Descripción |
|-------------|-------------|-------------|
| `theme`     | `light`     | `light`, `dark` o `minimal` (ramas en gris). Otro valor avisa en consola y usa `light`. |
| `layout`    | `right`     | Solo se soporta `right`; otro valor avisa en consola. |
| `wrapWidth` | —           | Alias de `maxWidth` (ancho máximo del texto de cada nodo en px). Si están ambos, gana `maxWidth`. |
| otras       | —           | Opciones nativas de markmap (`colorFreezeLevel`, `initialExpandLevel`, `duration`, `color`, `maxWidth`, …). |

Funciones exportadas del módulo:

- `resolveOptions(raw = {})` → `{ theme, options }`. Normaliza las opciones del front matter: aplica el alias
  `wrapWidth`, valida `theme` y `layout`, y pasa el resto por `deriveOptions` de markmap. Con `minimal` y sin
  `color`, las ramas usan `#6e7781`.
- `createMindmap(root = #lms-mindmap)` → instancia de `Markmap` o `undefined` si no hay contenedor. Lee el
  Markdown de `.lms-mindmap-data` y las opciones de `data-options` (JSON inválido avisa y se ignora), fija
  `data-theme` en el contenedor y `data-lms-mindmap-theme` en `<html>`, carga los estilos y scripts que use el
  contenido (por ejemplo KaTeX) y conecta el botón **Ajustar**.

## Tags Liquid

Todos aceptan una variable en la ruta: `{% python_example {{ page.ejemplo }} %}`. Los argumentos tienen la forma
`clave=valor` y pasan a `iframe.html`. Todos respetan `site.baseurl`.

| Tag                         | Ruta relativa a              | Página que enlaza |
|-----------------------------|------------------------------|-------------------|
| `{% python_example ruta.py %}`, `js_example`, `sql_example`, `sheet_example`, `mindmap` | `lms_kit.source` (se cambia la extensión por `.html`) | `url_prefix` (`/interactive`) |
| `{% slides ruta.md %}`      | `lms_kit.slides_source`      | `slides_prefix` (`/slides`) |
| `{% quiz ruta.yml ae=2 %}`  | `lms_kit.quiz_source`        | `quiz_prefix` (`/quizzes`); `ae` filtra por aprendizaje esperado con `?ae=`. Sin `height`, usa `autoheight`. |
| `{% lab repo org=... host=... %}` | —                      | Renderiza `lab.html` directamente. |
| `{% lms_entrypoint nombre %}` | `lms_kit.entrypoints`      | Script de Vite del entrypoint. Es de uso interno de los layouts. |
| `{% web_example carpeta/ %}`  | —                          | Reservado para v0.2: avisa y no genera nada. |
