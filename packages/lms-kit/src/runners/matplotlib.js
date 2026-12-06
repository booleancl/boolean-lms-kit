/**
 * Backend de matplotlib para Pyodide: dibuja cada figura como PNG y la entrega a la consola del editor.
 * El backend por defecto de Pyodide inserta las figuras al final del `body`.
 */
export const BACKEND_NAME = "lms_mpl_backend"

// Módulo JS que el backend importa desde Python (pyodide.registerJsModule).
export const OUTPUT_MODULE = "lms_kit_output"

export const BACKEND_SOURCE = `
import base64, io
from matplotlib._pylab_helpers import Gcf
from matplotlib.backends.backend_agg import FigureCanvasAgg as FigureCanvas
from matplotlib.backend_bases import FigureManagerBase as FigureManager
import ${OUTPUT_MODULE}

def show(*args, **kwargs):
    try:
        for manager in Gcf.get_all_fig_managers():
            figure = manager.canvas.figure
            buffer = io.BytesIO()
            # Al doble de resolución para que se vea nítido en pantallas densas.
            figure.savefig(buffer, format="png", dpi=figure.dpi * 2, bbox_inches="tight")
            # Figure.get_suptitle() no existe en el matplotlib que trae Pyodide 0.26.
            suptitle = figure._suptitle.get_text() if figure._suptitle else ""
            title = suptitle or " ".join(a.get_title() for a in figure.axes).strip()
            data = base64.b64encode(buffer.getvalue()).decode("ascii")
            ${OUTPUT_MODULE}.image("data:image/png;base64," + data, title or "Gráfico")
    finally:
        Gcf.destroy_all()
`

// Muestra las figuras pendientes (como Jupyter, aunque falte plt.show()). No deja nombres en el espacio del alumno.
export const FLUSH_FIGURES = `"matplotlib.pyplot" in __import__("sys").modules and __import__("${BACKEND_NAME}").show()`

export function setupMatplotlib(pyodide, onImage) {
  pyodide.registerJsModule(OUTPUT_MODULE, { image: onImage })
  pyodide.FS.writeFile(`${BACKEND_NAME}.py`, BACKEND_SOURCE)
  pyodide.runPython(`__import__("os").environ["MPLBACKEND"] = "module://${BACKEND_NAME}"`)
}
