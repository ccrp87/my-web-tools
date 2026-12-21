import type { Tamano } from "./recorte";
import { numeroCorto } from "./svgLimpieza";
import { ajustarA45, cajaEntre } from "./svgManipulacion";
import type { Punto } from "./svgMatriz";
import type { Rect } from "./recorte";

/** Atributos de las formas que se dibujan con las herramientas del editor (sin DOM). */

export type FormaDibujable = "rectangulo" | "elipse" | "linea";

export const ETIQUETA_FORMA: Readonly<Record<FormaDibujable, string>> = {
  rectangulo: "rect",
  elipse: "ellipse",
  linea: "line",
};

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

/** Geometría de la forma arrastrada de `origen` a `destino`; con `restringir` (Mayús) cuadrado, círculo o 45°. */
export function atributosDeForma(
  forma: FormaDibujable,
  origen: Punto,
  destino: Punto,
  restringir: boolean,
): Record<string, string> {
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
