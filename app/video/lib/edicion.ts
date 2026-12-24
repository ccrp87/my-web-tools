import { formatearTiempoPreciso } from "./archivos";
import type { Capa } from "./capas";
import type { Rotacion } from "./argumentos";
import { textoEfecto, velocidadesRelativas } from "./efectos";
import type { EfectoTramo } from "./efectos";
import { aplicarVelocidades, duracionPieza, ordenPiezas, segundoEnPrincipal, tiempoEnResultado } from "./piezas";
import type { Pieza } from "./piezas";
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
  /** Segundo del video abierto donde se inserta, o `null` para ponerlo al final. */
  posicion: number | null;
}

/** Pista de audio añadida (música, voz) que suena sobre el resultado. */
export interface PistaAudio {
  id: number;
  archivo: File;
  /** Duración en segundos, o `null` mientras se lee. */
  duracion: number | null;
  /** Segundo del video abierto donde empieza a sonar. */
  posicion: number;
  /** Volumen relativo: 1 = original. */
  volumen: number;
  /** Baja el audio original mientras suena la pista. */
  atenuarOriginal: boolean;
  /** Segundo del archivo de audio desde el que suena. */
  recorteInicio: number;
  /** Segundo del archivo de audio hasta el que suena, o `null` hasta el final. */
  recorteFin: number | null;
}

/** Cambio de colocación o recorte de una pista (desde la línea de tiempo). */
export type AjustePista = Partial<Pick<PistaAudio, "posicion" | "recorteInicio" | "recorteFin">>;

/** Rellena los campos que faltan en pistas guardadas por versiones anteriores. */
export function completarPista(pista: PistaAudio): PistaAudio {
  return { ...pista, recorteInicio: pista.recorteInicio ?? 0, recorteFin: pista.recorteFin ?? null };
}

/** Segundos que suena la pista (la parte elegida del archivo), o `null` si aún no se conoce. */
export function largoPista(pista: PistaAudio): number | null {
  const fin: number | null = pista.recorteFin ?? pista.duracion;
  return fin === null ? null : Math.max(0, fin - pista.recorteInicio);
}

/** Volumen al que queda el audio original mientras suena una pista que lo atenúa. */
export const VOLUMEN_ATENUADO: number = 0.3;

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
  /** Clips insertados en el video abierto (o al final). */
  clips: readonly ClipUnido[];
  /** Partes del video abierto que se quitan, en segundos del original. */
  eliminados: readonly Tramo[];
  /** Pistas de audio añadidas sobre el resultado. */
  pistasAudio: readonly PistaAudio[];
  /** Partes del video abierto con su propia velocidad o volumen. */
  efectosTramo: readonly EfectoTramo[];
  /** Texto, imágenes y videos superpuestos; las últimas quedan encima. */
  capas: readonly Capa[];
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
  eliminados: [],
  pistasAudio: [],
  efectosTramo: [],
  capas: [],
};

/** Completa una edición guardada por una versión anterior con los campos que falten. */
export function completarEdicion(parcial: Partial<Edicion>): Edicion {
  return {
    ...EDICION_INICIAL,
    ...parcial,
    clips: (parcial.clips ?? []).map((clip: ClipUnido): ClipUnido => ({ ...clip, posicion: clip.posicion ?? null })),
    eliminados: parcial.eliminados ?? [],
    pistasAudio: (parcial.pistasAudio ?? []).map(completarPista),
    efectosTramo: parcial.efectosTramo ?? [],
    capas: parcial.capas ?? [],
  };
}

export type IdCambio = "tramo" | "eliminados" | "efectos" | "velocidad" | "giro" | "audio" | "pistas" | "subtitulos" | "clips" | "capas";

export interface Cambio {
  id: IdCambio;
  texto: string;
}

/**
 * Orden del resultado: trozos del tramo conservado (sin las partes eliminadas)
 * y clips insertados; los trozos se parten donde un efecto cambia la velocidad.
 */
export function piezasEdicion(tramo: Tramo, edicion: Edicion): Pieza[] {
  const relativo = (segundo: number): number => segundo - tramo.inicio;
  const piezas: Pieza[] = ordenPiezas(
    Math.max(0, tramo.fin - tramo.inicio),
    edicion.clips.map((clip: ClipUnido): number | null => (clip.posicion === null ? null : relativo(clip.posicion))),
    edicion.eliminados.map((parte: Tramo) => ({ desde: relativo(parte.inicio), hasta: relativo(parte.fin) })),
  );
  return aplicarVelocidades(piezas, velocidadesRelativas(edicion.efectosTramo, tramo.inicio));
}

/** Duración de cada clip en el orden de la edición (0 mientras no se conoce). */
export function duracionesClips(edicion: Edicion): number[] {
  return edicion.clips.map((clip: ClipUnido): number => clip.duracion ?? 0);
}

/** Duración del video exportado: piezas del principal y clips, divididas por la velocidad. */
export function duracionFinal(tramo: Tramo, edicion: Edicion): number {
  const duraciones: number[] = duracionesClips(edicion);
  const total: number = piezasEdicion(tramo, edicion).reduce(
    (suma: number, pieza: Pieza): number => suma + duracionPieza(pieza, duraciones),
    0,
  );
  return total / edicion.velocidad;
}

/** Segundo del resultado exportado (ya con la velocidad) en el que cae el segundo `posicion` del video abierto. */
export function segundoEnResultado(tramo: Tramo, edicion: Edicion, posicion: number): number {
  const relativo: number = posicion - tramo.inicio;
  return tiempoEnResultado(piezasEdicion(tramo, edicion), duracionesClips(edicion), relativo) / edicion.velocidad;
}

/**
 * Segundo del video abierto que se ve en el segundo `salida` del resultado
 * exportado (ya con la velocidad). Inverso de `segundoEnResultado`.
 */
export function segundoDesdeResultado(tramo: Tramo, edicion: Edicion, salida: number): number {
  return tramo.inicio + segundoEnPrincipal(piezasEdicion(tramo, edicion), duracionesClips(edicion), salida * edicion.velocidad);
}

/**
 * Segundo del video abierto en que deja de sonar la pista (para dibujarla en
 * la línea de tiempo), o `null` si aún no se conoce su duración.
 */
export function finPistaEnVideo(tramo: Tramo, edicion: Edicion, pista: PistaAudio): number | null {
  const largo: number | null = largoPista(pista);
  if (largo === null) {
    return null;
  }
  return segundoDesdeResultado(tramo, edicion, segundoEnResultado(tramo, edicion, pista.posicion) + largo);
}

/** Pista de audio colocada en el tiempo del resultado. */
export interface PistaColocada {
  /** Segundo del resultado en que empieza a sonar. */
  inicio: number;
  /** Segundo del archivo de audio desde el que suena. */
  desde: number;
  /** Segundo del archivo hasta el que suena, o `null` hasta el final. */
  hasta: number | null;
  /** Segundos que suena, o `null` si aún no se conoce. */
  duracion: number | null;
  volumen: number;
  atenuarOriginal: boolean;
}

export function colocarPistas(tramo: Tramo, edicion: Edicion): PistaColocada[] {
  return edicion.pistasAudio.map(
    (pista: PistaAudio): PistaColocada => ({
      inicio: segundoEnResultado(tramo, edicion, pista.posicion),
      desde: pista.recorteInicio,
      hasta: pista.recorteFin,
      duracion: largoPista(pista),
      volumen: pista.volumen,
      atenuarOriginal: pista.atenuarOriginal,
    }),
  );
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
  if (edicion.eliminados.length > 0) {
    const cantidad: number = edicion.eliminados.length;
    cambios.push({ id: "eliminados", texto: `${cantidad} ${cantidad === 1 ? "parte eliminada" : "partes eliminadas"}` });
  }
  if (edicion.efectosTramo.length > 0) {
    const cantidad: number = edicion.efectosTramo.length;
    const texto: string =
      cantidad === 1 ? `Tramo ${textoEfecto(edicion.efectosTramo[0])}` : `${cantidad} tramos con velocidad o volumen propios`;
    cambios.push({ id: "efectos", texto });
  }
  if (edicion.clips.length > 0) {
    const cantidad: number = edicion.clips.length;
    cambios.push({ id: "clips", texto: `${cantidad} ${cantidad === 1 ? "clip insertado" : "clips insertados"}` });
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
  if (edicion.pistasAudio.length > 0) {
    const cantidad: number = edicion.pistasAudio.length;
    cambios.push({ id: "pistas", texto: `${cantidad} ${cantidad === 1 ? "pista de audio" : "pistas de audio"}` });
  }
  if (edicion.capas.length > 0) {
    const cantidad: number = edicion.capas.length;
    cambios.push({ id: "capas", texto: `${cantidad} ${cantidad === 1 ? "capa superpuesta" : "capas superpuestas"}` });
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
    case "pistas":
      return { ...edicion, pistasAudio: EDICION_INICIAL.pistasAudio };
    case "clips":
      return { ...edicion, clips: EDICION_INICIAL.clips };
    case "eliminados":
      return { ...edicion, eliminados: EDICION_INICIAL.eliminados };
    case "efectos":
      return { ...edicion, efectosTramo: EDICION_INICIAL.efectosTramo };
    case "capas":
      return { ...edicion, capas: EDICION_INICIAL.capas };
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
