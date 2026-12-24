export const ACCEPTED_VIDEO_EXTENSIONS: readonly string[] = [
  ".mp4",
  ".mov",
  ".webm",
  ".avi",
  ".mkv",
];

export const LARGE_VIDEO_THRESHOLD_BYTES: number = 200 * 1024 * 1024;

export function isAcceptedVideoFile(file: File): boolean {
  if (file.type.startsWith("video/")) {
    return true;
  }
  const lowerCaseName: string = file.name.toLowerCase();
  return ACCEPTED_VIDEO_EXTENSIONS.some((extension) =>
    lowerCaseName.endsWith(extension),
  );
}

export function isLargeVideo(sizeBytes: number): boolean {
  return sizeBytes > LARGE_VIDEO_THRESHOLD_BYTES;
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

export function getFileExtension(fileName: string): string {
  const lastDotIndex: number = fileName.lastIndexOf(".");
  return lastDotIndex > 0 ? fileName.slice(lastDotIndex + 1).toLowerCase() : "";
}

export function formatTimestamp(seconds: number): string {
  const totalSeconds: number = Math.max(0, Math.round(seconds));
  const minutes: number = Math.floor(totalSeconds / 60);
  const remainingSeconds: number = totalSeconds % 60;
  return `${minutes}:${remainingSeconds.toString().padStart(2, "0")}`;
}

export function buildOutputFileName(
  originalName: string,
  operationSuffix: string,
  outputExtension: string,
): string {
  const lastDotIndex: number = originalName.lastIndexOf(".");
  const baseName: string =
    lastDotIndex > 0 ? originalName.slice(0, lastDotIndex) : originalName;
  return `${baseName}_${operationSuffix}.${outputExtension}`;
}

/** "m:ss.d": tiempo con décimas, para rangos y fotogramas. */
export function formatearTiempoPreciso(segundos: number): string {
  const decimas: number = Math.max(0, Math.round(segundos * 10));
  const minutos: number = Math.floor(decimas / 600);
  const resto: number = (decimas % 600) / 10;
  return `${minutos}:${resto.toFixed(1).padStart(4, "0")}`;
}

export const ACCEPT_VIDEO: string = `video/*,${ACCEPTED_VIDEO_EXTENSIONS.join(",")}`;
/** Extensiones de audio que se pueden añadir como pista. */
export const EXTENSIONES_AUDIO: readonly string[] = [".mp3", ".wav", ".m4a", ".aac", ".ogg", ".oga", ".opus", ".flac", ".weba"];
export const ACCEPT_AUDIO: string = `audio/*,${EXTENSIONES_AUDIO.join(",")}`;

/** Indica si el archivo es de audio (por tipo o por extensión). */
export function esArchivoAudio(archivo: File): boolean {
  return archivo.type.startsWith("audio/") || EXTENSIONES_AUDIO.includes(`.${getFileExtension(archivo.name)}`);
}

export const DESCRIPCION_FORMATOS_VIDEO: string = "MP4, MOV, WEBM, AVI o MKV";

/**
 * Lee un tiempo escrito por el usuario: segundos ("12.5" o "12,5") o
 * minutos y segundos ("1:02.5"). Devuelve `null` si no es válido.
 */
export function leerTiempo(texto: string): number | null {
  const limpio: string = texto.trim().replace(",", ".");
  const coincidencia: RegExpMatchArray | null = limpio.match(/^(?:(\d+):)?(\d+(?:\.\d+)?)$/);
  if (!coincidencia) {
    return null;
  }
  const minutos: number = coincidencia[1] ? Number(coincidencia[1]) : 0;
  const segundos: number = Number(coincidencia[2]);
  if (coincidencia[1] && segundos >= 60) {
    return null;
  }
  return minutos * 60 + segundos;
}
