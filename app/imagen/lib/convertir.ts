import type { TipoImagenSalida } from "./archivos";

/** Formatos de entrada que acepta la herramienta de conversión. */
const TIPOS_ENTRADA: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/bmp",
  "image/avif",
  "image/heic",
  "image/heif",
];

const EXTENSIONES_ENTRADA: readonly string[] = ["jpg", "jpeg", "png", "webp", "gif", "bmp", "avif", "heic", "heif"];

export const ACCEPT_CONVERTIR: string = [...TIPOS_ENTRADA, ...EXTENSIONES_ENTRADA.map((ext: string) => `.${ext}`)].join(
  ",",
);

export const DESCRIPCION_FORMATOS_CONVERTIR: string = "JPG, PNG, WEBP, GIF, BMP, AVIF o HEIC";

export const OPCIONES_DESTINO: readonly { id: TipoImagenSalida; etiqueta: string }[] = [
  { id: "image/jpeg", etiqueta: "JPG" },
  { id: "image/png", etiqueta: "PNG" },
  { id: "image/webp", etiqueta: "WEBP" },
];

function extension(nombre: string): string {
  const punto: number = nombre.lastIndexOf(".");
  return punto >= 0 ? nombre.slice(punto + 1).toLowerCase() : "";
}

/** Acepta por tipo MIME o, si el navegador no lo informa (HEIC en Windows), por extensión. */
export function esAceptadoParaConvertir(archivo: { name: string; type: string }): boolean {
  return TIPOS_ENTRADA.includes(archivo.type) || EXTENSIONES_ENTRADA.includes(extension(archivo.name));
}

export function esHeic(archivo: { name: string; type: string }): boolean {
  return (
    archivo.type === "image/heic" ||
    archivo.type === "image/heif" ||
    ["heic", "heif"].includes(extension(archivo.name))
  );
}

/** Nombre corto del formato para mostrar: "image/jpeg" → "JPG", "foto.heic" → "HEIC". */
export function etiquetaFormato(archivo: { name: string; type: string }): string {
  if (esHeic(archivo)) {
    return "HEIC";
  }
  const subtipo: string = archivo.type.startsWith("image/") ? archivo.type.slice(6) : extension(archivo.name);
  return subtipo === "jpeg" ? "JPG" : subtipo.toUpperCase();
}

export function etiquetaDestino(tipo: TipoImagenSalida): string {
  return OPCIONES_DESTINO.find((opcion) => opcion.id === tipo)?.etiqueta ?? tipo;
}
