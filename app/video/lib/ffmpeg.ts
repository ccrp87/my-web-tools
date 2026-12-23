import { getFileExtension } from "./archivos";

const FFMPEG_CORE_VERSION: string = "0.12.10";
const FFMPEG_CORE_BASE_URL: string = `https://cdn.jsdelivr.net/npm/@ffmpeg/core@${FFMPEG_CORE_VERSION}/dist/umd`;

export interface FFmpegLoadProgress {
  file: string;
  percentage: number;
}

export interface FFmpegExecProgress {
  ratio: number;
}

type LoadProgressCallback = (progress: FFmpegLoadProgress) => void;

interface FFmpegInstance {
  loaded: boolean;
  on(
    event: "progress",
    callback: (event: { progress: number }) => void,
  ): void;
  on(event: "log", callback: (event: { message: string }) => void): void;
  off(
    event: "progress",
    callback: (event: { progress: number }) => void,
  ): void;
  off(event: "log", callback: (event: { message: string }) => void): void;
  load(config: { coreURL: string; wasmURL: string }): Promise<boolean>;
  exec(args: string[]): Promise<number>;
  writeFile(path: string, data: Uint8Array): Promise<boolean>;
  readFile(path: string): Promise<Uint8Array | string>;
  deleteFile(path: string): Promise<boolean>;
}

let ffmpegPromise: Promise<FFmpegInstance> | null = null;

// @ffmpeg/util's toBlobURL/downloadWithProgress compares received bytes
// against the Content-Length header and throws if they don't match. CDNs
// often serve these files transport-compressed, so fetch() delivers more
// (decompressed) bytes than that header promises — which both breaks its
// progress math and makes it throw. This is a tolerant replacement: it
// reports progress as bytes actually received and never treats a
// received/total mismatch as an error.
async function fetchAsBlobURL(
  url: string,
  mimeType: string,
  onChunk?: (received: number, total: number) => void,
): Promise<string> {
  const response: Response = await fetch(url);
  const total: number = Number(response.headers.get("Content-Length") ?? 0);
  const reader = response.body?.getReader();

  if (!reader) {
    const buffer: ArrayBuffer = await response.arrayBuffer();
    return URL.createObjectURL(new Blob([buffer], { type: mimeType }));
  }

  // The stream's chunks are backed by regular ArrayBuffers (not shared);
  // the cast just satisfies BlobPart's stricter generic.
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received: number = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    if (value) {
      chunks.push(value as Uint8Array<ArrayBuffer>);
      received += value.length;
      onChunk?.(received, total);
    }
  }

  return URL.createObjectURL(new Blob(chunks, { type: mimeType }));
}

async function createFFmpeg(
  onLoadProgress: LoadProgressCallback,
): Promise<FFmpegInstance> {
  const { FFmpeg } = await import("@ffmpeg/ffmpeg");

  const ffmpeg = new FFmpeg() as unknown as FFmpegInstance;

  const coreURL: string = await fetchAsBlobURL(
    `${FFMPEG_CORE_BASE_URL}/ffmpeg-core.js`,
    "text/javascript",
  );
  const wasmURL: string = await fetchAsBlobURL(
    `${FFMPEG_CORE_BASE_URL}/ffmpeg-core.wasm`,
    "application/wasm",
    (received, total) => {
      onLoadProgress({
        file: "ffmpeg-core.wasm",
        percentage:
          total > 0 ? Math.min(100, Math.round((received / total) * 100)) : 0,
      });
    },
  );

  await ffmpeg.load({ coreURL, wasmURL });
  return ffmpeg;
}

export function getFFmpeg(
  onLoadProgress: LoadProgressCallback,
): Promise<FFmpegInstance> {
  if (!ffmpegPromise) {
    ffmpegPromise = createFFmpeg(onLoadProgress);
  }
  return ffmpegPromise;
}

export type { FFmpegInstance };

/**
 * Construye los argumentos de FFmpeg a partir de las rutas virtuales de
 * entrada y salida; `adicionales` son las rutas de `TrabajoFfmpeg.adicionales`.
 */
export type ConstructorArgumentos = (entrada: string, salida: string, adicionales: readonly string[]) => string[];

export interface TrabajoFfmpeg {
  archivo: File;
  /** Otros archivos de entrada (clips para unir, subtítulos…), en orden. */
  adicionales?: readonly File[];
  /** Extensión del archivo de salida, sin punto. */
  extensionSalida: string;
  tipoMime: string;
  argumentos: ConstructorArgumentos;
}

/** Motivos de fallo reconocibles en el registro de FFmpeg. */
export type CausaFfmpeg = "av1" | "sin-audio" | "memoria";

const PATRONES_CAUSA: readonly { causa: CausaFfmpeg; patron: RegExp }[] = [
  { causa: "av1", patron: /\[av1 @|codec av1|libdav1d/i },
  { causa: "sin-audio", patron: /matches no streams|does not contain any stream/i },
  { causa: "memoria", patron: /Cannot enlarge memory|out of memory|\bOOM\b/i },
];

/** Reconoce en una línea del registro un motivo de fallo conocido. */
export function diagnosticarLinea(linea: string): CausaFfmpeg | null {
  return PATRONES_CAUSA.find(({ patron }): boolean => patron.test(linea))?.causa ?? null;
}

/** Fallo de FFmpeg con las últimas líneas de su registro y las causas reconocidas. */
export class ErrorFfmpeg extends Error {
  readonly causas: ReadonlySet<CausaFfmpeg>;

  constructor(codigo: number, registro: readonly string[], causas: ReadonlySet<CausaFfmpeg>) {
    super(`ffmpeg terminó con código ${codigo}:\n${registro.join("\n")}`);
    this.name = "ErrorFfmpeg";
    this.causas = causas;
  }
}

const MENSAJES_CAUSA: Readonly<Record<CausaFfmpeg, string>> = {
  av1: "El video usa el códec AV1, que el motor del navegador no puede leer. Conviértelo antes con otra app o grábalo de nuevo.",
  "sin-audio": "El video no tiene pista de audio. En Audio, elige «Quitar» o usa otro archivo.",
  memoria: "El navegador se quedó sin memoria. Prueba con un video más corto o de menor resolución.",
};

/** Mensaje para el usuario según la causa reconocida del fallo, o `null` si no se reconoce. */
export function explicarError(causa: unknown): string | null {
  if (!(causa instanceof ErrorFfmpeg)) {
    return null;
  }
  const conocida: CausaFfmpeg | undefined = PATRONES_CAUSA.map(({ causa: id }) => id).find((id: CausaFfmpeg): boolean =>
    causa.causas.has(id),
  );
  return conocida ? MENSAJES_CAUSA[conocida] : null;
}

const LINEAS_REGISTRO: number = 15;

/**
 * Escribe los archivos en el sistema virtual de FFmpeg, ejecuta el comando y
 * devuelve la salida como Blob. Limpia siempre los archivos temporales.
 */
export async function ejecutarFfmpeg(ffmpeg: FFmpegInstance, trabajo: TrabajoFfmpeg): Promise<Blob> {
  const { fetchFile } = await import("@ffmpeg/util");
  const extensionEntrada: string = getFileExtension(trabajo.archivo.name) || "mp4";
  const entrada: string = `entrada.${extensionEntrada}`;
  const salida: string = `salida.${trabajo.extensionSalida}`;
  const adicionales: readonly File[] = trabajo.adicionales ?? [];
  const rutasAdicionales: string[] = adicionales.map(
    (archivo: File, indice: number): string => `adicional${indice}.${getFileExtension(archivo.name) || "bin"}`,
  );

  // Últimas líneas del registro de FFmpeg (para la consola) y causas reconocidas en todo él.
  const registro: string[] = [];
  const causas: Set<CausaFfmpeg> = new Set<CausaFfmpeg>();
  const alRegistrar = ({ message }: { message: string }): void => {
    registro.push(message);
    if (registro.length > LINEAS_REGISTRO) {
      registro.shift();
    }
    const causa: CausaFfmpeg | null = diagnosticarLinea(message);
    if (causa) {
      causas.add(causa);
    }
  };

  const temporales: string[] = [entrada, ...rutasAdicionales, salida];
  ffmpeg.on("log", alRegistrar);
  try {
    await ffmpeg.writeFile(entrada, await fetchFile(trabajo.archivo));
    for (const [indice, archivo] of adicionales.entries()) {
      await ffmpeg.writeFile(rutasAdicionales[indice], await fetchFile(archivo));
    }
    const codigo: number = await ffmpeg.exec(trabajo.argumentos(entrada, salida, rutasAdicionales));
    if (codigo !== 0) {
      throw new ErrorFfmpeg(codigo, registro, causas);
    }
    const datos: Uint8Array | string = await ffmpeg.readFile(salida);
    // readFile usa un ArrayBuffer normal, no compartido; el cast solo satisface el genérico de BlobPart.
    const bytes = (typeof datos === "string" ? new TextEncoder().encode(datos) : datos) as Uint8Array<ArrayBuffer>;
    return new Blob([bytes], { type: trabajo.tipoMime });
  } finally {
    ffmpeg.off("log", alRegistrar);
    for (const ruta of temporales) {
      await ffmpeg.deleteFile(ruta).catch((): void => {});
    }
  }
}
