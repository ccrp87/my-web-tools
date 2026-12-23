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
