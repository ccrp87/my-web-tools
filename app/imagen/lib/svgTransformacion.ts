import type { Rect } from "./recorte";
import { aplicar, aplicarVector, escala, IDENTIDAD, invertir, multiplicar, rotacion, traslacion } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";

/**
 * Transformaciones expresadas en pantalla (válidas para varios elementos a la vez,
 * cada uno con su padre) y su traducción al atributo `transform` de cada uno. Sin DOM.
 */

/** Posición, tamaño y giro de la selección en unidades del dibujo (las del viewBox). */
export interface Medidas {
  x: number;
  y: number;
  ancho: number;
  alto: number;
  /** Giro del elemento en grados; 0 con varios seleccionados. */
  giro: number;
}

export type CampoMedida = keyof Medidas;

export type EjeVolteo = "horizontal" | "vertical";

/**
 * `transform` nuevo de un elemento al aplicarle `pantalla` (una transformación en pantalla).
 * `padre` lleva de las coordenadas del padre a la pantalla: el elemento se ve con
 * `padre · transform` y debe pasar a verse con `pantalla · padre · transform`.
 */
export function matrizEnPadre(padre: Matriz, pantalla: Matriz, transform: Matriz): Matriz {
  return multiplicar(invertir(padre), multiplicar(pantalla, multiplicar(padre, transform)));
}

/** Giro en grados de una matriz, entre -180 y 180. */
export function giroDeMatriz(matriz: Matriz): number {
  const grados: number = (Math.atan2(matriz.b, matriz.a) * 180) / Math.PI;
  return Object.is(grados, -0) ? 0 : grados;
}

/**
 * Transformación en pantalla que lleva la selección a un valor nuevo de una medida.
 * `documento` pasa de unidades del dibujo a pantalla. Con `proporcional`, cambiar el
 * ancho cambia también el alto (y al revés).
 */
export function matrizDeMedida(medidas: Medidas, campo: CampoMedida, valor: number, documento: Matriz, proporcional: boolean): Matriz {
  const esquina: Punto = aplicar(documento, { x: medidas.x, y: medidas.y });
  switch (campo) {
    case "x": {
      const delta: Punto = aplicarVector(documento, { x: valor - medidas.x, y: 0 });
      return traslacion(delta.x, delta.y);
    }
    case "y": {
      const delta: Punto = aplicarVector(documento, { x: 0, y: valor - medidas.y });
      return traslacion(delta.x, delta.y);
    }
    case "ancho": {
      if (medidas.ancho <= 0 || valor <= 0) {
        return IDENTIDAD;
      }
      const factor: number = valor / medidas.ancho;
      return escala(factor, proporcional ? factor : 1, esquina.x, esquina.y);
    }
    case "alto": {
      if (medidas.alto <= 0 || valor <= 0) {
        return IDENTIDAD;
      }
      const factor: number = valor / medidas.alto;
      return escala(proporcional ? factor : 1, factor, esquina.x, esquina.y);
    }
    default: {
      const centro: Punto = aplicar(documento, { x: medidas.x + medidas.ancho / 2, y: medidas.y + medidas.alto / 2 });
      return rotacion(valor - medidas.giro, centro.x, centro.y);
    }
  }
}

/** Voltea la caja (en pantalla) sobre su eje central. */
export function matrizVolteo(caja: Rect, eje: EjeVolteo): Matriz {
  const centro: Punto = { x: caja.x + caja.ancho / 2, y: caja.y + caja.alto / 2 };
  return eje === "horizontal" ? escala(-1, 1, centro.x, centro.y) : escala(1, -1, centro.x, centro.y);
}

/** Caja en otro sistema (sin giro) de una caja en pantalla. */
export function cajaEnSistema(caja: Rect, inversa: Matriz): Rect {
  const a: Punto = aplicar(inversa, { x: caja.x, y: caja.y });
  const b: Punto = aplicar(inversa, { x: caja.x + caja.ancho, y: caja.y + caja.alto });
  return { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), ancho: Math.abs(b.x - a.x), alto: Math.abs(b.y - a.y) };
}
