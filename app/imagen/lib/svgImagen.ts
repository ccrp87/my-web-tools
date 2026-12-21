import type { TipoImagenSalida } from "./archivos";
import { cargarImagen, codificar, crearLienzo } from "./lienzo";
import type { Rect, Tamano } from "./recorte";
import { numeroCorto } from "./svgLimpieza";

/** Imágenes de mapa de bits dentro del SVG (`<image>` con data URL). */

export const TIPOS_IMAGEN_INSERTABLE: readonly string[] = ["image/png", "image/jpeg", "image/webp", "image/gif"];
export const ACEPTA_IMAGEN_INSERTABLE: string = TIPOS_IMAGEN_INSERTABLE.join(",");

/** Las imágenes más grandes se reducen (el SVG viaja entero en el navegador y en el historial). */
export const LADO_MAXIMO_IMAGEN: number = 2048;
/** Fracción del dibujo que ocupa como mucho la imagen al colocarla. */
const FRACCION_DIBUJO: number = 0.8;
const CALIDAD_REDUCIDA: number = 0.9;

export interface ImagenInsertable {
  url: string;
  tamano: Tamano;
}

export function esImagenInsertable(archivo: Blob): boolean {
  return TIPOS_IMAGEN_INSERTABLE.includes(archivo.type);
}

/** Tamaño reducido para que el lado mayor no pase de `maximo` (no se amplía). */
export function tamanoLimitado(tamano: Tamano, maximo: number): Tamano {
  const factor: number = Math.min(1, maximo / Math.max(tamano.ancho, tamano.alto));
  return { ancho: Math.max(1, Math.round(tamano.ancho * factor)), alto: Math.max(1, Math.round(tamano.alto * factor)) };
}

/** Caja centrada en el dibujo, con la proporción de la imagen y sin pasar del 80 % del dibujo. */
export function colocarImagen(imagen: Tamano, dibujo: Rect): Rect {
  const factor: number = Math.min(1, (dibujo.ancho * FRACCION_DIBUJO) / imagen.ancho, (dibujo.alto * FRACCION_DIBUJO) / imagen.alto);
  const ancho: number = imagen.ancho * factor;
  const alto: number = imagen.alto * factor;
  return { x: dibujo.x + (dibujo.ancho - ancho) / 2, y: dibujo.y + (dibujo.alto - alto) / 2, ancho, alto };
}

export function atributosDeImagen(url: string, caja: Rect): Record<string, string> {
  return {
    href: url,
    x: numeroCorto(caja.x, 2),
    y: numeroCorto(caja.y, 2),
    width: numeroCorto(caja.ancho, 2),
    height: numeroCorto(caja.alto, 2),
  };
}

// ── En el navegador ──────────────────────────────────────────────

function leerComoDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolver: (valor: string) => void, rechazar: (error: unknown) => void): void => {
    const lector: FileReader = new FileReader();
    lector.onload = (): void => resolver(String(lector.result));
    lector.onerror = (): void => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });
}

/** Lee la imagen como data URL; si es enorme, la reduce (PNG si puede tener transparencia, JPG si no). */
export async function leerImagenInsertable(archivo: Blob): Promise<ImagenInsertable> {
  const mapa: ImageBitmap = await cargarImagen(archivo);
  const original: Tamano = { ancho: mapa.width, alto: mapa.height };
  const tamano: Tamano = tamanoLimitado(original, LADO_MAXIMO_IMAGEN);
  try {
    if (tamano.ancho === original.ancho && tamano.alto === original.alto) {
      return { url: await leerComoDataUrl(archivo), tamano };
    }
    const lienzo: HTMLCanvasElement = crearLienzo(tamano);
    lienzo.getContext("2d")?.drawImage(mapa, 0, 0, tamano.ancho, tamano.alto);
    const tipo: TipoImagenSalida = archivo.type === "image/jpeg" ? "image/jpeg" : "image/png";
    return { url: await leerComoDataUrl(await codificar(lienzo, tipo, CALIDAD_REDUCIDA)), tamano };
  } finally {
    mapa.close();
  }
}
