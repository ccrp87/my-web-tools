import { fijarTransform, leerTransform, rutaDe } from "./svgEdicion";
import { escala, rotacion } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";
import { matrizEnPadre } from "./svgTransformacion";
import type { EjeVolteo } from "./svgTransformacion";

/**
 * Copias alrededor de un punto: N copias giradas un ángulo fijo cada una o
 * una copia reflejada en un eje que pasa por el punto. Las matrices son
 * transformaciones en pantalla, como las de mover y voltear.
 */

export type ModoRepeticion = "girar" | "reflejar";

export interface OpcionesRepeticion {
  modo: ModoRepeticion;
  /** Copias al girar (la última queda `copias × angulo` grados del original). */
  copias: number;
  /** Grados entre una copia y la siguiente. */
  angulo: number;
  /** Eje del reflejo: horizontal refleja izquierda ⇄ derecha (eje vertical por el punto). */
  eje: EjeVolteo;
}

export const MAXIMO_COPIAS: number = 360;

/** Elemento a copiar con la matriz de las coordenadas de su padre a la pantalla. */
export interface ElementoEnPantalla {
  elemento: Element;
  padre: Matriz;
}

/** Ángulo que reparte `copias` más el original en una vuelta completa. */
export function anguloReparto(copias: number): number {
  const total: number = Math.max(1, Math.round(copias)) + 1;
  return Math.round((360 / total) * 1000) / 1000;
}

/** Una matriz por copia, en el orden en que se apilan. */
export function matricesDeRepeticion(opciones: OpcionesRepeticion, pivote: Punto): Matriz[] {
  if (opciones.modo === "reflejar") {
    return [
      opciones.eje === "horizontal" ? escala(-1, 1, pivote.x, pivote.y) : escala(1, -1, pivote.x, pivote.y),
    ];
  }
  const copias: number = Math.min(MAXIMO_COPIAS, Math.max(0, Math.round(opciones.copias)));
  if (!Number.isFinite(opciones.angulo)) {
    return [];
  }
  return Array.from({ length: copias }, (_: unknown, indice: number) => rotacion((indice + 1) * opciones.angulo, pivote.x, pivote.y));
}

/**
 * Crea las copias (sin ids repetidos) justo encima de cada original, una por
 * matriz, y devuelve sus rutas.
 */
export function repetirElementos(raiz: Element, elementos: readonly ElementoEnPantalla[], matrices: readonly Matriz[]): string[] {
  const copias: Element[] = [];
  for (const { elemento, padre } of elementos) {
    const original: Matriz = leerTransform(elemento);
    let ancla: Element = elemento;
    for (const matriz of matrices) {
      const copia: Element = elemento.cloneNode(true) as Element;
      [copia, ...Array.from(copia.querySelectorAll("[id]"))].forEach((nodo: Element) => nodo.removeAttribute("id"));
      fijarTransform(copia, matrizEnPadre(padre, matriz, original));
      ancla.after(copia);
      ancla = copia;
      copias.push(copia);
    }
  }
  return copias.map((copia: Element) => rutaDe(raiz, copia));
}
