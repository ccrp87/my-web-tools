/**
 * Piezas puras de filtros de FFmpeg que usa el comando de exportación.
 * Las comas dentro de expresiones de filtros van escapadas (`\,`).
 */

export const VELOCIDAD_MINIMA: number = 0.25;
export const VELOCIDAD_MAXIMA: number = 4;

/**
 * Cadena de filtros `atempo` equivalente a `factor`. Cada `atempo` solo admite
 * 0,5–2, así que los factores extremos se encadenan (4 = 2 × 2).
 */
export function cadenaAtempo(factor: number): string {
  const filtros: string[] = [];
  let resto: number = factor;
  while (resto > 2) {
    filtros.push("atempo=2");
    resto /= 2;
  }
  while (resto < 0.5) {
    filtros.push("atempo=0.5");
    resto /= 0.5;
  }
  filtros.push(`atempo=${Number(resto.toFixed(4))}`);
  return filtros.join(",");
}

// ---------- Rotar y voltear ----------

export type Rotacion = 0 | 90 | 180 | 270;

export interface OpcionesTransformacion {
  /** Giro en sentido horario. */
  rotacion: Rotacion;
  voltearHorizontal: boolean;
  voltearVertical: boolean;
}

/** Filtros de video de la transformación, o `null` si no cambia nada. */
export function filtroTransformacion(opciones: OpcionesTransformacion): string | null {
  const filtros: string[] = [];
  if (opciones.rotacion === 90) {
    filtros.push("transpose=1");
  } else if (opciones.rotacion === 180) {
    filtros.push("hflip", "vflip");
  } else if (opciones.rotacion === 270) {
    filtros.push("transpose=2");
  }
  if (opciones.voltearHorizontal) {
    filtros.push("hflip");
  }
  if (opciones.voltearVertical) {
    filtros.push("vflip");
  }
  return filtros.length > 0 ? filtros.join(",") : null;
}

/** Redondea hacia abajo a un número par (H.264 con yuv420p lo exige). */
export function par(valor: number): number {
  return Math.max(2, Math.floor(valor / 2) * 2);
}
