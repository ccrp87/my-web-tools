/** Formatos de salida que ofrecen las herramientas de video. */

export interface FormatoAudio {
  id: string;
  etiqueta: string;
  extension: string;
  tipoMime: string;
  codec: string;
  admiteBitrate: boolean;
}

export const FORMATOS_AUDIO: readonly FormatoAudio[] = [
  { id: "mp3", etiqueta: "MP3", extension: "mp3", tipoMime: "audio/mpeg", codec: "libmp3lame", admiteBitrate: true },
  { id: "wav", etiqueta: "WAV", extension: "wav", tipoMime: "audio/wav", codec: "pcm_s16le", admiteBitrate: false },
  { id: "m4a", etiqueta: "M4A", extension: "m4a", tipoMime: "audio/mp4", codec: "aac", admiteBitrate: true },
  { id: "ogg", etiqueta: "OGG", extension: "ogg", tipoMime: "audio/ogg", codec: "libvorbis", admiteBitrate: true },
];

export const BITRATES_AUDIO_KBPS: readonly number[] = [128, 192, 256, 320];

export interface FormatoVideo {
  id: string;
  etiqueta: string;
  extension: string;
  tipoMime: string;
  codecVideo: string;
  codecAudio: string;
  argumentosExtra: readonly string[];
}

export const FORMATOS_VIDEO: readonly FormatoVideo[] = [
  {
    id: "mp4",
    etiqueta: "MP4",
    extension: "mp4",
    tipoMime: "video/mp4",
    codecVideo: "libx264",
    codecAudio: "aac",
    argumentosExtra: ["-preset", "ultrafast"],
  },
  {
    id: "webm",
    etiqueta: "WEBM",
    extension: "webm",
    tipoMime: "video/webm",
    codecVideo: "libvpx",
    codecAudio: "libvorbis",
    argumentosExtra: ["-deadline", "realtime", "-cpu-used", "5"],
  },
  {
    id: "mov",
    etiqueta: "MOV",
    extension: "mov",
    tipoMime: "video/quicktime",
    codecVideo: "libx264",
    codecAudio: "aac",
    argumentosExtra: ["-preset", "ultrafast"],
  },
  {
    id: "avi",
    etiqueta: "AVI",
    extension: "avi",
    tipoMime: "video/x-msvideo",
    codecVideo: "mpeg4",
    codecAudio: "libmp3lame",
    argumentosExtra: [],
  },
];

/** Busca un formato por id; lanza si no existe (los ids salen de las mismas listas). */
export function buscarFormato<T extends { id: string }>(lista: readonly T[], id: string): T {
  const encontrado: T | undefined = lista.find((formato: T): boolean => formato.id === id);
  if (!encontrado) {
    throw new Error(`Formato desconocido: ${id}`);
  }
  return encontrado;
}

/** Tipo MIME de video según la extensión del archivo (para recortes sin recodificar). */
export function tipoMimeVideoPorExtension(extension: string): string {
  const tipos: Readonly<Record<string, string>> = {
    mp4: "video/mp4",
    mov: "video/quicktime",
    webm: "video/webm",
    mkv: "video/x-matroska",
    avi: "video/x-msvideo",
  };
  return tipos[extension] ?? "video/mp4";
}
