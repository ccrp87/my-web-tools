import type { TipoImagenSalida } from "./archivos";
import { tipoSalidaDe } from "./archivos";
import { cargarImagen, codificar, lienzoDesdeImagen } from "./lienzo";

export type FormatoSalida = "mantener" | TipoImagenSalida;

export interface OpcionFormato {
  id: FormatoSalida;
  etiqueta: string;
}

export const OPCIONES_FORMATO: readonly OpcionFormato[] = [
  { id: "mantener", etiqueta: "Mantener" },
  { id: "image/jpeg", etiqueta: "JPG" },
  { id: "image/webp", etiqueta: "WEBP" },
  { id: "image/png", etiqueta: "PNG" },
];

export const CALIDAD_MINIMA: number = 10;
export const CALIDAD_MAXIMA: number = 100;
export const CALIDAD_INICIAL: number = 75;

export function resolverTipoSalida(formato: FormatoSalida, tipoOriginal: string): TipoImagenSalida {
  return formato === "mantener" ? tipoSalidaDe(tipoOriginal) : formato;
}

/** PNG no tiene pérdida: el control de calidad no le afecta. */
export function admiteCalidad(tipo: TipoImagenSalida): boolean {
  return tipo !== "image/png";
}

/** Porcentaje (10-100) → calidad de `canvas.toBlob` (0.1-1). */
export function calidadParaCanvas(porcentaje: number): number {
  return Math.min(Math.max(porcentaje, CALIDAD_MINIMA), CALIDAD_MAXIMA) / 100;
}

export interface ResultadoCompresion {
  blob: Blob;
  tipo: TipoImagenSalida;
  /** `true` si se devolvió el original porque recodificar no lo hacía más ligero. */
  sinCambios: boolean;
}

/**
 * Recodifica la imagen. Si el resultado pesa más que el original y el formato
 * no cambia, se conserva el original (comprimir nunca debe engordar el archivo).
 */
export async function comprimirImagen(
  archivo: File,
  formato: FormatoSalida,
  calidadPorcentaje: number,
): Promise<ResultadoCompresion> {
  const tipo: TipoImagenSalida = resolverTipoSalida(formato, archivo.type);
  const imagen: ImageBitmap = await cargarImagen(archivo);
  try {
    const blob: Blob = await codificar(lienzoDesdeImagen(imagen), tipo, calidadParaCanvas(calidadPorcentaje));
    if (blob.size >= archivo.size && tipo === tipoSalidaDe(archivo.type)) {
      return { blob: archivo, tipo, sinCambios: true };
    }
    return { blob, tipo, sinCambios: false };
  } finally {
    imagen.close();
  }
}
