import type { FormatoAudio, FormatoVideo } from "./formatos";

/**
 * Constructores puros de los argumentos de FFmpeg de cada herramienta.
 * Las comas dentro de expresiones de filtros van escapadas (`\,`) para que
 * FFmpeg no las tome como separadores de la cadena de filtros.
 */

function segundos(valor: number): string {
  return Math.max(0, valor).toFixed(3);
}

// ---------- Recortar ----------

export type PrecisionRecorte = "exacto" | "rapido";

export interface OpcionesRecorte {
  inicio: number;
  fin: number;
  precision: PrecisionRecorte;
}

/** "exacto" recodifica a MP4 y corta en el fotograma pedido; "rapido" copia los flujos y corta en keyframes. */
export function argumentosRecorte(entrada: string, salida: string, opciones: OpcionesRecorte): string[] {
  const rango: string[] = ["-ss", segundos(opciones.inicio), "-i", entrada, "-t", segundos(opciones.fin - opciones.inicio)];
  if (opciones.precision === "rapido") {
    return [...rango, "-c", "copy", "-avoid_negative_ts", "make_zero", salida];
  }
  return [...rango, "-c:v", "libx264", "-preset", "ultrafast", "-c:a", "aac", "-movflags", "+faststart", salida];
}

// ---------- Comprimir ----------

export type CalidadCompresion = "alta" | "media" | "baja";
/** Alto máximo en píxeles, o "original" para no escalar. */
export type ResolucionCompresion = "original" | "1080" | "720" | "480";

export const CRF_POR_CALIDAD: Readonly<Record<CalidadCompresion, number>> = {
  alta: 23,
  media: 28,
  baja: 33,
};

export interface OpcionesCompresion {
  calidad: CalidadCompresion;
  resolucion: ResolucionCompresion;
  conAudio: boolean;
}

/** H.264 con CRF; solo reduce la resolución (nunca amplía) y mantiene el ancho par. */
export function argumentosCompresion(entrada: string, salida: string, opciones: OpcionesCompresion): string[] {
  const argumentos: string[] = ["-i", entrada];
  if (opciones.resolucion !== "original") {
    argumentos.push("-vf", `scale=-2:min(${opciones.resolucion}\\,ih)`);
  }
  argumentos.push("-c:v", "libx264", "-preset", "veryfast", "-crf", String(CRF_POR_CALIDAD[opciones.calidad]));
  if (opciones.conAudio) {
    argumentos.push("-c:a", "aac", "-b:a", "128k");
  } else {
    argumentos.push("-an");
  }
  argumentos.push("-movflags", "+faststart", salida);
  return argumentos;
}

// ---------- GIF ----------

export interface OpcionesGif {
  inicio: number;
  fin: number;
  fps: number;
  /** Ancho máximo en píxeles, o `null` para conservar el original. */
  ancho: number | null;
}

/** GIF de una sola pasada con paleta propia (palettegen + paletteuse) para colores fieles. */
export function argumentosGif(entrada: string, salida: string, opciones: OpcionesGif): string[] {
  const escala: string = opciones.ancho === null ? "" : `,scale=min(${opciones.ancho}\\,iw):-1:flags=lanczos`;
  const filtro: string = `fps=${opciones.fps}${escala},split[a][b];[a]palettegen[p];[b][p]paletteuse=dither=bayer`;
  return [
    "-ss",
    segundos(opciones.inicio),
    "-t",
    segundos(opciones.fin - opciones.inicio),
    "-i",
    entrada,
    "-vf",
    filtro,
    "-loop",
    "0",
    salida,
  ];
}

// ---------- Extraer audio ----------

export function argumentosAudio(entrada: string, salida: string, formato: FormatoAudio, bitrateKbps: number): string[] {
  const argumentos: string[] = ["-i", entrada, "-vn", "-c:a", formato.codec];
  if (formato.admiteBitrate) {
    argumentos.push("-b:a", `${bitrateKbps}k`);
  }
  argumentos.push(salida);
  return argumentos;
}

// ---------- Convertir ----------

export function argumentosConversion(entrada: string, salida: string, formato: FormatoVideo): string[] {
  return ["-i", entrada, "-c:v", formato.codecVideo, ...formato.argumentosExtra, "-c:a", formato.codecAudio, salida];
}

// ---------- Salida MP4 común ----------

/** Códecs de un MP4 compatible (H.264 + AAC) para las operaciones que recodifican. */
const SALIDA_MP4: readonly string[] = [
  "-c:v",
  "libx264",
  "-preset",
  "ultrafast",
  "-pix_fmt",
  "yuv420p",
  "-c:a",
  "aac",
  "-b:a",
  "128k",
  "-movflags",
  "+faststart",
];

// ---------- Velocidad ----------

export const VELOCIDAD_MINIMA: number = 0.25;
export const VELOCIDAD_MAXIMA: number = 4;

export interface OpcionesVelocidad {
  /** Multiplicador de velocidad: 2 = el doble de rápido. */
  factor: number;
  conAudio: boolean;
}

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

/** Acelera o ralentiza el video (setpts) y, si se conserva, el audio (atempo, sin cambiar el tono). */
export function argumentosVelocidad(entrada: string, salida: string, opciones: OpcionesVelocidad): string[] {
  const factor: number = Math.min(VELOCIDAD_MAXIMA, Math.max(VELOCIDAD_MINIMA, opciones.factor));
  const argumentos: string[] = ["-i", entrada, "-filter:v", `setpts=PTS/${factor}`];
  if (opciones.conAudio) {
    argumentos.push("-filter:a", cadenaAtempo(factor));
  } else {
    argumentos.push("-an");
  }
  return [...argumentos, ...SALIDA_MP4, salida];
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

export function argumentosTransformacion(entrada: string, salida: string, opciones: OpcionesTransformacion): string[] {
  const filtro: string | null = filtroTransformacion(opciones);
  const argumentos: string[] = ["-i", entrada];
  if (filtro !== null) {
    argumentos.push("-vf", filtro);
  }
  return [...argumentos, ...SALIDA_MP4, salida];
}

// ---------- Unir ----------

export interface OpcionesUnion {
  /** Tamaño del video final; cada clip se encaja con bandas negras. */
  ancho: number;
  alto: number;
  conAudio: boolean;
}

/** Redondea hacia abajo a un número par (H.264 con yuv420p lo exige). */
export function par(valor: number): number {
  return Math.max(2, Math.floor(valor / 2) * 2);
}

/**
 * Concatena varios clips con el filtro `concat`, normalizando tamaño,
 * proporción de píxel, fotogramas por segundo y formato de audio.
 */
export function argumentosUnion(entradas: readonly string[], salida: string, opciones: OpcionesUnion): string[] {
  const ancho: number = par(opciones.ancho);
  const alto: number = par(opciones.alto);
  const filtros: string[] = [];
  const pares: string[] = [];
  entradas.forEach((_: string, indice: number): void => {
    filtros.push(
      `[${indice}:v]scale=${ancho}:${alto}:force_original_aspect_ratio=decrease,` +
        `pad=${ancho}:${alto}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p[v${indice}]`,
    );
    pares.push(`[v${indice}]`);
    if (opciones.conAudio) {
      filtros.push(`[${indice}:a]aresample=44100,aformat=channel_layouts=stereo[a${indice}]`);
      pares.push(`[a${indice}]`);
    }
  });
  const audio: number = opciones.conAudio ? 1 : 0;
  filtros.push(`${pares.join("")}concat=n=${entradas.length}:v=1:a=${audio}[v]${opciones.conAudio ? "[a]" : ""}`);
  const argumentos: string[] = entradas.flatMap((entrada: string): string[] => ["-i", entrada]);
  argumentos.push("-filter_complex", filtros.join(";"), "-map", "[v]");
  if (opciones.conAudio) {
    argumentos.push("-map", "[a]");
  }
  return [...argumentos, ...SALIDA_MP4, salida];
}

// ---------- Subtítulos ----------

export type ContenedorSubtitulos = "mkv" | "mp4";

export interface OpcionesSubtitulos {
  contenedor: ContenedorSubtitulos;
  /** Código ISO 639-2 del idioma de la pista (p. ej. "spa"). */
  idioma: string;
}

/**
 * Añade el archivo de subtítulos como pista seleccionable (no quemada).
 * MKV copia video y audio tal cual; MP4 recodifica a H.264 y usa `mov_text`.
 */
export function argumentosSubtitulos(
  entrada: string,
  subtitulos: string,
  salida: string,
  opciones: OpcionesSubtitulos,
): string[] {
  const argumentos: string[] = ["-i", entrada, "-i", subtitulos, "-map", "0:v", "-map", "0:a?", "-map", "1:0"];
  if (opciones.contenedor === "mkv") {
    argumentos.push("-c:v", "copy", "-c:a", "copy", "-c:s", "srt");
  } else {
    argumentos.push(...SALIDA_MP4, "-c:s", "mov_text");
  }
  return [...argumentos, "-metadata:s:s:0", `language=${opciones.idioma}`, salida];
}
