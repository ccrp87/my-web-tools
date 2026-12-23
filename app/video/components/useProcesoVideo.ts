"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { formatFileSize, isLargeVideo } from "../lib/archivos";
import { explicarError, getFFmpeg } from "../lib/ffmpeg";
import type { FFmpegInstance, FFmpegLoadProgress } from "../lib/ffmpeg";

export type EstadoProceso = "vacio" | "listo" | "procesando" | "hecho" | "error";

export interface ResultadoVideo {
  blob: Blob;
  nombre: string;
}

/** Resultado listo para mostrar: incluye una URL de objeto que el hook libera. */
export interface ResultadoListo extends ResultadoVideo {
  url: string;
}

/** Lo que recibe cada herramienta para generar su resultado. */
export interface ContextoProceso {
  archivo: File;
  /** Elemento <video> de la vista previa (p. ej. para capturar un fotograma). */
  video: HTMLVideoElement | null;
  /** Carga FFmpeg (una sola vez) y conecta su progreso a la barra de la herramienta. */
  obtenerFfmpeg: () => Promise<FFmpegInstance>;
}

export type ProcesadorVideo = (contexto: ContextoProceso) => Promise<ResultadoVideo>;

export interface ProcesoVideo {
  archivo: File | null;
  url: string | null;
  duracion: number;
  estado: EstadoProceso;
  /** Progreso de la operación (0–1) o `null` si no se conoce. */
  progreso: number | null;
  /** Porcentaje de descarga de FFmpeg mientras carga, o `null`. */
  cargaFfmpeg: number | null;
  resultado: ResultadoListo | null;
  error: string | null;
  aviso: string | null;
  /** Abre un video y devuelve su URL de objeto, que identifica la sesión de edición. */
  cargar: (archivo: File) => string;
  rechazar: (mensaje: string) => void;
  fijarDuracion: (duracion: number) => void;
  /** Descarta el resultado cuando cambian los ajustes. */
  invalidar: () => void;
  limpiar: () => void;
  procesar: (procesador: ProcesadorVideo, mensajeError: string) => Promise<void>;
}

interface OpcionesProceso {
  /** Precarga FFmpeg al elegir el video para que el primer proceso arranque antes. */
  usaFfmpeg: boolean;
  /** <video> de la vista previa, que se entrega a cada procesador. */
  videoRef: RefObject<HTMLVideoElement | null>;
}

/** Estado común de las herramientas de video: un archivo, su vista previa y un resultado. */
export function useProcesoVideo({ usaFfmpeg, videoRef }: OpcionesProceso): ProcesoVideo {
  const [archivo, setArchivo] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [duracion, setDuracion] = useState<number>(0);
  const [estado, setEstado] = useState<EstadoProceso>("vacio");
  const [progreso, setProgreso] = useState<number | null>(null);
  const [cargaFfmpeg, setCargaFfmpeg] = useState<number | null>(null);
  const [resultado, setResultado] = useState<ResultadoListo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const refUrl = useRef<string | null>(null);
  const refUrlResultado = useRef<string | null>(null);

  useEffect(() => {
    return (): void => {
      if (refUrl.current) {
        URL.revokeObjectURL(refUrl.current);
      }
      if (refUrlResultado.current) {
        URL.revokeObjectURL(refUrlResultado.current);
      }
    };
  }, []);

  const soltarResultado = useCallback((): void => {
    if (refUrlResultado.current) {
      URL.revokeObjectURL(refUrlResultado.current);
      refUrlResultado.current = null;
    }
    setResultado(null);
  }, []);

  const cargarFfmpeg = useCallback((): Promise<FFmpegInstance> => {
    return getFFmpeg((avance: FFmpegLoadProgress): void => setCargaFfmpeg(avance.percentage)).finally((): void =>
      setCargaFfmpeg(null),
    );
  }, []);

  const soltarUrl = useCallback((): void => {
    if (refUrl.current) {
      URL.revokeObjectURL(refUrl.current);
      refUrl.current = null;
    }
  }, []);

  const limpiar = useCallback((): void => {
    soltarUrl();
    setArchivo(null);
    setUrl(null);
    setDuracion(0);
    setEstado("vacio");
    setProgreso(null);
    soltarResultado();
    setError(null);
    setAviso(null);
  }, [soltarUrl, soltarResultado]);

  const cargar = useCallback(
    (nuevo: File): string => {
      limpiar();
      const nuevaUrl: string = URL.createObjectURL(nuevo);
      refUrl.current = nuevaUrl;
      setArchivo(nuevo);
      setUrl(nuevaUrl);
      setEstado("listo");
      setAviso(
        isLargeVideo(nuevo.size)
          ? `El video pesa ${formatFileSize(nuevo.size)}. El proceso puede tardar o agotar la memoria del navegador.`
          : null,
      );
      if (usaFfmpeg) {
        cargarFfmpeg().catch((causa: unknown): void => {
          console.error("[video] no se pudo precargar FFmpeg", causa);
        });
      }
      return nuevaUrl;
    },
    [limpiar, usaFfmpeg, cargarFfmpeg],
  );

  const rechazar = useCallback((mensaje: string): void => {
    setError(mensaje);
  }, []);

  const invalidar = useCallback((): void => {
    soltarResultado();
    setProgreso(null);
    setEstado((actual: EstadoProceso): EstadoProceso => (actual === "vacio" ? actual : "listo"));
  }, [soltarResultado]);

  const procesar = useCallback(
    async (procesador: ProcesadorVideo, mensajeError: string): Promise<void> => {
      if (!archivo) {
        return;
      }
      setEstado("procesando");
      setError(null);
      soltarResultado();
      setProgreso(null);

      let instancia: FFmpegInstance | null = null;
      const alProgreso = ({ progress }: { progress: number }): void => {
        setProgreso(Math.min(1, Math.max(0, progress)));
      };
      const obtenerFfmpeg = async (): Promise<FFmpegInstance> => {
        instancia = await cargarFfmpeg();
        instancia.on("progress", alProgreso);
        setProgreso(0);
        return instancia;
      };

      try {
        const generado: ResultadoVideo = await procesador({ archivo, video: videoRef.current, obtenerFfmpeg });
        const urlResultado: string = URL.createObjectURL(generado.blob);
        refUrlResultado.current = urlResultado;
        setResultado({ ...generado, url: urlResultado });
        setEstado("hecho");
      } catch (causa: unknown) {
        console.error("[video] falló el proceso", causa);
        setError(explicarError(causa) ?? mensajeError);
        setEstado("error");
      } finally {
        (instancia as FFmpegInstance | null)?.off("progress", alProgreso);
      }
    },
    [archivo, cargarFfmpeg, soltarResultado, videoRef],
  );

  return {
    archivo,
    url,
    duracion,
    estado,
    progreso,
    cargaFfmpeg,
    resultado,
    error,
    aviso,
    cargar,
    rechazar,
    fijarDuracion: setDuracion,
    invalidar,
    limpiar,
    procesar,
  };
}
