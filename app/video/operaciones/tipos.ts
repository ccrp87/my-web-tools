import type { ReactNode } from "react";
import type { NombreIconoVideo } from "../components/IconoVideo";
import type { ProcesadorVideo, ProcesoVideo } from "../components/useProcesoVideo";
import type { Rango } from "../components/useRango";

export type IdOperacion = "recortar" | "comprimir" | "gif" | "fotograma" | "audio" | "convertir" | "velocidad" | "transformar" | "unir" | "subtitulos";

/** Datos fijos de una operación: cómo se presenta en la interfaz. */
export interface DatosOperacion {
  id: IdOperacion;
  etiqueta: string;
  icono: NombreIconoVideo;
  accion: string;
  accionEnCurso: string;
  mensajeError: string;
  /** Muestra el selector de tramo bajo la vista previa. */
  usaRango: boolean;
  /** Tecla de atajo que activa la operación. */
  tecla: string;
}

/** Estado compartido que reciben los hooks de cada operación. */
export interface ContextoOperacion {
  proceso: ProcesoVideo;
  rango: Rango;
  /** Posición actual del cabezal en segundos (leer solo en eventos, no al renderizar). */
  leerCabezal: () => number;
}

/** Lo que aporta cada operación según sus ajustes actuales. */
export interface ConfiguracionOperacion {
  ajustes: ReactNode;
  procesador: ProcesadorVideo;
  motivoBloqueo: string | null;
}
