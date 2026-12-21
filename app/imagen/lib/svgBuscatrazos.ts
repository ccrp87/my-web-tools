import { idDeReferencia, leerPropiedad, quitarSiHuerfano } from "./svgDefiniciones";
import { ESPACIO_SVG, leerGeometria, leerTransform, rutaDe } from "./svgEdicion";
import { formatearTrazado, parsearTrazado } from "./svgTrazado";
import type { Comando } from "./svgTrazado";
import { IDENTIDAD, invertir, multiplicar } from "./svgMatriz";
import type { Matriz } from "./svgMatriz";

/**
 * Buscatrazos: combina varias formas en un solo `<path>` (unir, restar,
 * intersecar, excluir). El cálculo lo hace paper.js, que se carga al usarlo.
 */

export type OperacionTrazados = "unir" | "restar" | "intersecar" | "excluir";

/** Forma lista para combinar: su trazado y cómo se ve en el dibujo. */
export interface FormaCombinable {
  d: string;
  /** Del sistema del elemento al del dibujo (incluye su `transform` y los de sus grupos). */
  matriz: Matriz;
}

export interface Combinacion {
  formas: FormaCombinable[];
  /** Del dibujo al sistema donde se escribe el resultado. */
  destino: Matriz;
}

export const MINIMO_COMBINAR: number = 2;

const COMBINABLES: ReadonlySet<string> = new Set<string>(["path", "rect", "circle", "ellipse", "polygon", "polyline"]);

/** Atributos que describen la forma o su posición y no pasan al resultado. */
const ATRIBUTOS_DESCARTADOS: ReadonlySet<string> = new Set<string>([
  "d",
  "x",
  "y",
  "width",
  "height",
  "rx",
  "ry",
  "cx",
  "cy",
  "r",
  "points",
  "pathLength",
  "transform",
]);

/** Por su etiqueta (`path`, `rect`…), si una capa puede entrar en una combinación. */
export function etiquetaCombinable(etiqueta: string): boolean {
  return COMBINABLES.has(etiqueta);
}

export function esCombinable(elemento: Element): boolean {
  return etiquetaCombinable(elemento.localName);
}

/** Qué forma da el estilo: al restar, la de abajo; en lo demás, la de arriba. */
export function indiceDeEstilo(operacion: OperacionTrazados, cantidad: number): number {
  return operacion === "restar" ? 0 : cantidad - 1;
}

/** Transformación de un elemento hasta la raíz (su `transform` y los de sus antepasados). */
export function matrizAcumulada(raiz: Element, elemento: Element): Matriz {
  let matriz: Matriz = elemento === raiz ? IDENTIDAD : leerTransform(elemento);
  for (let padre: Element | null = elemento.parentElement; padre && padre !== raiz; padre = padre.parentElement) {
    matriz = multiplicar(leerTransform(padre), matriz);
  }
  return matriz;
}

/** En orden de dibujo (lo de abajo primero). */
function ordenDeDibujo(elementos: readonly Element[]): Element[] {
  return [...elementos].sort((a: Element, b: Element): number =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );
}

function validar(elementos: readonly Element[]): Element[] {
  if (elementos.length < MINIMO_COMBINAR) {
    throw new Error("Elige al menos dos formas para combinarlas.");
  }
  if (!elementos.every(esCombinable)) {
    throw new Error("Solo se pueden combinar trazados y formas (no textos, imágenes, líneas ni grupos).");
  }
  return ordenDeDibujo(elementos);
}

/** Lee las formas a combinar y dónde irá el resultado. */
export function prepararCombinacion(raiz: Element, elementos: readonly Element[], operacion: OperacionTrazados): Combinacion {
  const ordenados: Element[] = validar(elementos);
  const formas: FormaCombinable[] = ordenados.map((elemento: Element): FormaCombinable => {
    const comandos: Comando[] = leerGeometria(elemento) ?? [];
    return { d: formatearTrazado(comandos), matriz: matrizAcumulada(raiz, elemento) };
  });
  const fuente: Element = ordenados[indiceDeEstilo(operacion, ordenados.length)];
  const padre: Element = fuente.parentElement ?? raiz;
  return { formas, destino: invertir(matrizAcumulada(raiz, padre)) };
}

/** Calcula el trazado resultante (en el sistema de `destino`). */
export async function combinarTrazados(combinacion: Combinacion, operacion: OperacionTrazados): Promise<string> {
  const { default: paper } = await import("paper/dist/paper-core");
  paper.setup(new paper.Size(1, 1));
  const matrizPaper = (m: Matriz): paper.Matrix => new paper.Matrix(m.a, m.b, m.c, m.d, m.e, m.f);
  try {
    const caminos: paper.PathItem[] = combinacion.formas.map((forma: FormaCombinable): paper.PathItem => {
      const camino: paper.PathItem = paper.PathItem.create(forma.d);
      camino.transform(matrizPaper(forma.matriz));
      return camino;
    });
    const resultado: paper.PathItem = caminos.slice(1).reduce((acumulado: paper.PathItem, camino: paper.PathItem): paper.PathItem => {
      switch (operacion) {
        case "unir":
          return acumulado.unite(camino);
        case "restar":
          return acumulado.subtract(camino);
        case "intersecar":
          return acumulado.intersect(camino);
        case "excluir":
          return acumulado.exclude(camino);
      }
    }, caminos[0]);
    resultado.transform(matrizPaper(combinacion.destino));
    const d: string = formatearTrazado(parsearTrazado(resultado.pathData));
    if (d.trim() === "") {
      throw new Error("Las formas no se tocan: el resultado queda vacío.");
    }
    return d;
  } finally {
    paper.project.remove();
  }
}

/** Sustituye las formas por el `<path>` resultante con el estilo de la forma que manda; devuelve su ruta. */
export function aplicarCombinacion(raiz: Element, elementos: readonly Element[], operacion: OperacionTrazados, d: string): string {
  const ordenados: Element[] = validar(elementos);
  const fuente: Element = ordenados[indiceDeEstilo(operacion, ordenados.length)];
  const trazado: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, "path");
  for (const atributo of Array.from(fuente.attributes)) {
    if (!ATRIBUTOS_DESCARTADOS.has(atributo.name)) {
      trazado.setAttributeNS(atributo.namespaceURI, atributo.name, atributo.value);
    }
  }
  trazado.setAttribute("d", d);
  const referencias: (string | null)[] = ordenados.flatMap((elemento: Element) =>
    ["fill", "stroke"].map((propiedad: string) => idDeReferencia(leerPropiedad(elemento, propiedad))),
  );
  fuente.before(trazado);
  ordenados.forEach((elemento: Element) => elemento.remove());
  new Set<string | null>(referencias).forEach((id: string | null) => quitarSiHuerfano(raiz, id));
  return rutaDe(raiz, trazado);
}
