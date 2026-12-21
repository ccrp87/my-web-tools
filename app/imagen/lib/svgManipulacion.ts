import type { Rect } from "./recorte";
import { angulo, aplicar, aplicarVector, escala, invertir, multiplicar, rotacion, traslacion } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";

/**
 * Cálculo de las transformaciones al arrastrar, escalar o girar un elemento (sin DOM).
 * `transform` es la matriz del atributo del elemento y `padre` la que lleva
 * de las coordenadas de su padre a la pantalla.
 */

/** Posición relativa de una manija de escalado: -1 izquierda/arriba, 0 centro, 1 derecha/abajo. */
export interface Manija {
  x: -1 | 0 | 1;
  y: -1 | 0 | 1;
}

export const MANIJAS: readonly Manija[] = [
  { x: -1, y: -1 },
  { x: 0, y: -1 },
  { x: 1, y: -1 },
  { x: 1, y: 0 },
  { x: 1, y: 1 },
  { x: 0, y: 1 },
  { x: -1, y: 1 },
  { x: -1, y: 0 },
];

/** Escala mínima para no aplastar el elemento hasta hacerlo desaparecer. */
const ESCALA_MINIMA: number = 0.01;
/** Paso del giro con Mayús pulsada. */
export const PASO_GIRO: number = 15;

export function puntoDeManija(caja: Rect, manija: Manija): Punto {
  return { x: caja.x + (caja.ancho * (manija.x + 1)) / 2, y: caja.y + (caja.alto * (manija.y + 1)) / 2 };
}

export function centroDe(caja: Rect): Punto {
  return { x: caja.x + caja.ancho / 2, y: caja.y + caja.alto / 2 };
}

/** Desplaza el elemento `delta` píxeles de pantalla. */
export function moverTransform(transform: Matriz, padre: Matriz, delta: Punto): Matriz {
  const enPadre: Punto = aplicarVector(invertir(padre), delta);
  return multiplicar(traslacion(enPadre.x, enPadre.y), transform);
}

/** Desplaza el elemento en unidades de su padre (flechas del teclado). */
export function desplazarTransform(transform: Matriz, dx: number, dy: number): Matriz {
  return multiplicar(traslacion(dx, dy), transform);
}

function limitarEscala(valor: number): number {
  if (!Number.isFinite(valor)) {
    return 1;
  }
  return Math.abs(valor) < ESCALA_MINIMA ? Math.sign(valor || 1) * ESCALA_MINIMA : valor;
}

function escalaEje(manija: number, inicio: number, largo: number, puntero: number): number {
  if (manija === 0 || largo === 0) {
    return 1;
  }
  const fijo: number = inicio + (largo * (1 - manija)) / 2;
  const movil: number = inicio + (largo * (1 + manija)) / 2;
  return limitarEscala((puntero - fijo) / (movil - fijo));
}

/**
 * Escala desde la manija hasta `punteroLocal` (en las coordenadas propias del elemento),
 * dejando fijo el lado o esquina opuestos. Con `proporcional` mantiene la proporción.
 */
export function escalarTransform(
  transform: Matriz,
  caja: Rect,
  manija: Manija,
  punteroLocal: Punto,
  proporcional: boolean,
): Matriz {
  let sx: number = escalaEje(manija.x, caja.x, caja.ancho, punteroLocal.x);
  let sy: number = escalaEje(manija.y, caja.y, caja.alto, punteroLocal.y);
  if (proporcional) {
    const comun: number = manija.x === 0 ? sy : manija.y === 0 ? sx : Math.abs(sx) > Math.abs(sy) ? sx : sy;
    sx = comun;
    sy = comun;
  }
  const fijo: Punto = puntoDeManija(caja, { x: (-manija.x || 0) as Manija["x"], y: (-manija.y || 0) as Manija["y"] });
  return multiplicar(transform, escala(sx, sy, fijo.x, fijo.y));
}

/**
 * Gira alrededor del centro de la caja lo que el puntero ha girado desde `inicio`
 * (ambos en pantalla). Con `ajustar` redondea a pasos de 15°.
 */
export function girarTransform(
  transform: Matriz,
  padre: Matriz,
  caja: Rect,
  inicio: Punto,
  actual: Punto,
  ajustar: boolean,
): Matriz {
  const inversa: Matriz = invertir(padre);
  const centro: Punto = aplicar(transform, centroDe(caja));
  let giro: number = angulo(centro, aplicar(inversa, actual)) - angulo(centro, aplicar(inversa, inicio));
  if (ajustar) {
    giro = Math.round(giro / PASO_GIRO) * PASO_GIRO;
  }
  return multiplicar(rotacion(giro, centro.x, centro.y), transform);
}

/** Restringe el vector a la horizontal, la vertical o las diagonales (Mayús al dibujar líneas). */
export function ajustarA45(origen: Punto, destino: Punto): Punto {
  const dx: number = destino.x - origen.x;
  const dy: number = destino.y - origen.y;
  const paso: number = Math.PI / 4;
  const direccion: number = Math.round(Math.atan2(dy, dx) / paso) * paso;
  const largo: number = Math.hypot(dx, dy);
  return { x: origen.x + Math.cos(direccion) * largo, y: origen.y + Math.sin(direccion) * largo };
}

/** Caja entre dos esquinas; con `cuadrada` iguala lados (Mayús al dibujar). */
export function cajaEntre(origen: Punto, destino: Punto, cuadrada: boolean): Rect {
  let ancho: number = destino.x - origen.x;
  let alto: number = destino.y - origen.y;
  if (cuadrada) {
    const lado: number = Math.max(Math.abs(ancho), Math.abs(alto));
    ancho = Math.sign(ancho || 1) * lado;
    alto = Math.sign(alto || 1) * lado;
  }
  return {
    x: Math.min(origen.x, origen.x + ancho),
    y: Math.min(origen.y, origen.y + alto),
    ancho: Math.abs(ancho),
    alto: Math.abs(alto),
  };
}
