import { formatearTiempoPreciso } from "./archivos";
import type { Rotacion } from "./argumentos";
import type { Cue } from "./subtitulos";

/**
 * Lista de cambios acumulados sobre el video abierto. Ninguna herramienta
 * genera un archivo por su cuenta: todas modifican esta edición, la vista
 * previa la muestra en vivo y «Exportar» la aplica en un solo paso.
 */

export interface Tramo {
  inicio: number;
  fin: number;
}

/** Mueve el tramo entero para que empiece en `nuevoInicio`, sin cambiar su duración ni salirse del video. */
export function desplazarTramo(tramo: Tramo, nuevoInicio: number, duracion: number): Tramo {
  const largo: number = Math.max(0, tramo.fin - tramo.inicio);
  const inicio: number = Math.min(Math.max(0, duracion - largo), Math.max(0, nuevoInicio));
  return { inicio, fin: inicio + largo };
}

export interface ClipUnido {
  id: number;
  archivo: File;
  /** Duración en segundos, o `null` mientras se lee. */
  duracion: number | null;
}

export interface SubtitulosEdicion {
  nombre: string;
  cues: readonly Cue[];
  /** Código ISO 639-2 del idioma de la pista (p. ej. "spa"). */
  idioma: string;
}

export interface Edicion {
  /** Multiplicador de velocidad: 2 = el doble de rápido. */
  velocidad: number;
  /** Giro horario; los volteos se aplican después del giro. */
  rotacion: Rotacion;
  voltearHorizontal: boolean;
  voltearVertical: boolean;
  conAudio: boolean;
  /** Volumen relativo: 1 = original. */
  volumen: number;
  subtitulos: SubtitulosEdicion | null;
  /** Clips que se reproducen después del video abierto. */
  clips: readonly ClipUnido[];
}

export const EDICION_INICIAL: Edicion = {
  velocidad: 1,
  rotacion: 0,
  voltearHorizontal: false,
  voltearVertical: false,
  conAudio: true,
  volumen: 1,
  subtitulos: null,
  clips: [],
};

export type IdCambio = "tramo" | "velocidad" | "giro" | "audio" | "subtitulos" | "clips";

export interface Cambio {
  id: IdCambio;
  texto: string;
}

/** Duración del video exportado: tramo y clips, divididos por la velocidad. */
export function duracionFinal(tramo: Tramo, edicion: Edicion): number {
  const clips: number = edicion.clips.reduce((suma: number, clip: ClipUnido): number => suma + (clip.duracion ?? 0), 0);
  return (Math.max(0, tramo.fin - tramo.inicio) + clips) / edicion.velocidad;
}

function textoGiro(edicion: Edicion): string | null {
  const partes: string[] = [];
  if (edicion.rotacion !== 0) {
    partes.push(`Girado ${edicion.rotacion}°`);
  }
  if (edicion.voltearHorizontal) {
    partes.push("volteo horizontal");
  }
  if (edicion.voltearVertical) {
    partes.push("volteo vertical");
  }
  if (partes.length === 0) {
    return null;
  }
  const texto: string = partes.join(" · ");
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

/** Cambios activos, en el orden en que se aplican; `tramo` es `null` si se conserva el video entero. */
export function resumenCambios(tramo: Tramo | null, edicion: Edicion): Cambio[] {
  const cambios: Cambio[] = [];
  if (tramo) {
    cambios.push({ id: "tramo", texto: `Tramo ${formatearTiempoPreciso(tramo.inicio)} – ${formatearTiempoPreciso(tramo.fin)}` });
  }
  if (edicion.clips.length > 0) {
    const cantidad: number = edicion.clips.length;
    cambios.push({ id: "clips", texto: `${cantidad} ${cantidad === 1 ? "clip unido" : "clips unidos"} al final` });
  }
  if (edicion.velocidad !== 1) {
    cambios.push({ id: "velocidad", texto: `Velocidad ${String(edicion.velocidad).replace(".", ",")}×` });
  }
  const giro: string | null = textoGiro(edicion);
  if (giro) {
    cambios.push({ id: "giro", texto: giro });
  }
  if (!edicion.conAudio) {
    cambios.push({ id: "audio", texto: "Sin audio" });
  } else if (edicion.volumen !== 1) {
    cambios.push({ id: "audio", texto: `Volumen ${Math.round(edicion.volumen * 100)} %` });
  }
  if (edicion.subtitulos) {
    cambios.push({ id: "subtitulos", texto: `Subtítulos: ${edicion.subtitulos.nombre}` });
  }
  return cambios;
}

/** Deshace un cambio (salvo el tramo, que vive en la línea de tiempo). */
export function restablecerCambio(edicion: Edicion, id: Exclude<IdCambio, "tramo">): Edicion {
  switch (id) {
    case "velocidad":
      return { ...edicion, velocidad: EDICION_INICIAL.velocidad };
    case "giro":
      return {
        ...edicion,
        rotacion: EDICION_INICIAL.rotacion,
        voltearHorizontal: EDICION_INICIAL.voltearHorizontal,
        voltearVertical: EDICION_INICIAL.voltearVertical,
      };
    case "audio":
      return { ...edicion, conAudio: EDICION_INICIAL.conAudio, volumen: EDICION_INICIAL.volumen };
    case "subtitulos":
      return { ...edicion, subtitulos: EDICION_INICIAL.subtitulos };
    case "clips":
      return { ...edicion, clips: EDICION_INICIAL.clips };
  }
}

/** Indica si solo se ha marcado un tramo (entonces se puede cortar sin recodificar). */
export function soloTramo(edicion: Edicion): boolean {
  return resumenCambios(null, edicion).length === 0;
}

/** Transformación CSS equivalente al giro y los volteos (los volteos, en pantalla, tras girar). */
export function transformacionCss(edicion: Edicion): string | undefined {
  const sx: number = edicion.voltearHorizontal ? -1 : 1;
  const sy: number = edicion.voltearVertical ? -1 : 1;
  if (edicion.rotacion === 0 && sx === 1 && sy === 1) {
    return undefined;
  }
  return `scale(${sx}, ${sy}) rotate(${edicion.rotacion}deg)`;
}
