"use client";

import { useCallback, useRef, useState } from "react";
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

/** Controles de reproducción de la vista previa: cabezal, play/pausa y fotograma a fotograma. */
export function useTransporte(videoRef: RefObject<HTMLVideoElement | null>, fijarDuracion: (segundos: number) => void): Transporte {
  const [tiempo, setTiempo] = useState<number>(0);
  const [reproduciendo, setReproduciendo] = useState<boolean>(false);
  const [dimensiones, setDimensiones] = useState<Dimensiones | null>(null);
  const refFinTramo = useRef<number | null>(null);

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
