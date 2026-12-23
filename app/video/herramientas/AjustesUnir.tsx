"use client";

import { useRef } from "react";
import { BotonArchivo, Ajuste, CLASE_BOTON_ICONO } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { ACCEPT_VIDEO, formatearTiempoPreciso, isAcceptedVideoFile } from "../lib/archivos";
import type { ClipUnido, Edicion } from "../lib/edicion";
import type { ContextoHerramienta } from "./tipos";

/** Mueve el elemento `indice` una posición (`-1` arriba, `1` abajo). */
function mover<T>(lista: readonly T[], indice: number, sentido: -1 | 1): T[] {
  const destino: number = indice + sentido;
  const copia: T[] = [...lista];
  if (destino >= 0 && destino < lista.length) {
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  }
  return copia;
}

/** Lee la duración de un video con un elemento <video> temporal; `null` si no se puede. */
function leerDuracion(archivo: File): Promise<number | null> {
  return new Promise<number | null>((resolver: (duracion: number | null) => void): void => {
    const url: string = URL.createObjectURL(archivo);
    const video: HTMLVideoElement = document.createElement("video");
    const terminar = (duracion: number | null): void => {
      URL.revokeObjectURL(url);
      resolver(duracion);
    };
    video.preload = "metadata";
    video.onloadedmetadata = (): void => terminar(Number.isFinite(video.duration) ? video.duration : null);
    video.onerror = (): void => terminar(null);
    video.src = url;
  });
}

export function AjustesUnir({ estado }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar, actualizar } = estado;
  const siguienteIdRef = useRef<number>(1);
  const clips: readonly ClipUnido[] = edicion.clips;

  const anadir = (archivos: File[]): void => {
    const nuevos: ClipUnido[] = archivos.filter(isAcceptedVideoFile).map(
      (archivo: File): ClipUnido => ({ id: siguienteIdRef.current++, archivo, duracion: null }),
    );
    if (nuevos.length === 0) {
      return;
    }
    cambiar({ clips: [...clips, ...nuevos] });
    for (const nuevo of nuevos) {
      void leerDuracion(nuevo.archivo).then((duracion: number | null): void =>
        actualizar(
          (actual: Edicion): Edicion => ({
            ...actual,
            clips: actual.clips.map((clip: ClipUnido): ClipUnido => (clip.id === nuevo.id ? { ...clip, duracion } : clip)),
          }),
        ),
      );
    }
  };

  return (
    <Ajuste
      titulo="Clips a continuación"
      nota="Se añaden después del video abierto, en este orden, y reciben la misma velocidad, giro y audio. Cada clip se encaja al tamaño del principal con bandas negras. La vista previa solo muestra el video abierto."
    >
      {clips.length > 0 && (
        <ol className="flex flex-col gap-1">
          {clips.map((clip: ClipUnido, indice: number) => (
            <li key={clip.id} className="flex items-center gap-1 rounded-md border border-black/[.08] py-0.5 pr-0.5 pl-2 dark:border-white/[.1]">
              <span className="w-4 shrink-0 text-[11px] tabular-nums text-zinc-500">{indice + 2}</span>
              <span className="min-w-0 flex-1 truncate text-[12px]" title={clip.archivo.name}>
                {clip.archivo.name}
              </span>
              <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">
                {clip.duracion === null ? "…" : formatearTiempoPreciso(clip.duracion)}
              </span>
              <button
                type="button"
                aria-label={`Subir ${clip.archivo.name}`}
                disabled={indice === 0}
                onClick={(): void => cambiar({ clips: mover(clips, indice, -1) })}
                className={`${CLASE_BOTON_ICONO} h-6 w-6`}
              >
                <span aria-hidden="true">↑</span>
              </button>
              <button
                type="button"
                aria-label={`Bajar ${clip.archivo.name}`}
                disabled={indice === clips.length - 1}
                onClick={(): void => cambiar({ clips: mover(clips, indice, 1) })}
                className={`${CLASE_BOTON_ICONO} h-6 w-6`}
              >
                <span aria-hidden="true">↓</span>
              </button>
              <button
                type="button"
                aria-label={`Quitar ${clip.archivo.name}`}
                onClick={(): void => cambiar({ clips: clips.filter((otro: ClipUnido): boolean => otro.id !== clip.id) })}
                className={`${CLASE_BOTON_ICONO} h-6 w-6`}
              >
                <IconoVideo nombre="cerrar" tamano={12} />
              </button>
            </li>
          ))}
        </ol>
      )}
      <BotonArchivo accept={ACCEPT_VIDEO} multiple onArchivos={anadir}>
        <IconoVideo nombre="subir" tamano={14} />
        Añadir clips…
      </BotonArchivo>
    </Ajuste>
  );
}
