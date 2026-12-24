"use client";

import { useRef } from "react";
import { BotonArchivo, Ajuste, CLASE_BOTON, CLASE_BOTON_ICONO } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { ACCEPT_VIDEO, formatearTiempoPreciso, isAcceptedVideoFile } from "../lib/archivos";
import { leerDuracion } from "../lib/duracionVideo";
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

export function AjustesUnir({ estado, leerCabezal, buscar }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar, actualizar } = estado;
  const siguienteIdRef = useRef<number>(1);
  const clips: readonly ClipUnido[] = edicion.clips;

  const fijarPosicion = (id: number, posicion: number | null): void => {
    cambiar({ clips: clips.map((clip: ClipUnido): ClipUnido => (clip.id === id ? { ...clip, posicion } : clip)) });
  };

  const anadir = (archivos: File[]): void => {
    // Con el cabezal avanzado, los clips nuevos entran ahí; en el segundo 0, al final.
    const cabezal: number = leerCabezal();
    const posicion: number | null = cabezal > 0 ? cabezal : null;
    // Los ids siguen al mayor existente: tras recargar la página no se repiten.
    siguienteIdRef.current = Math.max(siguienteIdRef.current, ...clips.map((clip: ClipUnido): number => clip.id + 1));
    const nuevos: ClipUnido[] = archivos.filter(isAcceptedVideoFile).map(
      (archivo: File): ClipUnido => ({ id: siguienteIdRef.current++, archivo, duracion: null, posicion }),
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
      titulo="Clips insertados"
      nota="Cada clip entra en el segundo indicado (marca fucsia en la línea de tiempo, que puedes arrastrar) o al final. Al añadirlos entran en el cabezal. Reciben la misma velocidad, giro y audio, y se encajan al tamaño del principal con bandas negras. La vista previa solo muestra el video abierto."
    >
      {clips.length > 0 && (
        <ol className="flex flex-col gap-1">
          {clips.map((clip: ClipUnido, indice: number) => (
            <li key={clip.id} className="flex flex-col gap-1 rounded-md border border-black/[.08] py-1 pr-0.5 pl-2 dark:border-white/[.1]">
              <div className="flex items-center gap-1">
                <span className="w-4 shrink-0 text-[11px] font-semibold tabular-nums text-fuchsia-700 dark:text-fuchsia-400">{indice + 1}</span>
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
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
                <span>Entra:</span>
                {clip.posicion === null ? (
                  <strong className="font-semibold">al final</strong>
                ) : (
                  <button
                    type="button"
                    title="Llevar el cabezal a este punto"
                    onClick={(): void => buscar(clip.posicion ?? 0)}
                    className="rounded px-1 font-semibold tabular-nums hover:bg-black/[.04] dark:hover:bg-white/[.06]"
                  >
                    en {formatearTiempoPreciso(clip.posicion)}
                  </button>
                )}
                <span className="ml-auto flex gap-1">
                  <button type="button" onClick={(): void => fijarPosicion(clip.id, leerCabezal())} className={`${CLASE_BOTON} h-6 px-1.5 text-[11px]`}>
                    Cabezal
                  </button>
                  <button
                    type="button"
                    disabled={clip.posicion === null}
                    onClick={(): void => fijarPosicion(clip.id, null)}
                    className={`${CLASE_BOTON} h-6 px-1.5 text-[11px]`}
                  >
                    Al final
                  </button>
                </span>
              </div>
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
