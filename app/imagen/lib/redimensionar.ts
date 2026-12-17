import type { Tamano } from "./recorte";

export type ModoRedimension = "porcentaje" | "pixeles";

export const PORCENTAJE_MINIMO: number = 1;
export const PORCENTAJE_MAXIMO: number = 400;
export const PORCENTAJE_INICIAL: number = 50;

export interface OpcionesRedimension {
  modo: ModoRedimension;
  /** Solo en modo "porcentaje" (1–400). */
  porcentaje: number;
  /** Solo en modo "pixeles"; `null` = se deduce por proporción. */
  ancho: number | null;
  alto: number | null;
  /** Con ancho y alto: si es `true`, la imagen cabe dentro de la caja; si no, se estira. */
  mantenerProporcion: boolean;
  /** Si es `true`, nunca se devuelve un tamaño mayor que el original. */
  noAmpliar: boolean;
}

function lado(valor: number): number {
  return Math.max(1, Math.round(valor));
}

function factorDestino(original: Tamano, opciones: OpcionesRedimension): { x: number; y: number } {
  if (opciones.modo === "porcentaje") {
    const porcentaje: number = Math.min(Math.max(opciones.porcentaje, PORCENTAJE_MINIMO), PORCENTAJE_MAXIMO);
    return { x: porcentaje / 100, y: porcentaje / 100 };
  }
  const { ancho, alto } = opciones;
  if (ancho !== null && alto !== null) {
    const x: number = ancho / original.ancho;
    const y: number = alto / original.alto;
    if (opciones.mantenerProporcion) {
      const factor: number = Math.min(x, y);
      return { x: factor, y: factor };
    }
    return { x, y };
  }
  if (ancho !== null) {
    return { x: ancho / original.ancho, y: ancho / original.ancho };
  }
  if (alto !== null) {
    return { x: alto / original.alto, y: alto / original.alto };
  }
  return { x: 1, y: 1 };
}

/** Tamaño final de una imagen según las opciones (redondeado, mínimo 1 px). */
export function calcularTamanoDestino(original: Tamano, opciones: OpcionesRedimension): Tamano {
  let { x, y } = factorDestino(original, opciones);
  if (opciones.noAmpliar && (x > 1 || y > 1)) {
    // Se reduce el mayor factor a 1 conservando la relación entre ambos ejes.
    const mayor: number = Math.max(x, y);
    x /= mayor;
    y /= mayor;
  }
  return { ancho: lado(original.ancho * x), alto: lado(original.alto * y) };
}

/**
 * Tamaños intermedios para reducir en pasos de 1/2 (mejor calidad que un solo salto).
 * Incluye el destino como último paso.
 */
export function pasosReduccion(original: Tamano, destino: Tamano): Tamano[] {
  const pasos: Tamano[] = [];
  let actual: Tamano = original;
  while (actual.ancho / 2 > destino.ancho && actual.alto / 2 > destino.alto) {
    actual = { ancho: lado(actual.ancho / 2), alto: lado(actual.alto / 2) };
    pasos.push(actual);
  }
  pasos.push(destino);
  return pasos;
}

/** Dibuja `fuente` al tamaño `destino` con suavizado alto y reducción por pasos. */
export function escalarImagen(fuente: ImageBitmap, destino: Tamano): HTMLCanvasElement {
  let origen: CanvasImageSource = fuente;
  let lienzo: HTMLCanvasElement | null = null;
  for (const paso of pasosReduccion({ ancho: fuente.width, alto: fuente.height }, destino)) {
    const siguiente: HTMLCanvasElement = document.createElement("canvas");
    siguiente.width = paso.ancho;
    siguiente.height = paso.alto;
    const contexto: CanvasRenderingContext2D | null = siguiente.getContext("2d");
    if (!contexto) {
      throw new Error("El navegador no permite dibujar en canvas 2D.");
    }
    contexto.imageSmoothingEnabled = true;
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(origen, 0, 0, paso.ancho, paso.alto);
    origen = siguiente;
    lienzo = siguiente;
  }
  if (!lienzo) {
    throw new Error("No se pudo escalar la imagen.");
  }
  return lienzo;
}
