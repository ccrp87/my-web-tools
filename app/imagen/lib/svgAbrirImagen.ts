import { esAceptadoParaConvertir, esHeic } from "./convertir";
import type { Tamano } from "./recorte";
import { esSvg, TIPO_SVG } from "./svg";
import { atributosDeImagen, leerImagenInsertable } from "./svgImagen";
import type { ImagenInsertable } from "./svgImagen";

/**
 * Abrir una imagen de mapa de bits (PNG, JPG, WEBP, GIF, BMP, AVIF, HEIC) como
 * documento del editor: un SVG del tamaño de la imagen con ella dentro como
 * `<image>`. A partir de ahí se edita como cualquier otro documento.
 */

/** Formatos que admite la ventana de inicio: SVG más los de mapa de bits. */
export const ACEPTA_DOCUMENTO: string = [TIPO_SVG, ".svg", "image/*", ".heic", ".heif"].join(",");
export const DESCRIPCION_FORMATOS_DOCUMENTO: string = "SVG, PNG, JPG, WEBP, GIF, BMP, AVIF o HEIC";

export function esDocumentoAbrible(archivo: File): boolean {
  return esSvg(archivo) || esAceptadoParaConvertir(archivo);
}

/** Nombre del documento: el del archivo con extensión `.svg`. */
export function nombreDocumentoDeImagen(nombreArchivo: string): string {
  const punto: number = nombreArchivo.lastIndexOf(".");
  const base: string = (punto >= 0 ? nombreArchivo.slice(0, punto) : nombreArchivo).trim();
  return `${base.length > 0 ? base : "imagen"}.svg`;
}

/** SVG del tamaño de la imagen con la imagen ocupándolo entero. */
export function documentoDeImagen(url: string, tamano: Tamano): string {
  const ancho: number = Math.max(1, Math.round(tamano.ancho));
  const alto: number = Math.max(1, Math.round(tamano.alto));
  const atributos: string = Object.entries(atributosDeImagen(url, { x: 0, y: 0, ancho, alto }))
    .map(([nombre, valor]: [string, string]) => `${nombre}="${valor.replace(/"/g, "&quot;")}"`)
    .join(" ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}" viewBox="0 0 ${ancho} ${alto}">\n  <image ${atributos}/>\n</svg>`;
}

// ── En el navegador ──────────────────────────────────────────────

/** HEIC solo lo decodifica Safari: en el resto se pasa a PNG con heic2any (carga diferida). */
async function blobLegible(archivo: File): Promise<Blob> {
  if (!esHeic(archivo)) {
    return archivo;
  }
  try {
    (await createImageBitmap(archivo)).close();
    return archivo;
  } catch {
    const { default: heic2any } = await import("heic2any");
    const convertido: Blob | Blob[] = await heic2any({ blob: archivo, toType: "image/png" });
    return Array.isArray(convertido) ? convertido[0] : convertido;
  }
}

/** Texto SVG del documento para la imagen (reducida si pasa de 2048 px). */
export async function abrirImagenComoDocumento(archivo: File): Promise<string> {
  const imagen: ImagenInsertable = await leerImagenInsertable(await blobLegible(archivo));
  return documentoDeImagen(imagen.url, imagen.tamano);
}
