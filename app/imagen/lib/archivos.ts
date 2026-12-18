export const ACCEPTED_IMAGE_TYPES: readonly string[] = [
  "image/jpeg",
  "image/png",
  "image/webp",
];

export const LARGE_FILE_THRESHOLD_BYTES: number = 10 * 1024 * 1024;

/** Tipos de salida que el navegador sabe codificar con `canvas.toBlob`. */
export type TipoImagenSalida = "image/jpeg" | "image/png" | "image/webp";

const EXTENSIONES: Readonly<Record<TipoImagenSalida, string>> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export function isAcceptedImageType(file: File): boolean {
  return ACCEPTED_IMAGE_TYPES.includes(file.type);
}

export function isLargeFile(file: File): boolean {
  return file.size > LARGE_FILE_THRESHOLD_BYTES;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  const kilobytes: number = bytes / 1024;
  if (kilobytes < 1024) {
    return `${kilobytes.toFixed(1)} KB`;
  }

  const megabytes: number = kilobytes / 1024;
  return `${megabytes.toFixed(1)} MB`;
}

function nombreBase(originalFileName: string): string {
  const lastDotIndex: number = originalFileName.lastIndexOf(".");
  return lastDotIndex > 0 ? originalFileName.slice(0, lastDotIndex) : originalFileName;
}

export function buildDownloadFileName(originalFileName: string): string {
  return `${nombreBase(originalFileName)}_sin_fondo.png`;
}

/** Normaliza un tipo MIME de entrada al tipo de salida equivalente (JPEG por defecto). */
export function tipoSalidaDe(tipoMime: string): TipoImagenSalida {
  return tipoMime === "image/png" || tipoMime === "image/webp" ? tipoMime : "image/jpeg";
}

export function extensionDeTipo(tipo: TipoImagenSalida): string {
  return EXTENSIONES[tipo];
}

/** "logo.svg" + "_recortada" + "svg" → "logo_recortada.svg". */
export function construirNombreConExtension(nombreOriginal: string, sufijo: string, extension: string): string {
  return `${nombreBase(nombreOriginal)}${sufijo}.${extension}`;
}

/** "foto.jpeg" + "_comprimida" + "image/webp" → "foto_comprimida.webp". */
export function construirNombreSalida(nombreOriginal: string, sufijo: string, tipo: TipoImagenSalida): string {
  return construirNombreConExtension(nombreOriginal, sufijo, extensionDeTipo(tipo));
}

/** Porcentaje entero de reducción de peso; 0 si el resultado no es más ligero. */
export function porcentajeAhorro(bytesAntes: number, bytesDespues: number): number {
  if (bytesAntes <= 0 || bytesDespues >= bytesAntes) {
    return 0;
  }
  return Math.round((1 - bytesDespues / bytesAntes) * 100);
}
