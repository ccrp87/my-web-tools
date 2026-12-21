import type { Rect, Tamano } from "./recorte";
import type { Punto } from "./svgMatriz";

/** Ajuste magnético (guías inteligentes y cuadrícula) en coordenadas de pantalla. Sin DOM. */

/** Distancia (px de pantalla) a la que una línea atrae al elemento. */
export const UMBRAL_AJUSTE: number = 6;

/** Posiciones verticales (xs) y horizontales (ys) a las que se puede ajustar. */
export interface DestinosAjuste {
  xs: number[];
  ys: number[];
}

/** Cuadrícula en pantalla: una línea en `origen + k·paso`. */
export interface Rejilla {
  origen: Punto;
  paso: Punto;
}

/** Línea de guía que se dibuja al ajustar a otro objeto; `null` si no hay (o es la cuadrícula). */
export interface Guias {
  x: number | null;
  y: number | null;
}

export interface CajaAjustada {
  delta: Punto;
  guias: Guias;
}

export interface PuntoAjustado {
  punto: Punto;
  guias: Guias;
}

interface AjusteEje {
  correccion: number;
  guia: number | null;
}

interface RejillaEje {
  origen: number;
  paso: number;
}

export const SIN_GUIAS: Guias = { x: null, y: null };

/** Bordes y centro de la caja: lo que se ajusta de un objeto y a lo que se ajustan los demás. */
export function lineasDeCaja(caja: Rect): DestinosAjuste {
  return {
    xs: [caja.x, caja.x + caja.ancho / 2, caja.x + caja.ancho],
    ys: [caja.y, caja.y + caja.alto / 2, caja.y + caja.alto],
  };
}

function lineaDeRejilla(valor: number, rejilla: RejillaEje): number | null {
  return rejilla.paso > 0 ? rejilla.origen + Math.round((valor - rejilla.origen) / rejilla.paso) * rejilla.paso : null;
}

/**
 * Corrección más pequeña que lleva alguna de las `referencias` a un destino o a la cuadrícula.
 * Ante un empate ganan los objetos: así se ve la guía.
 */
function ajustarEje(referencias: readonly number[], destinos: readonly number[], rejilla: RejillaEje | null, umbral: number): AjusteEje {
  let mejor: AjusteEje = { correccion: 0, guia: null };
  let distancia: number = umbral;
  for (const referencia of referencias) {
    for (const destino of destinos) {
      if (Math.abs(destino - referencia) < distancia) {
        distancia = Math.abs(destino - referencia);
        mejor = { correccion: destino - referencia, guia: destino };
      }
    }
  }
  if (rejilla) {
    for (const referencia of referencias) {
      const linea: number | null = lineaDeRejilla(referencia, rejilla);
      if (linea !== null && Math.abs(linea - referencia) < distancia) {
        distancia = Math.abs(linea - referencia);
        mejor = { correccion: linea - referencia, guia: null };
      }
    }
  }
  return mejor;
}

/** Ajusta el desplazamiento `delta` de la caja para que sus bordes o su centro caigan en un destino. */
export function ajustarCaja(
  caja: Rect,
  delta: Punto,
  destinos: DestinosAjuste,
  rejilla: Rejilla | null,
  umbral: number = UMBRAL_AJUSTE,
): CajaAjustada {
  const movida: DestinosAjuste = lineasDeCaja({ ...caja, x: caja.x + delta.x, y: caja.y + delta.y });
  const enX: AjusteEje = ajustarEje(movida.xs, destinos.xs, rejilla && { origen: rejilla.origen.x, paso: rejilla.paso.x }, umbral);
  const enY: AjusteEje = ajustarEje(movida.ys, destinos.ys, rejilla && { origen: rejilla.origen.y, paso: rejilla.paso.y }, umbral);
  return {
    delta: { x: delta.x + enX.correccion, y: delta.y + enY.correccion },
    guias: { x: enX.guia, y: enY.guia },
  };
}

/** Ajusta un punto suelto (un nodo, la esquina de una forma nueva). */
export function ajustarPunto(punto: Punto, destinos: DestinosAjuste, rejilla: Rejilla | null, umbral: number = UMBRAL_AJUSTE): PuntoAjustado {
  const { delta, guias }: CajaAjustada = ajustarCaja({ x: 0, y: 0, ancho: 0, alto: 0 }, punto, destinos, rejilla, umbral);
  return { punto: delta, guias };
}

/** Paso de cuadrícula cómodo (1, 2 o 5 por una potencia de 10) para el tamaño del dibujo. */
export function pasoRejillaInicial(tamano: Tamano): number {
  const objetivo: number = Math.max(tamano.ancho, tamano.alto) / 32;
  if (!(objetivo > 0)) {
    return 10;
  }
  const magnitud: number = 10 ** Math.floor(Math.log10(objetivo));
  const normalizado: number = objetivo / magnitud;
  const factor: number = normalizado < 1.5 ? 1 : normalizado < 3.5 ? 2 : normalizado < 7.5 ? 5 : 10;
  return factor * magnitud;
}
