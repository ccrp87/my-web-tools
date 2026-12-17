import type { Tamano } from "./recorte";

/** Las 9 casillas de la cuadrícula (puntos cardinales + centro) o repetida en mosaico. */
export type PosicionMarca = "no" | "n" | "ne" | "o" | "c" | "e" | "so" | "s" | "se" | "mosaico";

export type PosicionCasilla = Exclude<PosicionMarca, "mosaico">;

export type TipoMarca = "texto" | "logo";

export interface Punto {
  x: number;
  y: number;
}

export interface AjustesMarca {
  tipo: TipoMarca;
  texto: string;
  color: string;
  negrita: boolean;
  /** Ancho de la marca en % del ancho de la imagen. */
  tamano: number;
  /** Opacidad en % (10-100). */
  opacidad: number;
  /** Grados; negativo gira en sentido antihorario. */
  rotacion: number;
  posicion: PosicionMarca;
}

export const TAMANO_MINIMO: number = 5;
export const TAMANO_MAXIMO: number = 50;
export const OPACIDAD_MINIMA: number = 10;
export const OPACIDAD_MAXIMA: number = 100;
export const ROTACION_MAXIMA: number = 45;

export const AJUSTES_MARCA_INICIALES: AjustesMarca = {
  tipo: "texto",
  texto: "© Mi marca",
  color: "#ffffff",
  negrita: true,
  tamano: 25,
  opacidad: 60,
  rotacion: 0,
  posicion: "se",
};

/** Orden de lectura de la cuadrícula 3×3. */
export const CASILLAS: readonly PosicionCasilla[] = ["no", "n", "ne", "o", "c", "e", "so", "s", "se"];

/** Margen entre la marca y el borde: 3 % del lado menor de la imagen. */
export function margenProporcional(lienzo: Tamano): number {
  return Math.round(Math.min(lienzo.ancho, lienzo.alto) * 0.03);
}

/** Ancho objetivo de la marca en píxeles según el % elegido. */
export function anchoMarca(lienzo: Tamano, tamanoPorcentaje: number): number {
  const porcentaje: number = Math.min(Math.max(tamanoPorcentaje, TAMANO_MINIMO), TAMANO_MAXIMO);
  return (lienzo.ancho * porcentaje) / 100;
}

function alinear(disponible: number, ocupado: number, margen: number, lado: "inicio" | "centro" | "fin"): number {
  if (lado === "inicio") {
    return margen;
  }
  if (lado === "fin") {
    return disponible - ocupado - margen;
  }
  return (disponible - ocupado) / 2;
}

/** Esquina superior izquierda de `caja` colocada en la casilla `posicion` del lienzo. */
export function calcularPosicion(lienzo: Tamano, caja: Tamano, posicion: PosicionCasilla, margen: number): Punto {
  const horizontal: "inicio" | "centro" | "fin" = posicion.endsWith("o") ? "inicio" : posicion.endsWith("e") ? "fin" : "centro";
  const vertical: "inicio" | "centro" | "fin" = posicion.startsWith("n") ? "inicio" : posicion.startsWith("s") ? "fin" : "centro";
  return {
    x: alinear(lienzo.ancho, caja.ancho, margen, horizontal),
    y: alinear(lienzo.alto, caja.alto, margen, vertical),
  };
}

/**
 * Centros de las copias de la marca en mosaico: filas al tresbolillo (cada fila
 * impar desplazada media celda) que cubren todo el lienzo, incluidos los bordes.
 */
export function posicionesMosaico(lienzo: Tamano, caja: Tamano, separacion: number): Punto[] {
  const pasoX: number = Math.max(1, caja.ancho + separacion);
  const pasoY: number = Math.max(1, caja.alto + separacion);
  const centros: Punto[] = [];
  let fila: number = 0;
  for (let y: number = pasoY / 2; y - pasoY / 2 < lienzo.alto; y += pasoY) {
    const desplazamiento: number = fila % 2 === 1 ? pasoX / 2 : 0;
    for (let x: number = desplazamiento - pasoX / 2; x - pasoX / 2 < lienzo.ancho; x += pasoX) {
      centros.push({ x, y });
    }
    fila += 1;
  }
  return centros;
}
