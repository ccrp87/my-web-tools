import type { NombreIconoVideo } from "../components/IconoVideo";
import type { EstadoEdicion } from "../components/useEdicion";
import type { Rango } from "../components/useRango";
import type { Edicion, IdCambio, Tramo } from "../lib/edicion";

export type IdHerramienta = "recortar" | "velocidad" | "efectos" | "girar" | "audio" | "subtitulos" | "unir" | "pistas" | "capas";

/** Datos fijos de una herramienta: cómo se presenta y qué cambio de la edición controla. */
export interface DatosHerramienta {
  id: IdHerramienta;
  etiqueta: string;
  icono: NombreIconoVideo;
  /** Tecla de atajo que activa la herramienta. */
  tecla: string;
  cambio: IdCambio;
}

/** Lo que recibe el panel de ajustes de cada herramienta. */
export interface ContextoHerramienta {
  estado: EstadoEdicion;
  rango: Rango;
  duracion: number;
  /** Posición actual del cabezal en segundos (leer solo en eventos, no al renderizar). */
  leerCabezal: () => number;
  /** Quita del resultado la selección marcada (I/O), o `null` si no hay selección. */
  eliminarSeleccion: (() => void) | null;
  /**
   * Aplica a la edición un cambio hecho con la selección marcada (I/O) y vuelve
   * al video entero, en un solo paso del historial; `null` si no hay selección.
   */
  usarSeleccion: ((crear: (seleccion: Tramo, edicion: Edicion) => Partial<Edicion>, tipo: string) => void) | null;
  /** Mueve el cabezal a un segundo del video abierto. */
  buscar: (segundos: number) => void;
  /** Capa superpuesta elegida (en el panel, la vista previa o la línea de tiempo), o `null`. */
  capaActiva: number | null;
  elegirCapa: (id: number | null) => void;
}
