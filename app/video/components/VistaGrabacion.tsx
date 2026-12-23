"use client";

import { useEffect, useRef } from "react";
import { formatTimestamp } from "../lib/archivos";
import type { Grabacion } from "./useGrabacion";

/** Vista en vivo de lo que se graba, con el tiempo transcurrido y el botón Detener. */
export function VistaGrabacion({ grabacion }: { grabacion: Grabacion }): React.JSX.Element {
  const vivoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const elemento: HTMLVideoElement | null = vivoRef.current;
    if (elemento) {
      elemento.srcObject = grabacion.flujo;
    }
  }, [grabacion.flujo]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="lienzo-fondo flex min-h-0 flex-1 items-center justify-center p-4">
        <video
          ref={vivoRef}
          autoPlay
          muted
          playsInline
          aria-label={grabacion.fuente === "camara" ? "Vista de la cámara" : "Vista de la pantalla"}
          className={`max-h-full max-w-full rounded-sm bg-black shadow-lg ${grabacion.fuente === "camara" ? "-scale-x-100" : ""}`}
        />
      </div>
      <div className="flex shrink-0 items-center gap-3 border-t border-black/[.08] bg-background px-3 py-2 dark:border-white/[.1]">
        <span className="flex items-center gap-2 text-[13px] font-medium" role="status">
          <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-600" aria-hidden="true" />
          Grabando {grabacion.fuente === "camara" ? "la cámara" : "la pantalla"}
          <span className="tabular-nums text-zinc-500 dark:text-zinc-400">{formatTimestamp(grabacion.segundos)}</span>
        </span>
        <button
          type="button"
          onClick={grabacion.detener}
          className="ml-auto flex h-8 items-center gap-2 rounded-md bg-red-600 px-3 text-[13px] font-medium text-white hover:bg-red-700"
        >
          <span className="h-2.5 w-2.5 rounded-[2px] bg-white" aria-hidden="true" />
          Detener
        </button>
      </div>
    </div>
  );
}
