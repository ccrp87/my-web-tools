import type { Rect, Tamano, Transformacion } from "./recorte";
import { componerRecorteSvg, escalarTamano, factorTrabajo, TIPO_SVG, tamanoIntrinseco } from "./svg";

/** Lectura y escritura de SVG con DOMParser: solo funciona en el navegador. */

export interface SvgPreparado {
  /** Marcado del SVG con width/height fijados al tamaño de trabajo. */
  marcado: string;
  /** Tamaño de trabajo en píxeles (el que se recorta). */
  tamano: Tamano;
  /** Tamaño de trabajo dividido por el tamaño intrínseco del archivo. */
  factor: number;
}

/**
 * Valida el SVG y le fija width/height al tamaño de trabajo. Si no tiene viewBox
 * se le añade uno con su tamaño original para que el contenido escale con él.
 */
export function prepararSvg(texto: string): SvgPreparado {
  const documento: Document = new DOMParser().parseFromString(texto, TIPO_SVG);
  const raiz: Element = documento.documentElement;
  if (documento.getElementsByTagName("parsererror").length > 0 || raiz.localName !== "svg") {
    throw new Error("El archivo no es un SVG válido.");
  }
  const intrinseco: Tamano = tamanoIntrinseco({
    width: raiz.getAttribute("width"),
    height: raiz.getAttribute("height"),
    viewBox: raiz.getAttribute("viewBox"),
  });
  const factor: number = factorTrabajo(intrinseco);
  const tamano: Tamano = escalarTamano(intrinseco, factor);

  if (!raiz.hasAttribute("viewBox")) {
    raiz.setAttribute("viewBox", `0 0 ${intrinseco.ancho} ${intrinseco.alto}`);
  }
  raiz.setAttribute("width", String(tamano.ancho));
  raiz.setAttribute("height", String(tamano.alto));
  // En un SVG anidado x/y sí desplazan el contenido; en la raíz se ignoraban.
  raiz.removeAttribute("x");
  raiz.removeAttribute("y");

  return { marcado: new XMLSerializer().serializeToString(raiz), tamano, factor };
}

/** Genera el archivo SVG recortado, conservando el contenido vectorial. */
export function recortarSvg(svg: SvgPreparado, transformacion: Transformacion, recorte: Rect): Blob {
  const marcado: string = componerRecorteSvg(svg.marcado, svg.tamano, transformacion, recorte, svg.factor);
  return new Blob([marcado], { type: TIPO_SVG });
}
