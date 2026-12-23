"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { elegirTipoGrabacion, nombreGrabacion } from "../lib/grabacion";

export type FuenteGrabacion = "pantalla" | "camara";
export type EstadoGrabacion = "inactivo" | "pidiendo" | "grabando";

export interface Grabacion {
  estado: EstadoGrabacion;
  fuente: FuenteGrabacion | null;
  /** Flujo en vivo para la vista previa mientras se graba. */
  flujo: MediaStream | null;
  /** Segundos grabados. */
  segundos: number;
  iniciar: (fuente: FuenteGrabacion) => Promise<void>;
  detener: () => void;
}

function mensajeError(causa: unknown, fuente: FuenteGrabacion): string | null {
  if (causa instanceof DOMException && causa.name === "NotAllowedError") {
    // Cancelar el selector de pantalla también llega como NotAllowedError: no es un error.
    return fuente === "camara" ? "No diste permiso para usar la cámara." : null;
  }
  if (causa instanceof DOMException && causa.name === "NotFoundError") {
    return "No se encontró ninguna cámara.";
  }
  return "No se pudo empezar a grabar en este navegador.";
}

function pedirFlujo(fuente: FuenteGrabacion): Promise<MediaStream> {
  const dispositivos: MediaDevices | undefined = typeof navigator === "undefined" ? undefined : navigator.mediaDevices;
  if (fuente === "pantalla") {
    if (typeof dispositivos?.getDisplayMedia !== "function") {
      return Promise.reject(new Error("Sin getDisplayMedia"));
    }
    return dispositivos.getDisplayMedia({ video: true, audio: true });
  }
  if (typeof dispositivos?.getUserMedia !== "function") {
    return Promise.reject(new Error("Sin getUserMedia"));
  }
  return dispositivos.getUserMedia({ video: true, audio: true });
}

interface OpcionesGrabacion {
  /** Recibe la grabación terminada. */
  onListo: (archivo: File) => void;
  /** Recibe el motivo cuando no se puede grabar. */
  onError: (mensaje: string) => void;
}

/** Graba la pantalla o la cámara con MediaRecorder y entrega el resultado como archivo WebM. */
export function useGrabacion({ onListo, onError }: OpcionesGrabacion): Grabacion {
  const [estado, setEstado] = useState<EstadoGrabacion>("inactivo");
  const [fuente, setFuente] = useState<FuenteGrabacion | null>(null);
  const [flujo, setFlujo] = useState<MediaStream | null>(null);
  const [segundos, setSegundos] = useState<number>(0);
  const grabadorRef = useRef<MediaRecorder | null>(null);
  const avisosRef = useRef<OpcionesGrabacion>({ onListo, onError });

  useEffect(() => {
    avisosRef.current = { onListo, onError };
  }, [onListo, onError]);

  const detener = useCallback((): void => {
    const grabador: MediaRecorder | null = grabadorRef.current;
    if (grabador && grabador.state !== "inactive") {
      grabador.stop();
    }
  }, []);

  useEffect(() => {
    if (estado !== "grabando") {
      return;
    }
    const inicio: number = Date.now();
    const intervalo: number = window.setInterval((): void => setSegundos((Date.now() - inicio) / 1000), 250);
    return (): void => window.clearInterval(intervalo);
  }, [estado]);

  // Al desmontar, corta la grabación y libera cámara/pantalla.
  useEffect(() => {
    return (): void => {
      const grabador: MediaRecorder | null = grabadorRef.current;
      grabadorRef.current = null;
      if (grabador && grabador.state !== "inactive") {
        grabador.ondataavailable = null;
        grabador.onstop = null;
        grabador.stop();
      }
      grabador?.stream.getTracks().forEach((pista: MediaStreamTrack): void => pista.stop());
    };
  }, []);

  const iniciar = useCallback(async (nueva: FuenteGrabacion): Promise<void> => {
    if (grabadorRef.current) {
      return;
    }
    setEstado("pidiendo");
    let entrada: MediaStream;
    try {
      entrada = await pedirFlujo(nueva);
    } catch (causa: unknown) {
      console.error("[video] no se pudo obtener el flujo", causa);
      const mensaje: string | null = mensajeError(causa, nueva);
      if (mensaje) {
        avisosRef.current.onError(mensaje);
      }
      setEstado("inactivo");
      return;
    }

    const tipo: string = elegirTipoGrabacion((candidato: string): boolean => MediaRecorder.isTypeSupported(candidato));
    let grabador: MediaRecorder;
    try {
      grabador = tipo ? new MediaRecorder(entrada, { mimeType: tipo }) : new MediaRecorder(entrada);
    } catch (causa: unknown) {
      console.error("[video] MediaRecorder no disponible", causa);
      entrada.getTracks().forEach((pista: MediaStreamTrack): void => pista.stop());
      avisosRef.current.onError("Este navegador no puede grabar video.");
      setEstado("inactivo");
      return;
    }

    const trozos: Blob[] = [];
    grabador.ondataavailable = (evento: BlobEvent): void => {
      if (evento.data.size > 0) {
        trozos.push(evento.data);
      }
    };
    grabador.onstop = (): void => {
      entrada.getTracks().forEach((pista: MediaStreamTrack): void => pista.stop());
      grabadorRef.current = null;
      setFlujo(null);
      setFuente(null);
      setEstado("inactivo");
      const tipoFinal: string = grabador.mimeType || tipo || "video/webm";
      const extension: string = tipoFinal.startsWith("video/mp4") ? "mp4" : "webm";
      const blob: Blob = new Blob(trozos, { type: tipoFinal.split(";")[0] });
      if (blob.size === 0) {
        avisosRef.current.onError("La grabación quedó vacía.");
        return;
      }
      avisosRef.current.onListo(new File([blob], nombreGrabacion(new Date(), extension), { type: blob.type }));
    };
    // Si el usuario deja de compartir desde el aviso del navegador, se cierra la grabación.
    entrada.getVideoTracks()[0]?.addEventListener("ended", (): void => {
      if (grabador.state !== "inactive") {
        grabador.stop();
      }
    });

    grabadorRef.current = grabador;
    grabador.start(1000);
    setFuente(nueva);
    setFlujo(entrada);
    setSegundos(0);
    setEstado("grabando");
  }, []);

  return { estado, fuente, flujo, segundos, iniciar, detener };
}
