import type { Rect, Tamano } from "./recorte";

/** Lógica pura de la herramienta "Pixelar caras" (sin DOM). */

export interface Punto {
  x: number;
  y: number;
}

export type EfectoPrivacidad = "pixelar" | "difuminar";

export const INTENSIDAD_MINIMA: number = 1;
export const INTENSIDAD_MAXIMA: number = 100;
export const INTENSIDAD_INICIAL: number = 50;

/** Lado mínimo (px de imagen) de una zona creada a mano; por debajo se ignora el arrastre. */
export const LADO_MINIMO_ZONA: number = 8;

/** Cuánto se agranda cada caja detectada para cubrir también pelo y barbilla. */
export const FACTOR_AMPLIACION_CARA: number = 1.2;

/** Fracción del lado menor de la zona que mide un bloque, en los extremos de intensidad. */
const FRACCION_BLOQUE_MINIMA: number = 0.02;
const FRACCION_BLOQUE_MAXIMA: number = 0.25;

/** Radio del difuminado respecto al tamaño de bloque equivalente. */
const FACTOR_RADIO_DIFUMINADO: number = 0.6;

function limitar(valor: number, minimo: number, maximo: number): number {
  return Math.min(Math.max(valor, minimo), maximo);
}

/** Rectángulo entero contenido en la imagen. */
function ajustarALimites(x1: number, y1: number, x2: number, y2: number, limites: Tamano): Rect {
  const izquierda: number = Math.round(limitar(Math.min(x1, x2), 0, limites.ancho));
  const arriba: number = Math.round(limitar(Math.min(y1, y2), 0, limites.alto));
  const derecha: number = Math.round(limitar(Math.max(x1, x2), 0, limites.ancho));
  const abajo: number = Math.round(limitar(Math.max(y1, y2), 0, limites.alto));
  return { x: izquierda, y: arriba, ancho: derecha - izquierda, alto: abajo - arriba };
}

/** Rectángulo entre dos puntos de arrastre (en cualquier dirección), recortado a la imagen. */
export function normalizarRect(a: Punto, b: Punto, limites: Tamano): Rect {
  return ajustarALimites(a.x, a.y, b.x, b.y, limites);
}

/** Agranda `rect` desde su centro por `factor`, sin salirse de la imagen. */
export function ampliarCaja(rect: Rect, factor: number, limites: Tamano): Rect {
  const centroX: number = rect.x + rect.ancho / 2;
  const centroY: number = rect.y + rect.alto / 2;
  const medioAncho: number = (rect.ancho * factor) / 2;
  const medioAlto: number = (rect.alto * factor) / 2;
  return ajustarALimites(centroX - medioAncho, centroY - medioAlto, centroX + medioAncho, centroY + medioAlto, limites);
}

/** Lado en px de cada bloque del pixelado: crece con la intensidad y con el tamaño de la zona. */
export function tamanoBloque(rect: Rect, intensidad: number): number {
  const proporcion: number =
    (limitar(intensidad, INTENSIDAD_MINIMA, INTENSIDAD_MAXIMA) - INTENSIDAD_MINIMA) /
    (INTENSIDAD_MAXIMA - INTENSIDAD_MINIMA);
  const fraccion: number = FRACCION_BLOQUE_MINIMA + (FRACCION_BLOQUE_MAXIMA - FRACCION_BLOQUE_MINIMA) * proporcion;
  return Math.max(2, Math.round(Math.min(rect.ancho, rect.alto) * fraccion));
}

/** Radio (px) del difuminado equivalente a la intensidad elegida. */
export function radioDifuminado(rect: Rect, intensidad: number): number {
  return Math.max(1, tamanoBloque(rect, intensidad) * FACTOR_RADIO_DIFUMINADO);
}

/** Una zona es útil si su lado menor llega al mínimo. */
export function esZonaValida(rect: Rect): boolean {
  return rect.ancho >= LADO_MINIMO_ZONA && rect.alto >= LADO_MINIMO_ZONA;
}
