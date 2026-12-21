import type { Rect } from "./recorte";
import type { Punto } from "./svgMatriz";

/** Alinear y distribuir cajas (en pantalla o en cualquier sistema sin giro). Sin DOM. */

export type ModoAlineacion = "izquierda" | "centroHorizontal" | "derecha" | "arriba" | "centroVertical" | "abajo";

export type EjeDistribucion = "horizontal" | "vertical";

/** Caja que envuelve a todas; `null` si no hay ninguna. */
export function unirCajas(cajas: readonly Rect[]): Rect | null {
  if (cajas.length === 0) {
    return null;
  }
  const izquierda: number = Math.min(...cajas.map((caja: Rect) => caja.x));
  const arriba: number = Math.min(...cajas.map((caja: Rect) => caja.y));
  const derecha: number = Math.max(...cajas.map((caja: Rect) => caja.x + caja.ancho));
  const abajo: number = Math.max(...cajas.map((caja: Rect) => caja.y + caja.alto));
  return { x: izquierda, y: arriba, ancho: derecha - izquierda, alto: abajo - arriba };
}

/** `true` si las cajas se tocan o se solapan. */
export function seCruzan(a: Rect, b: Rect): boolean {
  return a.x <= b.x + b.ancho && b.x <= a.x + a.ancho && a.y <= b.y + b.alto && b.y <= a.y + a.alto;
}

function desplazamientoAlinear(caja: Rect, modo: ModoAlineacion, referencia: Rect): Punto {
  switch (modo) {
    case "izquierda":
      return { x: referencia.x - caja.x, y: 0 };
    case "centroHorizontal":
      return { x: referencia.x + referencia.ancho / 2 - (caja.x + caja.ancho / 2), y: 0 };
    case "derecha":
      return { x: referencia.x + referencia.ancho - (caja.x + caja.ancho), y: 0 };
    case "arriba":
      return { x: 0, y: referencia.y - caja.y };
    case "centroVertical":
      return { x: 0, y: referencia.y + referencia.alto / 2 - (caja.y + caja.alto / 2) };
    default:
      return { x: 0, y: referencia.y + referencia.alto - (caja.y + caja.alto) };
  }
}

/** Cuánto hay que mover cada caja para alinearla con la referencia. */
export function desplazamientosAlinear(cajas: readonly Rect[], modo: ModoAlineacion, referencia: Rect): Punto[] {
  return cajas.map((caja: Rect) => desplazamientoAlinear(caja, modo, referencia));
}

/**
 * Cuánto hay que mover cada caja para que queden con el mismo hueco entre ellas.
 * Las de los extremos no se mueven; con menos de tres no hay nada que repartir.
 */
export function desplazamientosDistribuir(cajas: readonly Rect[], eje: EjeDistribucion): Punto[] {
  const desplazamientos: Punto[] = cajas.map((): Punto => ({ x: 0, y: 0 }));
  if (cajas.length < 3) {
    return desplazamientos;
  }
  const inicio = (caja: Rect): number => (eje === "horizontal" ? caja.x : caja.y);
  const largo = (caja: Rect): number => (eje === "horizontal" ? caja.ancho : caja.alto);
  const centro = (caja: Rect): number => inicio(caja) + largo(caja) / 2;
  const orden: number[] = cajas
    .map((_caja: Rect, indice: number) => indice)
    .sort((a: number, b: number) => centro(cajas[a]) - centro(cajas[b]));
  const primera: Rect = cajas[orden[0]];
  const ultima: Rect = cajas[orden[orden.length - 1]];
  const ocupado: number = cajas.reduce((total: number, caja: Rect) => total + largo(caja), 0);
  const hueco: number = (inicio(ultima) + largo(ultima) - inicio(primera) - ocupado) / (cajas.length - 1);
  let posicion: number = inicio(primera);
  for (const indice of orden) {
    const cambio: number = posicion - inicio(cajas[indice]);
    desplazamientos[indice] = eje === "horizontal" ? { x: cambio, y: 0 } : { x: 0, y: cambio };
    posicion += largo(cajas[indice]) + hueco;
  }
  return desplazamientos;
}
