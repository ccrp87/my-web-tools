"use client";

import { volumenesRelativos } from "../lib/efectos";
import { useState } from "react";
import { buildOutputFileName, formatearTiempoPreciso, getFileExtension } from "../lib/archivos";
import { par } from "../lib/argumentos";
import { cajaArchivo, intervaloEnResultado, marcoGirado } from "../lib/capas";
import type { CapaColocada } from "../lib/capas";
import type { CajaPx } from "../lib/anotaciones";
import { colocarPistas, duracionFinal, duracionesClips, piezasEdicion, segundoEnResultado, soloTramo } from "../lib/edicion";
import type { Edicion, Tramo } from "../lib/edicion";
import { argumentosExportacion, datosContenedor } from "../lib/exportacion";
import type {
  CalidadExportacion,
  ContenedorVideo,
  PlanExportacion,
  ResolucionExportacion,
  SalidaExportacion,
} from "../lib/exportacion";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import { buscarFormato, FORMATOS_AUDIO, tipoMimeVideoPorExtension } from "../lib/formatos";
import type { FormatoAudio } from "../lib/formatos";
import { capturarFotograma, nombreFotograma } from "../lib/fotograma";
import type { TipoFotograma } from "../lib/fotograma";
import { ajustarSubtitulos, escribirSrt } from "../lib/subtitulos";
import type { Cue } from "../lib/subtitulos";
import { mapearSubtitulos } from "../lib/piezas";
import { renderizarAnotacion, renderizarImagen, renderizarTexto } from "../lib/renderCapas";
import type { ImagenRenderizada } from "../lib/renderCapas";
import type { Pieza } from "../lib/piezas";
import type { Dimensiones } from "./useTransporte";
import type { ContextoProceso, ProcesadorVideo, ResultadoVideo } from "./useProcesoVideo";

export type TipoExportacion = "video" | "gif" | "audio" | "imagen";

/** Un GIF largo pesa decenas de MB y agota la memoria de FFmpeg.wasm. */
export const DURACION_MAXIMA_GIF_SEGUNDOS: number = 30;

/** Tamaño para encajar clips si aún no se conocen las dimensiones del video principal. */
const TAMANO_POR_DEFECTO: Dimensiones = { ancho: 1280, alto: 720 };

export interface OpcionesExportacion {
  tipo: TipoExportacion;
  contenedor: ContenedorVideo;
  calidad: CalidadExportacion;
  resolucion: ResolucionExportacion;
  /** Corte sin recodificar; solo se usa si la edición es únicamente un tramo. */
  copiaRapida: boolean;
  fps: number;
  /** Ancho máximo del GIF, o `null` para el original. */
  anchoGif: number | null;
  idFormatoAudio: string;
  bitrateKbps: number;
  tipoImagen: TipoFotograma;
}

const OPCIONES_INICIALES: OpcionesExportacion = {
  tipo: "video",
  contenedor: "mp4",
  calidad: "media",
  resolucion: "original",
  copiaRapida: false,
  fps: 15,
  anchoGif: 480,
  idFormatoAudio: "mp3",
  bitrateKbps: 192,
  tipoImagen: "image/png",
};

export interface Exportacion {
  opciones: OpcionesExportacion;
  cambiar: (parcial: Partial<OpcionesExportacion>) => void;
  /** Se puede ofrecer el corte rápido (solo hay un tramo marcado). */
  admiteCopiaRapida: boolean;
  motivoBloqueo: string | null;
  /** Aclaración sobre lo que se exportará, o `null`. */
  nota: string | null;
  /** Texto del botón: «Exportar MP4». */
  accion: string;
  procesador: ProcesadorVideo;
}

/** Capas listas para FFmpeg: sus archivos (PNG o video) y dónde y cuándo se superponen. */
interface CapasPreparadas {
  archivos: File[];
  colocadas: CapaColocada[];
}

/**
 * Renderiza el texto y las imágenes como PNG del tamaño final y calcula la
 * caja y el intervalo de cada capa en el resultado. Omite las que no llegan a
 * verse (caen en partes eliminadas o fuera del tramo) y los textos vacíos.
 */
async function prepararCapas(edicion: Edicion, tramo: Tramo, base: Dimensiones): Promise<CapasPreparadas> {
  // Con clips el principal se encaja a un tamaño par; sin ellos conserva el suyo.
  const ancho: number = edicion.clips.length > 0 ? par(base.ancho) : base.ancho;
  const alto: number = edicion.clips.length > 0 ? par(base.alto) : base.alto;
  const marco: { ancho: number; alto: number } = marcoGirado(ancho, alto, edicion.rotacion);
  const aResultado = (segundo: number): number => segundoEnResultado(tramo, edicion, segundo);
  const preparadas: CapasPreparadas = { archivos: [], colocadas: [] };
  for (const [indice, capa] of edicion.capas.entries()) {
    const intervalo: { inicio: number; fin: number } | null = intervaloEnResultado(capa, aResultado);
    if (!intervalo || (capa.tipo === "texto" && capa.texto.trim() === "")) {
      continue;
    }
    const nombre: string = `capa${indice}.png`;
    if (capa.tipo === "texto") {
      const imagen: ImagenRenderizada = await renderizarTexto(capa, marco.alto, nombre);
      preparadas.archivos.push(imagen.archivo);
      preparadas.colocadas.push({
        tipo: "imagen",
        ...intervalo,
        x: Math.round(capa.x * marco.ancho),
        y: Math.round(capa.y * marco.alto),
        ancho: imagen.ancho,
        alto: imagen.alto,
      });
      continue;
    }
    if (capa.tipo === "forma" || capa.tipo === "trazo") {
      const anotacion: { archivo: File; caja: CajaPx } = await renderizarAnotacion(capa, marco, nombre);
      preparadas.archivos.push(anotacion.archivo);
      preparadas.colocadas.push({ tipo: "imagen", ...intervalo, ...anotacion.caja });
      continue;
    }
    const caja: ReturnType<typeof cajaArchivo> = cajaArchivo(capa, marco);
    preparadas.archivos.push(capa.tipo === "imagen" ? await renderizarImagen(capa.archivo, caja.ancho, caja.alto, nombre) : capa.archivo);
    preparadas.colocadas.push({ tipo: capa.tipo, ...intervalo, ...caja });
  }
  return preparadas;
}

interface ParametrosExportacion {
  edicion: Edicion;
  /** Tramo marcado, o `null` si se conserva el video entero. */
  tramo: Tramo | null;
  /** Tramo efectivo (el video entero si no hay marcado), para calcular duraciones. */
  tramoEfectivo: Tramo;
  tramoValido: boolean;
  dimensiones: Dimensiones | null;
  /** Se llama tras cada cambio de opciones (descarta el resultado anterior). */
  alCambiar: () => void;
}

function etiquetaFormato(opciones: OpcionesExportacion, copia: boolean, nombreArchivo: string | null): string {
  if (copia) {
    return (getFileExtension(nombreArchivo ?? "") || "video").toUpperCase();
  }
  switch (opciones.tipo) {
    case "video":
      return datosContenedor(opciones.contenedor).etiqueta;
    case "gif":
      return "GIF";
    case "audio":
      return buscarFormato(FORMATOS_AUDIO, opciones.idFormatoAudio).etiqueta;
    case "imagen":
      return opciones.tipoImagen === "image/png" ? "PNG" : "JPG";
  }
}

/** Opciones de la sección «Exportar» y el procesador que aplica toda la edición en un solo paso. */
export function useExportacion(
  { edicion, tramo, tramoEfectivo, tramoValido, dimensiones, alCambiar }: ParametrosExportacion,
  nombreArchivo: string | null,
): Exportacion {
  const [opciones, setOpciones] = useState<OpcionesExportacion>(OPCIONES_INICIALES);
  const admiteCopiaRapida: boolean = opciones.tipo === "video" && tramo !== null && soloTramo(edicion);
  const copia: boolean = admiteCopiaRapida && opciones.copiaRapida;
  const duracion: number = duracionFinal(tramoEfectivo, edicion);

  const cambiar = (parcial: Partial<OpcionesExportacion>): void => {
    setOpciones((actuales: OpcionesExportacion): OpcionesExportacion => ({ ...actuales, ...parcial }));
    alCambiar();
  };

  let motivoBloqueo: string | null = null;
  if (!tramoValido) {
    motivoBloqueo = "El tramo está vacío: la salida debe quedar después de la entrada.";
  } else if (duracion <= 0) {
    motivoBloqueo = "No queda nada que exportar: se eliminó todo el tramo. Recupera alguna parte en Recortar (R).";
  } else if (opciones.tipo === "gif" && duracion > DURACION_MAXIMA_GIF_SEGUNDOS) {
    motivoBloqueo = `Un GIF puede durar como máximo ${DURACION_MAXIMA_GIF_SEGUNDOS} s y ahora dura ${formatearTiempoPreciso(duracion)}. Acorta el tramo en Recortar o sube la velocidad.`;
  } else if (opciones.tipo === "audio" && !edicion.conAudio && edicion.pistasAudio.length === 0) {
    motivoBloqueo = "Quitaste el audio. Para exportarlo, elige «Mantener» en Audio (A).";
  }

  let nota: string | null = null;
  if (copia) {
    nota = "Corta en el fotograma clave más cercano sin recodificar: es casi instantáneo, pero el inicio puede adelantarse un poco.";
  } else if (opciones.tipo === "video" && edicion.subtitulos && datosContenedor(opciones.contenedor).codecSubtitulos === null) {
    nota = "AVI no admite pistas de subtítulos: se exportará sin ellas.";
  } else if (opciones.tipo === "gif") {
    nota = "El GIF se repite en bucle y no lleva audio ni subtítulos.";
  } else if (opciones.tipo === "imagen") {
    nota = "Captura el fotograma del cabezal con el giro y los volteos aplicados.";
  }

  const salida = (): SalidaExportacion => {
    if (copia) {
      return { tipo: "copia" };
    }
    switch (opciones.tipo) {
      case "gif":
        return { tipo: "gif", fps: opciones.fps, ancho: opciones.anchoGif };
      case "audio":
        return { tipo: "audio", formato: buscarFormato(FORMATOS_AUDIO, opciones.idFormatoAudio), bitrateKbps: opciones.bitrateKbps };
      default:
        return { tipo: "video", contenedor: opciones.contenedor, calidad: opciones.calidad, resolucion: opciones.resolucion };
    }
  };

  const procesador = async ({ archivo, video, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    if (opciones.tipo === "imagen") {
      if (!video) {
        throw new Error("No hay vista previa del video.");
      }
      const blob: Blob = await capturarFotograma(video, opciones.tipoImagen, edicion);
      return { blob, nombre: nombreFotograma(archivo.name, video.currentTime, opciones.tipoImagen) };
    }

    const destino: SalidaExportacion = salida();
    const conSubtitulos: boolean =
      destino.tipo === "video" && edicion.subtitulos !== null && datosContenedor(destino.contenedor).codecSubtitulos !== null;
    // Orden de los archivos adicionales: clips, pistas de audio, capas y subtítulos.
    const adicionales: File[] = [
      ...edicion.clips.map((clip): File => clip.archivo),
      ...(destino.tipo === "gif" ? [] : edicion.pistasAudio.map((pista): File => pista.archivo)),
    ];
    // Las capas se superponen en el video y el GIF; el audio las ignora.
    const capas: CapasPreparadas =
      destino.tipo === "audio" ? { archivos: [], colocadas: [] } : await prepararCapas(edicion, tramoEfectivo, dimensiones ?? TAMANO_POR_DEFECTO);
    adicionales.push(...capas.archivos);
    const piezas: Pieza[] = piezasEdicion(tramoEfectivo, edicion);
    if (conSubtitulos && edicion.subtitulos) {
      // Al tiempo del tramo, luego a las piezas (cortes y clips) y por último a la velocidad.
      const delTramo: Cue[] = ajustarSubtitulos(edicion.subtitulos.cues, tramoEfectivo.inicio, tramoEfectivo.fin, 1);
      const cues: Cue[] = mapearSubtitulos(delTramo, piezas, duracionesClips(edicion)).map(
        (cue: Cue): Cue => ({ ...cue, inicio: cue.inicio / edicion.velocidad, fin: cue.fin / edicion.velocidad }),
      );
      adicionales.push(new File([escribirSrt(cues)], "subtitulos.srt", { type: "text/plain" }));
    }

    const plan: PlanExportacion = {
      tramo,
      velocidad: edicion.velocidad,
      rotacion: edicion.rotacion,
      voltearHorizontal: edicion.voltearHorizontal,
      voltearVertical: edicion.voltearVertical,
      conAudio: edicion.conAudio,
      volumen: edicion.volumen,
      clips: edicion.clips.length,
      piezas,
      pistas: destino.tipo === "gif" ? [] : colocarPistas(tramoEfectivo, edicion),
      volumenesTramo: volumenesRelativos(edicion.efectosTramo, tramoEfectivo.inicio),
      capas: capas.colocadas,
      duracion,
      tamano: dimensiones ?? TAMANO_POR_DEFECTO,
      idiomaSubtitulos: conSubtitulos && edicion.subtitulos ? edicion.subtitulos.idioma : null,
      salida: destino,
    };

    let extension: string;
    let tipoMime: string;
    if (destino.tipo === "copia") {
      extension = getFileExtension(archivo.name) || "mp4";
      tipoMime = tipoMimeVideoPorExtension(extension);
    } else if (destino.tipo === "gif") {
      extension = "gif";
      tipoMime = "image/gif";
    } else if (destino.tipo === "audio") {
      const formato: FormatoAudio = destino.formato;
      extension = formato.extension;
      tipoMime = formato.tipoMime;
    } else {
      extension = destino.contenedor;
      tipoMime = datosContenedor(destino.contenedor).tipoMime;
    }

    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      adicionales,
      extensionSalida: extension,
      tipoMime,
      argumentos: (entrada: string, salidaRuta: string, rutas: readonly string[]): string[] =>
        argumentosExportacion(entrada, rutas, salidaRuta, plan),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, destino.tipo === "audio" ? "audio" : "editado", extension) };
  };

  return {
    opciones,
    cambiar,
    admiteCopiaRapida,
    motivoBloqueo,
    nota,
    accion: `Exportar ${etiquetaFormato(opciones, copia, nombreArchivo)}`,
    procesador,
  };
}
