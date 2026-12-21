import type { Tamano } from "./recorte";
import { numeroCorto } from "./svgLimpieza";
import { ajustarA45, cajaEntre } from "./svgManipulacion";
import type { Punto } from "./svgMatriz";
import type { Rect } from "./recorte";

/** Atributos de las formas que se dibujan con las herramientas del editor (sin DOM). */

export type FormaDibujable = "rectangulo" | "elipse" | "linea" | "poligono" | "estrella";

export const ETIQUETA_FORMA: Readonly<Record<FormaDibujable, string>> = {
  rectangulo: "rect",
  elipse: "ellipse",
  linea: "line",
  poligono: "polygon",
  estrella: "polygon",
};

/** Lados del polígono y puntas de la estrella con que se dibujan. */
export interface OpcionesForma {
  lados: number;
  puntas: number;
}

export const OPCIONES_FORMA_INICIALES: OpcionesForma = { lados: 6, puntas: 5 };
export const LADOS_MINIMOS: number = 3;
export const LADOS_MAXIMOS: number = 64;

/** Radio de los vértices interiores de la estrella respecto al exterior. */
const RADIO_INTERIOR_ESTRELLA: number = 0.5;

/** Colores y grosor con los que se crean las formas nuevas. `null` es sin relleno o sin trazo. */
export interface EstiloNuevo {
  relleno: string | null;
  trazo: string | null;
  grosor: number;
}

export type TipoFormaNueva = "cerrada" | "linea" | "texto";

const DECIMALES_FORMA: number = 2;
const COLOR_POR_DEFECTO: string = "#000000";

function numero(valor: number): string {
  return numeroCorto(valor, DECIMALES_FORMA);
}

/**
 * Vértices de un polígono regular (o de una estrella si `interior` > 0) con centro,
 * radio y giro del primer vértice en radianes.
 */
export function puntosPoligono(centro: Punto, radio: number, lados: number, giro: number, interior: number = 0): Punto[] {
  const total: number = Math.max(LADOS_MINIMOS, Math.min(LADOS_MAXIMOS, Math.round(lados)));
  const vertices: number = interior > 0 ? total * 2 : total;
  return Array.from({ length: vertices }, (_: unknown, indice: number): Punto => {
    const angulo: number = giro + (indice * 2 * Math.PI) / vertices;
    const distanciaCentro: number = interior > 0 && indice % 2 === 1 ? radio * interior : radio;
    return { x: centro.x + distanciaCentro * Math.cos(angulo), y: centro.y + distanciaCentro * Math.sin(angulo) };
  });
}

/** Polígono o estrella arrastrados desde el centro; con `restringir` queda derecho (un vértice arriba). */
function atributosDePoligono(forma: "poligono" | "estrella", centro: Punto, destino: Punto, restringir: boolean, opciones: OpcionesForma): Record<string, string> {
  const radio: number = Math.hypot(destino.x - centro.x, destino.y - centro.y);
  const giro: number = restringir ? -Math.PI / 2 : Math.atan2(destino.y - centro.y, destino.x - centro.x);
  const puntos: Punto[] =
    forma === "estrella"
      ? puntosPoligono(centro, radio, opciones.puntas, giro, RADIO_INTERIOR_ESTRELLA)
      : puntosPoligono(centro, radio, opciones.lados, giro);
  return { points: puntos.map((punto: Punto) => `${numero(punto.x)},${numero(punto.y)}`).join(" ") };
}

/** Geometría de la forma arrastrada de `origen` a `destino`; con `restringir` (Mayús) cuadrado, círculo o 45°. */
export function atributosDeForma(
  forma: FormaDibujable,
  origen: Punto,
  destino: Punto,
  restringir: boolean,
  opciones: OpcionesForma = OPCIONES_FORMA_INICIALES,
): Record<string, string> {
  if (forma === "poligono" || forma === "estrella") {
    return atributosDePoligono(forma, origen, destino, restringir, opciones);
  }
  if (forma === "linea") {
    const fin: Punto = restringir ? ajustarA45(origen, destino) : destino;
    return { x1: numero(origen.x), y1: numero(origen.y), x2: numero(fin.x), y2: numero(fin.y) };
  }
  const caja: Rect = cajaEntre(origen, destino, restringir);
  if (forma === "rectangulo") {
    return { x: numero(caja.x), y: numero(caja.y), width: numero(caja.ancho), height: numero(caja.alto) };
  }
  return {
    cx: numero(caja.x + caja.ancho / 2),
    cy: numero(caja.y + caja.alto / 2),
    rx: numero(caja.ancho / 2),
    ry: numero(caja.alto / 2),
  };
}

/** Atributos de color: las líneas solo tienen trazo y el texto solo relleno. */
export function atributosDeEstilo(estilo: EstiloNuevo, tipo: TipoFormaNueva): Record<string, string> {
  if (tipo === "linea") {
    return {
      fill: "none",
      stroke: estilo.trazo ?? estilo.relleno ?? COLOR_POR_DEFECTO,
      "stroke-width": numero(estilo.grosor),
      "stroke-linecap": "round",
    };
  }
  if (tipo === "texto") {
    return { fill: estilo.relleno ?? estilo.trazo ?? COLOR_POR_DEFECTO };
  }
  const atributos: Record<string, string> = { fill: estilo.relleno ?? "none" };
  if (estilo.trazo !== null || estilo.relleno === null) {
    atributos.stroke = estilo.trazo ?? COLOR_POR_DEFECTO;
    atributos["stroke-width"] = numero(estilo.grosor);
  }
  return atributos;
}

/** Grosor de trazo cómodo para el tamaño del dibujo. */
export function grosorInicial(tamano: Tamano): number {
  return Math.max(1, Math.round(Math.max(tamano.ancho, tamano.alto) / 128));
}

export function tamanoFuenteInicial(tamano: Tamano): number {
  return Math.max(8, Math.round(Math.max(tamano.ancho, tamano.alto) / 12));
}
