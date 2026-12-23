/**
 * Subtítulos como lista de intervalos de texto. Se leen de SRT o VTT y se
 * reescriben ya ajustados al tramo y la velocidad de la edición, así la pista
 * exportada y la vista previa quedan sincronizadas con el video final.
 */

export interface Cue {
  inicio: number;
  fin: number;
  texto: string;
}

export const EXTENSIONES_SUBTITULOS: readonly string[] = ["srt", "vtt"];

const PATRON_TIEMPO: RegExp = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
const PATRON_LINEA_TIEMPO: RegExp = /^\s*(\S+)\s+-->\s+(\S+)/;

/** "00:01:02,500", "01:02.500" → segundos, o `null` si no es un tiempo. */
export function leerTiempoSubtitulo(texto: string): number | null {
  const partes: RegExpExecArray | null = PATRON_TIEMPO.exec(texto);
  if (!partes) {
    return null;
  }
  const horas: number = Number(partes[1] ?? 0);
  const minutos: number = Number(partes[2]);
  const segundos: number = Number(partes[3]);
  const milesimas: number = Number(partes[4].padEnd(3, "0"));
  return horas * 3600 + minutos * 60 + segundos + milesimas / 1000;
}

/** Lee un archivo SRT o VTT; ignora cabeceras, numeración y bloques sin tiempo. */
export function leerSubtitulos(contenido: string): Cue[] {
  const bloques: string[] = contenido.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const bloque of bloques) {
    const lineas: string[] = bloque.split("\n");
    const indiceTiempo: number = lineas.findIndex((linea: string): boolean => PATRON_LINEA_TIEMPO.test(linea));
    if (indiceTiempo < 0) {
      continue;
    }
    const tiempos: RegExpExecArray | null = PATRON_LINEA_TIEMPO.exec(lineas[indiceTiempo]);
    const inicio: number | null = tiempos ? leerTiempoSubtitulo(tiempos[1]) : null;
    const fin: number | null = tiempos ? leerTiempoSubtitulo(tiempos[2]) : null;
    const texto: string = lineas
      .slice(indiceTiempo + 1)
      .join("\n")
      .trim();
    if (inicio !== null && fin !== null && fin > inicio && texto !== "") {
      cues.push({ inicio, fin, texto });
    }
  }
  return cues;
}

/**
 * Lleva los subtítulos al tiempo del video exportado: conserva solo los que
 * caen en [inicio, fin], los desplaza al cero y los divide por la velocidad.
 */
export function ajustarSubtitulos(cues: readonly Cue[], inicio: number, fin: number, velocidad: number): Cue[] {
  return cues
    .filter((cue: Cue): boolean => cue.fin > inicio && cue.inicio < fin)
    .map(
      (cue: Cue): Cue => ({
        inicio: (Math.max(cue.inicio, inicio) - inicio) / velocidad,
        fin: (Math.min(cue.fin, fin) - inicio) / velocidad,
        texto: cue.texto,
      }),
    );
}

function formatearTiempo(segundos: number, separador: "," | "."): string {
  const milesimasTotales: number = Math.round(Math.max(0, segundos) * 1000);
  const horas: number = Math.floor(milesimasTotales / 3_600_000);
  const minutos: number = Math.floor(milesimasTotales / 60_000) % 60;
  const segs: number = Math.floor(milesimasTotales / 1000) % 60;
  const milesimas: number = milesimasTotales % 1000;
  const dos = (valor: number): string => valor.toString().padStart(2, "0");
  return `${dos(horas)}:${dos(minutos)}:${dos(segs)}${separador}${milesimas.toString().padStart(3, "0")}`;
}

export function escribirSrt(cues: readonly Cue[]): string {
  return cues
    .map(
      (cue: Cue, indice: number): string =>
        `${indice + 1}\n${formatearTiempo(cue.inicio, ",")} --> ${formatearTiempo(cue.fin, ",")}\n${cue.texto}\n`,
    )
    .join("\n");
}

export function escribirVtt(cues: readonly Cue[]): string {
  const cuerpo: string = cues
    .map((cue: Cue): string => `${formatearTiempo(cue.inicio, ".")} --> ${formatearTiempo(cue.fin, ".")}\n${cue.texto}\n`)
    .join("\n");
  return `WEBVTT\n\n${cuerpo}`;
}
