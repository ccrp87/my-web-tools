import type { GruposMenu, OpcionMenu } from "../../imagen/components/MenuContextual";
import type { Tramo } from "./edicion";
import type { EfectoTramo } from "./efectos";

/**
 * Menú contextual del editor de video: qué opciones ofrece según lo que hay
 * bajo el cursor (una parte borrada, un clip, una pista, una capa o un punto de
 * la línea de tiempo). Sin React ni DOM, para poder probarlo.
 */

/** Elemento bajo el cursor, leído del atributo `data-menu-video` («tipo:número»). */
export type ObjetivoMenu =
  | { tipo: "eliminado"; indice: number }
  | { tipo: "clip"; id: number }
  | { tipo: "pista"; id: number }
  | { tipo: "capa"; id: number };

export type IdAccionVideo =
  | "recuperar"
  | "quitarEfecto"
  | "ajustarClip"
  | "quitarClip"
  | "ajustarPista"
  | "quitarPista"
  | "editarCapa"
  | "quitarCapa"
  | "entrada"
  | "salida"
  | "borrarSeleccion"
  | "efectoSeleccion"
  | "quitarSeleccion"
  | "insertarClip"
  | "insertarPista"
  | "reproducir";

/** Lo que el menú necesita saber del editor en el momento del clic derecho. */
export interface SituacionMenu {
  objetivo: ObjetivoMenu | null;
  /** Segundo bajo el cursor en la línea de tiempo, o `null` fuera de ella (se usa el cabezal). */
  segundos: number | null;
  /** Hay un tramo marcado con I/O que no cubre todo el video. */
  haySeleccion: boolean;
  /** Tramo con velocidad o volumen propios bajo el cursor, si lo hay. */
  efecto: EfectoTramo | null;
  reproduciendo: boolean;
  /** Exportando: solo se deja reproducir. */
  ocupado: boolean;
}

const TIPOS_OBJETIVO: readonly ObjetivoMenu["tipo"][] = ["eliminado", "clip", "pista", "capa"];

/** Interpreta «tipo:número»; `null` si no es un objetivo conocido. */
export function leerObjetivo(valor: string | null | undefined): ObjetivoMenu | null {
  const coincidencia: RegExpMatchArray | null = /^([a-z]+):(\d+)$/.exec(valor ?? "");
  if (!coincidencia) {
    return null;
  }
  const tipo: string = coincidencia[1];
  const numero: number = Number(coincidencia[2]);
  if (!TIPOS_OBJETIVO.includes(tipo as ObjetivoMenu["tipo"])) {
    return null;
  }
  return tipo === "eliminado" ? { tipo: "eliminado", indice: numero } : ({ tipo, id: numero } as ObjetivoMenu);
}

/** Segundo del video en la posición `clientX` de una franja que abarca todo el video. */
export function segundoEnFranja(clientX: number, izquierda: number, ancho: number, duracion: number): number {
  if (ancho <= 0 || duracion <= 0) {
    return 0;
  }
  return Math.min(duracion, Math.max(0, ((clientX - izquierda) / ancho) * duracion));
}

/** Tramo con efecto que contiene `segundos` (el último añadido si se solapan). */
export function efectoEn(efectos: readonly EfectoTramo[], segundos: number | null): EfectoTramo | null {
  if (segundos === null) {
    return null;
  }
  const encontrados: EfectoTramo[] = efectos.filter((efecto: EfectoTramo): boolean => segundos >= efecto.inicio && segundos < efecto.fin);
  return encontrados.at(-1) ?? null;
}

/** Parte borrada que contiene `segundos`, por si el clic cae en ella sin tocar su elemento. */
export function eliminadoEn(eliminados: readonly Tramo[], segundos: number | null): number | null {
  if (segundos === null) {
    return null;
  }
  const indice: number = eliminados.findIndex((parte: Tramo): boolean => segundos >= parte.inicio && segundos < parte.fin);
  return indice === -1 ? null : indice;
}

function opcionesObjetivo(objetivo: ObjetivoMenu | null, ocupado: boolean): OpcionMenu<IdAccionVideo>[] {
  if (!objetivo) {
    return [];
  }
  switch (objetivo.tipo) {
    case "eliminado":
      return [{ id: "recuperar", etiqueta: "Recuperar esta parte", deshabilitada: ocupado }];
    case "clip":
      return [
        { id: "ajustarClip", etiqueta: "Ajustar los clips…", deshabilitada: ocupado },
        { id: "quitarClip", etiqueta: "Quitar este clip", deshabilitada: ocupado, peligrosa: true },
      ];
    case "pista":
      return [
        { id: "ajustarPista", etiqueta: "Ajustar la pista…", deshabilitada: ocupado },
        { id: "quitarPista", etiqueta: "Quitar esta pista", deshabilitada: ocupado, peligrosa: true },
      ];
    case "capa":
      return [
        { id: "editarCapa", etiqueta: "Editar la capa…", deshabilitada: ocupado },
        { id: "quitarCapa", etiqueta: "Quitar esta capa", atajo: "Supr", deshabilitada: ocupado, peligrosa: true },
      ];
  }
}

/** Grupos de opciones del menú para la situación dada; entre grupo y grupo va una línea. */
export function gruposMenuVideo(situacion: SituacionMenu): GruposMenu<IdAccionVideo> {
  const { objetivo, segundos, haySeleccion, efecto, reproduciendo, ocupado } = situacion;
  const lugar: string = segundos === null ? "en el cabezal" : "aquí";
  const delObjetivo: OpcionMenu<IdAccionVideo>[] = opcionesObjetivo(objetivo, ocupado);
  if (efecto) {
    delObjetivo.push({ id: "quitarEfecto", etiqueta: "Quitar la velocidad y el volumen de este tramo", deshabilitada: ocupado });
  }
  const seleccion: OpcionMenu<IdAccionVideo>[] = [
    { id: "entrada", etiqueta: `Marcar la entrada ${lugar}`, atajo: "I", deshabilitada: ocupado },
    { id: "salida", etiqueta: `Marcar la salida ${lugar}`, atajo: "O", deshabilitada: ocupado },
  ];
  if (haySeleccion) {
    seleccion.push(
      { id: "efectoSeleccion", etiqueta: "Velocidad y volumen de la selección…", deshabilitada: ocupado },
      { id: "quitarSeleccion", etiqueta: "Quitar la selección", deshabilitada: ocupado },
      { id: "borrarSeleccion", etiqueta: "Borrar la selección", atajo: "Supr", deshabilitada: ocupado, peligrosa: true },
    );
  }
  const insertar: OpcionMenu<IdAccionVideo>[] = [
    { id: "insertarClip", etiqueta: `Insertar un clip ${lugar}…`, deshabilitada: ocupado },
    { id: "insertarPista", etiqueta: `Insertar una pista de audio ${lugar}…`, deshabilitada: ocupado },
  ];
  const reproducir: OpcionMenu<IdAccionVideo>[] = [{ id: "reproducir", etiqueta: reproduciendo ? "Pausar" : "Reproducir", atajo: "Espacio" }];
  return [delObjetivo, seleccion, insertar, reproducir];
}
