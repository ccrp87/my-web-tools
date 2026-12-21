import { cargarImagen, crearLienzo } from "./lienzo";
import type { Rect, Tamano } from "./recorte";
import { tamanoLimitado } from "./svgImagen";
import { ESPACIO_SVG, fijarTransform, leerTransform, rutaDe } from "./svgEdicion";
import { escala, multiplicar, traslacion } from "./svgMatriz";
import type { Matriz } from "./svgMatriz";

/**
 * Vectorizar imagen (calco): convierte un `<image>` de mapa de bits en un
 * grupo de trazados, uno por color. El cálculo lo hace imagetracerjs, que se
 * carga al usarlo.
 */

/** Cuántos colores puede tener el resultado. */
export const COLORES_VECTORIZADO: readonly number[] = [2, 4, 8, 16, 32];
export const COLORES_VECTORIZADO_INICIAL: number = 8;

/** La imagen se reduce antes de calcar: más píxeles tardan mucho y dan trazados enormes. */
export const LADO_MAXIMO_CALCO: number = 800;
/** Opacidad por debajo de la cual un color se toma por transparente y se descarta. */
const OPACIDAD_MINIMA: number = 0.02;
const ESPACIO_XLINK: string = "http://www.w3.org/1999/xlink";

/** Un color del resultado con todas sus manchas juntas en un trazado. */
export interface CapaVectorizada {
  relleno: string;
  opacidad: number;
  d: string;
}

export interface ImagenCalcada {
  capas: CapaVectorizada[];
  /** Píxeles con los que se calcó (el sistema de coordenadas de `capas`). */
  tamano: Tamano;
  /** Tamaño original de la imagen, para encajarla como la pinta `preserveAspectRatio`. */
  natural: Tamano;
}

/** Opciones de imagetracerjs para `colores` colores (muestreo determinista, sin desenfoque). */
export function opcionesVectorizado(colores: number): Readonly<Record<string, number | boolean>> {
  return {
    numberofcolors: colores,
    colorsampling: 2,
    colorquantcycles: 3,
    pathomit: 8,
    ltres: 1,
    qtres: 1,
    roundcoords: 1,
    // Un trazo fino del mismo color tapa las rendijas entre manchas vecinas.
    strokewidth: 1,
    blurradius: 0,
    viewbox: false,
    desc: false,
  };
}

function hex2(valor: number): string {
  return Math.max(0, Math.min(255, Math.round(valor))).toString(16).padStart(2, "0");
}

/** `rgb(r,g,b)` a `#rrggbb` (lo demás se deja igual). */
export function rgbAHex(color: string): string {
  const partes: RegExpMatchArray | null = color.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
  return partes ? `#${hex2(Number(partes[1]))}${hex2(Number(partes[2]))}${hex2(Number(partes[3]))}` : color;
}

function atributos(etiqueta: string): Map<string, string> {
  const mapa: Map<string, string> = new Map<string, string>();
  for (const [, nombre, valor] of etiqueta.matchAll(/([\w:-]+)="([^"]*)"/g)) {
    mapa.set(nombre, valor);
  }
  return mapa;
}

/**
 * Lee los `<path>` del SVG de imagetracerjs y junta en un trazado los del mismo
 * color (los huecos van en sentido contrario, así que se respetan). Descarta lo
 * transparente.
 */
export function capasDeTrazado(svg: string): CapaVectorizada[] {
  const porColor: Map<string, CapaVectorizada> = new Map<string, CapaVectorizada>();
  for (const [etiqueta] of svg.matchAll(/<path\b[^>]*>/g)) {
    const attrs: Map<string, string> = atributos(etiqueta);
    const d: string = (attrs.get("d") ?? "").trim();
    const opacidad: number = Number(attrs.get("opacity") ?? "1");
    if (d === "" || !(opacidad >= OPACIDAD_MINIMA)) {
      continue;
    }
    const relleno: string = rgbAHex(attrs.get("fill") ?? "#000000");
    const clave: string = `${relleno}|${opacidad}`;
    const capa: CapaVectorizada | undefined = porColor.get(clave);
    if (capa) {
      capa.d = `${capa.d} ${d}`;
    } else {
      porColor.set(clave, { relleno, opacidad: Math.min(1, opacidad), d });
    }
  }
  return [...porColor.values()];
}

/** Dónde se pinta de verdad la imagen dentro de su caja, según `preserveAspectRatio`. */
export function cajaContenido(caja: Rect, natural: Tamano, preserveAspectRatio: string | null): Rect {
  const [alineacion = "xMidYMid", modo = "meet"] = (preserveAspectRatio ?? "").trim().split(/\s+/).filter(Boolean);
  if (alineacion === "none" || natural.ancho <= 0 || natural.alto <= 0) {
    return caja;
  }
  const relacionX: number = caja.ancho / natural.ancho;
  const relacionY: number = caja.alto / natural.alto;
  const factor: number = modo === "slice" ? Math.max(relacionX, relacionY) : Math.min(relacionX, relacionY);
  const ancho: number = natural.ancho * factor;
  const alto: number = natural.alto * factor;
  const posicion = (eje: "x" | "y", libre: number): number => {
    const clave: string = alineacion.slice(eje === "x" ? 1 : 5, eje === "x" ? 4 : 8);
    return clave === "Min" ? 0 : clave === "Max" ? libre : libre / 2;
  };
  return {
    x: caja.x + posicion("x", caja.ancho - ancho),
    y: caja.y + posicion("y", caja.alto - alto),
    ancho,
    alto,
  };
}

function numero(elemento: Element, atributo: string): number {
  const valor: number = parseFloat(elemento.getAttribute(atributo) ?? "");
  return Number.isFinite(valor) ? valor : 0;
}

export function enlaceDeImagen(imagen: Element): string | null {
  return imagen.getAttribute("href") ?? imagen.getAttributeNS(ESPACIO_XLINK, "href");
}

// ── En el navegador ──────────────────────────────────────────────

/** Calca el contenido de un `<image>`; falla si la imagen no se puede leer (p. ej. de otro sitio sin CORS). */
export async function calcarImagen(url: string, colores: number): Promise<ImagenCalcada> {
  let mapa: ImageBitmap;
  try {
    mapa = await cargarImagen(await (await fetch(url)).blob());
  } catch {
    throw new Error("No se pudo leer la imagen para vectorizarla (si está enlazada desde otro sitio, insértala como archivo).");
  }
  try {
    const natural: Tamano = { ancho: mapa.width, alto: mapa.height };
    const tamano: Tamano = tamanoLimitado(natural, LADO_MAXIMO_CALCO);
    const lienzo: HTMLCanvasElement = crearLienzo(tamano);
    const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d", { willReadFrequently: true });
    if (!contexto) {
      throw new Error("El navegador no permite dibujar en canvas 2D.");
    }
    contexto.drawImage(mapa, 0, 0, lienzo.width, lienzo.height);
    const pixeles: ImageData = contexto.getImageData(0, 0, lienzo.width, lienzo.height);
    const { default: imageTracer } = await import("imagetracerjs");
    const capas: CapaVectorizada[] = capasDeTrazado(imageTracer.imagedataToSVG(pixeles, opcionesVectorizado(colores)));
    if (capas.length === 0) {
      throw new Error("La imagen es transparente: no hay nada que vectorizar.");
    }
    return { capas, tamano: { ancho: lienzo.width, alto: lienzo.height }, natural };
  } finally {
    mapa.close();
  }
}

/** Sustituye el `<image>` por un grupo con los trazados calcados, en el mismo sitio; devuelve su ruta. */
export function aplicarVectorizado(raiz: Element, imagen: Element, calco: ImagenCalcada): string {
  if (imagen.localName !== "image") {
    throw new Error("Elige una imagen para vectorizarla.");
  }
  const caja: Rect = cajaContenido(
    { x: numero(imagen, "x"), y: numero(imagen, "y"), ancho: numero(imagen, "width"), alto: numero(imagen, "height") },
    calco.natural,
    imagen.getAttribute("preserveAspectRatio"),
  );
  const colocacion: Matriz = multiplicar(
    traslacion(caja.x, caja.y),
    escala(caja.ancho / calco.tamano.ancho, caja.alto / calco.tamano.alto),
  );
  const documento: Document = raiz.ownerDocument;
  const grupo: Element = documento.createElementNS(ESPACIO_SVG, "g");
  for (const atributo of ["id", "opacity", "style", "class"]) {
    const valor: string | null = imagen.getAttribute(atributo);
    if (valor !== null) {
      grupo.setAttribute(atributo, valor);
    }
  }
  fijarTransform(grupo, multiplicar(leerTransform(imagen), colocacion));
  for (const capa of calco.capas) {
    const trazado: Element = documento.createElementNS(ESPACIO_SVG, "path");
    trazado.setAttribute("fill", capa.relleno);
    trazado.setAttribute("stroke", capa.relleno);
    trazado.setAttribute("stroke-width", "1");
    if (capa.opacidad < 1) {
      trazado.setAttribute("fill-opacity", String(Number(capa.opacidad.toFixed(3))));
      trazado.setAttribute("stroke-opacity", String(Number(capa.opacidad.toFixed(3))));
    }
    trazado.setAttribute("d", capa.d);
    grupo.appendChild(trazado);
  }
  imagen.replaceWith(grupo);
  return rutaDe(raiz, grupo);
}
