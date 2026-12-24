"use client";

import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import { largoPista, segundoEnResultado, VOLUMEN_ATENUADO } from "../lib/edicion";
import type { Edicion, PistaAudio, Tramo } from "../lib/edicion";

/** Desfase tolerado entre la pista y el video antes de volver a sincronizarla. */
const DESFASE_MAXIMO_SEGUNDOS: number = 0.3;

/** Volumen del video según la edición (la vista previa no pasa del 100 %). */
function volumenVideo(edicion: Edicion): number {
  return Math.min(1, edicion.volumen);
}

/**
 * Hace sonar las pistas de audio en la vista previa, sincronizadas con el
 * video: cada pista sigue el tiempo del resultado desde su punto de entrada y
 * baja el volumen del video mientras suena si lo atenúa. Al pausar se callan.
 */
export function usePistasPrevia(
  videoRef: RefObject<HTMLVideoElement | null>,
  edicion: Edicion,
  tramo: Tramo,
  reproduciendo: boolean,
): void {
  const audiosRef = useRef<Map<number, HTMLAudioElement>>(new Map());
  const edicionRef = useRef<Edicion>(edicion);
  const tramoRef = useRef<Tramo>(tramo);

  useEffect(() => {
    edicionRef.current = edicion;
    tramoRef.current = tramo;
  }, [edicion, tramo]);

  // Un elemento <audio> por archivo de pista; se libera al quitar la pista.
  const pistas: readonly PistaAudio[] = edicion.pistasAudio;
  useEffect(() => {
    const audios: Map<number, HTMLAudioElement> = audiosRef.current;
    const vigentes: Set<number> = new Set<number>(pistas.map((pista: PistaAudio): number => pista.id));
    for (const [id, audio] of audios) {
      if (!vigentes.has(id)) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
        audios.delete(id);
      }
    }
    for (const pista of pistas) {
      if (!audios.has(pista.id)) {
        const audio: HTMLAudioElement = new Audio(URL.createObjectURL(pista.archivo));
        audio.preload = "auto";
        audios.set(pista.id, audio);
      }
      const audio: HTMLAudioElement | undefined = audios.get(pista.id);
      if (audio) {
        audio.volume = Math.min(1, pista.volumen);
      }
    }
  }, [pistas]);

  useEffect(() => {
    const audios: Map<number, HTMLAudioElement> = audiosRef.current;
    return (): void => {
      for (const audio of audios.values()) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
      }
      audios.clear();
    };
  }, []);

  useEffect(() => {
    const video: HTMLVideoElement | null = videoRef.current;
    const audios: Map<number, HTMLAudioElement> = audiosRef.current;
    if (!reproduciendo || !video) {
      for (const audio of audios.values()) {
        audio.pause();
      }
      if (video) {
        video.volume = volumenVideo(edicionRef.current);
      }
      return;
    }
    let cuadro: number = 0;
    const sincronizar = (): void => {
      const actual: Edicion = edicionRef.current;
      const ahora: number = segundoEnResultado(tramoRef.current, actual, video.currentTime);
      let atenuar: boolean = false;
      for (const pista of actual.pistasAudio) {
        const audio: HTMLAudioElement | undefined = audios.get(pista.id);
        if (!audio) {
          continue;
        }
        const transcurrido: number = ahora - segundoEnResultado(tramoRef.current, actual, pista.posicion);
        const largo: number = largoPista(pista) ?? Number.POSITIVE_INFINITY;
        if (transcurrido >= 0 && transcurrido < largo) {
          atenuar ||= pista.atenuarOriginal;
          const enArchivo: number = pista.recorteInicio + transcurrido;
          if (audio.paused || Math.abs(audio.currentTime - enArchivo) > DESFASE_MAXIMO_SEGUNDOS) {
            audio.currentTime = enArchivo;
          }
          if (audio.paused) {
            void audio.play().catch((): void => undefined);
          }
        } else if (!audio.paused) {
          audio.pause();
        }
      }
      video.volume = volumenVideo(actual) * (atenuar ? VOLUMEN_ATENUADO : 1);
      cuadro = requestAnimationFrame(sincronizar);
    };
    cuadro = requestAnimationFrame(sincronizar);
    return (): void => {
      cancelAnimationFrame(cuadro);
      for (const audio of audios.values()) {
        audio.pause();
      }
      video.volume = volumenVideo(edicionRef.current);
    };
  }, [reproduciendo, videoRef]);
}
