import type { Rect, Tamano, Transformacion } from "./recorte";
import { tamanoOrientado } from "./recorte";
import { ACCEPTED_IMAGE_TYPES, isAcceptedImageType } from "./archivos";

/** Operaciones puras sobre SVG (sin DOM), para recortarlo sin perder el vector. */

export const TIPO_SVG = "image/svg+xml" as const;

/** Tamaño que usan los navegadores cuando un SVG no declara ninguno. */
export const TAMANO_SVG_POR_DEFECTO: Tamano = { ancho: 300, alto: 150 };

/**
 * Límites del lado mayor con el que se trabaja un SVG: los iconos pequeños se
 * amplían para poder recortarlos con precisión y los enormes se reducen para
 * que el lienzo de la vista previa no falle.
 */
export const LADO_TRABAJO_MINIMO: number = 1024;
export const LADO_TRABAJO_MAXIMO: number = 4096;

/** Píxeles CSS por unidad absoluta. */
const PIXELES_POR_UNIDAD: Readonly<Record<string, number>> = {
  "": 1,
  px: 1,
  pt: 96 / 72,
  pc: 16,
  in: 96,
  cm: 96 / 2.54,
  mm: 96 / 25.4,
  q: 96 / 101.6,
};

export interface AtributosSvg {
  width: string | null;
  height: string | null;
  viewBox: string | null;
}

export function esSvg(archivo: File): boolean {
  return archivo.type === TIPO_SVG || archivo.name.toLowerCase().endsWith(".svg");
}

/** Entrada de las herramientas que admiten JPG, PNG, WEBP y además SVG. */
export const ACCEPT_CON_SVG: string = [...ACCEPTED_IMAGE_TYPES, TIPO_SVG, ".svg"].join(",");
export const DESCRIPCION_CON_SVG: string = "JPG, PNG, WEBP o SVG";

export function esImagenOSvg(archivo: File): boolean {
  return isAcceptedImageType(archivo) || esSvg(archivo);
}

/** Margen relativo por debajo del cual el redondeo no cuenta como deformar. */
const TOLERANCIA_PROPORCION: number = 0.01;

/** `true` si pasar de `original` a `destino` estira el dibujo en un eje. */
export function seDeforma(original: Tamano, destino: Tamano): boolean {
  const escalaX: number = destino.ancho / original.ancho;
  const escalaY: number = destino.alto / original.alto;
  return Math.abs(escalaX - escalaY) / Math.max(escalaX, escalaY) > TOLERANCIA_PROPORCION;
}

/** Convierte "12mm", "40", "1.5in" a píxeles; `null` si es relativo (%, em) o inválido. */
export function longitudEnPixeles(valor: string | null): number | null {
  if (valor === null) {
    return null;
  }
  const coincidencia: RegExpMatchArray | null = valor.trim().toLowerCase().match(/^([+]?\d*\.?\d+(?:e[+-]?\d+)?)\s*([a-z]*)$/);
  if (!coincidencia) {
    return null;
  }
  const factor: number | undefined = PIXELES_POR_UNIDAD[coincidencia[2]];
  const numero: number = Number(coincidencia[1]) * (factor ?? Number.NaN);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

/** Lee "minX minY ancho alto"; `null` si no es válido. */
export function leerViewBox(valor: string | null): Rect | null {
  if (valor === null) {
    return null;
  }
  const numeros: number[] = valor.trim().split(/[\s,]+/).map(Number);
  if (numeros.length !== 4 || numeros.some((numero: number) => !Number.isFinite(numero))) {
    return null;
  }
  const [x, y, ancho, alto] = numeros;
  return ancho > 0 && alto > 0 ? { x, y, ancho, alto } : null;
}

/**
 * Tamaño en píxeles con el que se pinta el SVG: el de width/height y, si falta
 * alguno, el que se deduce de la proporción del viewBox.
 */
export function tamanoIntrinseco(atributos: AtributosSvg): Tamano {
  const ancho: number | null = longitudEnPixeles(atributos.width);
  const alto: number | null = longitudEnPixeles(atributos.height);
  const caja: Rect | null = leerViewBox(atributos.viewBox);
  let resultado: Tamano;
  if (ancho !== null && alto !== null) {
    resultado = { ancho, alto };
  } else if (caja !== null) {
    if (ancho !== null) {
      resultado = { ancho, alto: (ancho * caja.alto) / caja.ancho };
    } else if (alto !== null) {
      resultado = { ancho: (alto * caja.ancho) / caja.alto, alto };
    } else {
      resultado = { ancho: caja.ancho, alto: caja.alto };
    }
  } else {
    resultado = {
      ancho: ancho ?? TAMANO_SVG_POR_DEFECTO.ancho,
      alto: alto ?? TAMANO_SVG_POR_DEFECTO.alto,
    };
  }
  return { ancho: Math.max(1, Math.round(resultado.ancho)), alto: Math.max(1, Math.round(resultado.alto)) };
}

/** Factor por el que se multiplica el tamaño intrínseco para trabajar el SVG. */
export function factorTrabajo(intrinseco: Tamano): number {
  const ladoMayor: number = Math.max(intrinseco.ancho, intrinseco.alto);
  if (ladoMayor < LADO_TRABAJO_MINIMO) {
    return LADO_TRABAJO_MINIMO / ladoMayor;
  }
  return ladoMayor > LADO_TRABAJO_MAXIMO ? LADO_TRABAJO_MAXIMO / ladoMayor : 1;
}

export function escalarTamano(tamano: Tamano, factor: number): Tamano {
  return {
    ancho: Math.max(1, Math.round(tamano.ancho * factor)),
    alto: Math.max(1, Math.round(tamano.alto * factor)),
  };
}

function redondearMedida(valor: number): number {
  return Math.round(valor * 1000) / 1000;
}

/**
 * Atributo `transform` equivalente a `pintarOrientado` con escala 1: lleva el
 * SVG de tamaño `original` a coordenadas de la imagen ya orientada.
 */
export function transformacionSvg(original: Tamano, transformacion: Transformacion): string {
  const orientado: Tamano = tamanoOrientado(original, transformacion.rotacion);
  const escalaX: number = transformacion.voltearH ? -1 : 1;
  const escalaY: number = transformacion.voltearV ? -1 : 1;
  return [
    `translate(${orientado.ancho / 2} ${orientado.alto / 2})`,
    `scale(${escalaX} ${escalaY})`,
    `rotate(${transformacion.rotacion})`,
    `translate(${-original.ancho / 2} ${-original.alto / 2})`,
  ].join(" ");
}

/**
 * Envuelve el SVG `interior` (con width/height ya fijados a `original`, el tamaño
 * de trabajo) en un SVG cuyo viewBox es el recorte, aplicando antes el giro y el
 * volteo. El tamaño de salida se divide por `factor` para volver a la escala del
 * archivo original.
 */
export function componerRecorteSvg(
  interior: string,
  original: Tamano,
  transformacion: Transformacion,
  recorte: Rect,
  factor: number,
): string {
  const ancho: number = redondearMedida(recorte.ancho / factor);
  const alto: number = redondearMedida(recorte.alto / factor);
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"`,
    ` width="${ancho}" height="${alto}"`,
    ` viewBox="${recorte.x} ${recorte.y} ${recorte.ancho} ${recorte.alto}">`,
    `<g transform="${transformacionSvg(original, transformacion)}">`,
    interior,
    `</g></svg>`,
  ].join("");
}

/** Lado mayor máximo al exportar a PNG/WEBP/JPG, para no superar el límite del canvas. */
export const LADO_EXPORTACION_MAXIMO: number = 8192;

/** Tamaño en píxeles al exportar a `escala`, limitado a `LADO_EXPORTACION_MAXIMO`. */
export function tamanoExportacion(original: Tamano, escala: number): Tamano {
  const ladoMayor: number = Math.max(original.ancho, original.alto) * escala;
  const factor: number = Math.min(escala, (escala * LADO_EXPORTACION_MAXIMO) / ladoMayor);
  return escalarTamano(original, factor);
}
