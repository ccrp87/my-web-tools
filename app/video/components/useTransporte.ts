"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject, SyntheticEvent } from "react";
import { PASO_FOTOGRAMA_SEGUNDOS } from "../lib/fotograma";

export interface Dimensiones {
  ancho: number;
  alto: number;
}

/** Manejadores que se conectan al <video> de la vista previa. */
export interface EventosVideo {
  onLoadedMetadata: (evento: SyntheticEvent<HTMLVideoElement>) => void;
  onTimeUpdate: (evento: SyntheticEvent<HTMLVideoElement>) => void;
  onPlay: () => void;
  onPause: () => void;
}

/** Parte del video a la que se limita la reproducción. */
export interface LimiteReproduccion {
  inicio: number;
  fin: number;
}

/** Parte saltada que contiene `segundo`, si la hay. */
function parteSaltada(saltos: readonly LimiteReproduccion[], segundo: number): LimiteReproduccion | undefined {
  return saltos.find((parte: LimiteReproduccion): boolean => segundo >= parte.inicio && segundo < parte.fin - 0.01);
}

/** Margen para considerar que el cabezal ya llegó a la salida del tramo. */
const MARGEN_FIN_SEGUNDOS: number = 0.05;

export interface Transporte {
  tiempo: number;
  reproduciendo: boolean;
  dimensiones: Dimensiones | null;
  eventos: EventosVideo;
  alternar: () => void;
  /** Avanza (+1) o retrocede (−1) un fotograma, pausando el video. */
  paso: (direccion: 1 | -1) => void;
  buscar: (segundos: number) => void;
  /** Reproduce desde `inicio` y pausa al llegar a `fin`. */
  verTramo: (inicio: number, fin: number) => void;
  /** Segundo actual leído del elemento (para eventos, no para pintar). */
  leerTiempo: () => number;
}

/**
 * Controles de reproducción de la vista previa: cabezal, play/pausa y fotograma
 * a fotograma. Con `limite`, reproducir empieza en la entrada si el cabezal
 * está fuera del tramo y se detiene justo en la salida. Las partes de `saltos`
 * (eliminadas de la edición) se saltan al reproducir.
 */
export function useTransporte(
  videoRef: RefObject<HTMLVideoElement | null>,
  fijarDuracion: (segundos: number) => void,
  limite: LimiteReproduccion | null,
  saltos: readonly LimiteReproduccion[] = [],
): Transporte {
  const [tiempo, setTiempo] = useState<number>(0);
  const [reproduciendo, setReproduciendo] = useState<boolean>(false);
  const [dimensiones, setDimensiones] = useState<Dimensiones | null>(null);
  const refFinTramo = useRef<number | null>(null);
  const refLimite = useRef<LimiteReproduccion | null>(limite);
  const refSaltos = useRef<readonly LimiteReproduccion[]>(saltos);

  useEffect(() => {
    refLimite.current = limite;
    refSaltos.current = saltos;
  }, [limite, saltos]);

  // timeupdate llega ~4 veces por segundo: se vigila la salida en cada cuadro para no pasarse.
  useEffect(() => {
    const video: HTMLVideoElement | null = videoRef.current;
    if (!reproduciendo || !video) {
      return;
    }
    let cuadro: number = 0;
    const vigilar = (): void => {
      const salto: LimiteReproduccion | undefined = parteSaltada(refSaltos.current, video.currentTime);
      if (salto) {
        video.currentTime = salto.fin;
      }
      const fin: number | null = refFinTramo.current ?? refLimite.current?.fin ?? null;
      if (fin !== null && video.currentTime >= fin) {
        refFinTramo.current = null;
        video.pause();
        video.currentTime = fin;
        setTiempo(fin);
        return;
      }
      setTiempo(video.currentTime);
      cuadro = requestAnimationFrame(vigilar);
    };
    cuadro = requestAnimationFrame(vigilar);
    return (): void => cancelAnimationFrame(cuadro);
  }, [reproduciendo, videoRef]);

  const onLoadedMetadata = useCallback(
    (evento: SyntheticEvent<HTMLVideoElement>): void => {
      const video: HTMLVideoElement = evento.currentTarget;
      setTiempo(0);
      setDimensiones(video.videoWidth > 0 ? { ancho: video.videoWidth, alto: video.videoHeight } : null);
      if (Number.isFinite(video.duration)) {
        fijarDuracion(video.duration);
        return;
      }
      // Chrome informa duración Infinity en algunos WebM de MediaRecorder hasta
      // que se fuerza un salto al final; entonces calcula la duración real.
      const alDescubrir = (): void => {
        video.removeEventListener("timeupdate", alDescubrir);
        if (Number.isFinite(video.duration)) {
          fijarDuracion(video.duration);
        }
        video.currentTime = 0;
      };
      video.addEventListener("timeupdate", alDescubrir);
      video.currentTime = Number.MAX_SAFE_INTEGER;
    },
    [fijarDuracion],
  );

  const onTimeUpdate = useCallback((evento: SyntheticEvent<HTMLVideoElement>): void => {
    const video: HTMLVideoElement = evento.currentTarget;
    const fin: number | null = refFinTramo.current;
    if (fin !== null && video.currentTime >= fin) {
      refFinTramo.current = null;
      video.pause();
    }
    setTiempo(video.currentTime);
  }, []);

  const onPlay = useCallback((): void => setReproduciendo(true), []);
  const onPause = useCallback((): void => setReproduciendo(false), []);

  const alternar = useCallback((): void => {
    const video: HTMLVideoElement | null = videoRef.current;
    if (!video) {
      return;
    }
    refFinTramo.current = null;
    if (video.paused) {
      const tramo: LimiteReproduccion | null = refLimite.current;
      if (tramo && (video.currentTime < tramo.inicio || video.currentTime >= tramo.fin - MARGEN_FIN_SEGUNDOS)) {
        video.currentTime = tramo.inicio;
      }
      const salto: LimiteReproduccion | undefined = parteSaltada(refSaltos.current, video.currentTime);
      if (salto) {
        video.currentTime = salto.fin;
      }
      void video.play();
    } else {
      video.pause();
    }
  }, [videoRef]);

  const buscar = useCallback(
    (segundos: number): void => {
      const video: HTMLVideoElement | null = videoRef.current;
      if (!video) {
        return;
      }
      const limite: number = Number.isFinite(video.duration) ? video.duration : segundos;
      video.currentTime = Math.min(limite, Math.max(0, segundos));
      setTiempo(video.currentTime);
    },
    [videoRef],
  );

  const paso = useCallback(
    (direccion: 1 | -1): void => {
      const video: HTMLVideoElement | null = videoRef.current;
      if (!video) {
        return;
      }
      video.pause();
      buscar(video.currentTime + direccion * PASO_FOTOGRAMA_SEGUNDOS);
    },
    [videoRef, buscar],
  );

  const verTramo = useCallback(
    (inicio: number, fin: number): void => {
      const video: HTMLVideoElement | null = videoRef.current;
      if (!video) {
        return;
      }
      video.currentTime = inicio;
      refFinTramo.current = fin;
      void video.play();
    },
    [videoRef],
  );

  const leerTiempo = useCallback((): number => videoRef.current?.currentTime ?? 0, [videoRef]);

  return {
    tiempo,
    reproduciendo,
    dimensiones,
    eventos: { onLoadedMetadata, onTimeUpdate, onPlay, onPause },
    alternar,
    paso,
    buscar,
    verTramo,
    leerTiempo,
  };
}
