import { leerViewBox } from "./svg";
import { PROPIEDADES_TEXTO } from "./svgCuentagotas";
import { idDeReferencia, leerPropiedad, quitarSiHuerfano } from "./svgDefiniciones";
import { crearDegradado, escribirDegradado, paradasIniciales } from "./svgDegradados";
import type { Degradado, ParadaDegradado, TipoDegradado } from "./svgDegradados";
import { crearElemento, fijarEstilo } from "./svgEdicion";
import type { Rect, Tamano } from "./recorte";
import { atributosDeImagen, colocarImagen } from "./svgImagen";
import { fijarLineas, incrustarFuente, valorFamilia } from "./svgTexto";
import type { FuenteDisponible } from "./svgTexto";
import { ADMITEN_FLECHAS, fijarFlechas, recolorearFlechas } from "./svgTrazoAvanzado";

/**
 * Cambios de apariencia sobre el documento (el de DOMParser, no el del lienzo):
 * pintura, degradados, flechas, fuentes, estilo copiado e imágenes.
 */

export type PropiedadPintura = "fill" | "stroke";
export type TipoPintura = "sin" | "plano" | TipoDegradado;

/** Lo que se sabe de la pintura actual para elegir colores al cambiar de tipo. */
export interface PinturaActual {
  color: string | null;
  degradado: Degradado | null;
}

const COLOR_POR_DEFECTO: string = "#000000";

function colorDePintura(actual: PinturaActual): string {
  const primera: ParadaDegradado | undefined = actual.degradado?.paradas[0];
  return actual.color ?? primera?.color ?? COLOR_POR_DEFECTO;
}

/**
 * Pone `propiedad` de los elementos en «sin», color plano o degradado. Los
 * degradados se crean uno para toda la selección; si ya había uno, cambia de tipo.
 * Las definiciones que dejan de usarse se borran.
 */
export function aplicarPintura(
  raiz: Element,
  elementos: readonly Element[],
  propiedad: PropiedadPintura,
  tipo: TipoPintura,
  actual: PinturaActual,
): void {
  const anteriores: (string | null)[] = elementos.map((elemento: Element) => idDeReferencia(leerPropiedad(elemento, propiedad)));
  let valor: string;
  if (tipo === "sin") {
    valor = "none";
  } else if (tipo === "plano") {
    valor = colorDePintura(actual);
  } else if (actual.degradado) {
    escribirDegradado(raiz, { ...actual.degradado, tipo }, false);
    valor = `url(#${actual.degradado.id})`;
  } else {
    valor = `url(#${crearDegradado(raiz, tipo, paradasIniciales(colorDePintura(actual)), 0)})`;
  }
  elementos.forEach((elemento: Element) => fijarEstilo(raiz, elemento, propiedad, valor));
  new Set<string | null>(anteriores).forEach((id: string | null) => quitarSiHuerfano(raiz, id));
}

/** Cambia una propiedad; si es el color del trazo, las flechas del editor lo siguen. */
export function aplicarEstilo(raiz: Element, elemento: Element, propiedad: string, valor: string | null): void {
  fijarEstilo(raiz, elemento, propiedad, valor);
  if (propiedad === "stroke" && valor !== null && valor.startsWith("#")) {
    recolorearFlechas(raiz, elemento, valor);
  }
}

export function aplicarFlechas(raiz: Element, elemento: Element, inicio: boolean, fin: boolean, color: string | null): void {
  if (ADMITEN_FLECHAS.has(elemento.localName)) {
    fijarFlechas(raiz, elemento, inicio, fin, color ?? COLOR_POR_DEFECTO);
  }
}

/** Familia en los textos y, si es de Google, sus `@font-face` dentro del SVG. */
export function aplicarFuente(raiz: Element, elementos: readonly Element[], fuente: FuenteDisponible, css: string | null): void {
  elementos
    .filter((elemento: Element) => elemento.localName === "text")
    .forEach((elemento: Element) => fijarEstilo(raiz, elemento, "font-family", valorFamilia(fuente)));
  if (css) {
    incrustarFuente(raiz, fuente.familia, css);
  }
}

export function aplicarTexto(elemento: Element, contenido: string): void {
  if (elemento.localName === "text") {
    fijarLineas(elemento, contenido);
  }
}

/** Estilo del cuentagotas; las propiedades de letra solo van a los textos. */
export function aplicarEstiloCopiado(raiz: Element, elemento: Element, estilo: Readonly<Record<string, string | null>>): void {
  const esTexto: boolean = elemento.localName === "text";
  for (const [propiedad, valor] of Object.entries(estilo)) {
    if (esTexto || !PROPIEDADES_TEXTO.includes(propiedad)) {
      aplicarEstilo(raiz, elemento, propiedad, valor);
    }
  }
}

/** Rectángulo visible del dibujo (viewBox, o el tamaño si no tiene). */
export function rectDelDibujo(raiz: Element, tamano: Tamano): Rect {
  return leerViewBox(raiz.getAttribute("viewBox")) ?? { x: 0, y: 0, ancho: tamano.ancho, alto: tamano.alto };
}

/** Añade la imagen centrada en el dibujo y devuelve su ruta. */
export function insertarImagen(raiz: Element, url: string, imagen: Tamano, tamano: Tamano): string {
  return crearElemento(raiz, "image", {
    ...atributosDeImagen(url, colocarImagen(imagen, rectDelDibujo(raiz, tamano))),
    preserveAspectRatio: "none",
  });
}
