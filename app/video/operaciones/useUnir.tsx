"use client";

import { useState } from "react";
import { Ajuste, BotonArchivo, CLASE_BOTON_ICONO, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { ACCEPT_VIDEO, buildOutputFileName, formatFileSize, isAcceptedVideoFile } from "../lib/archivos";
import { argumentosUnion } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

type Audio = "con" | "sin";

interface Clip {
  id: number;
  archivo: File;
}

const AUDIO: readonly OpcionSegmento<Audio>[] = [
  { id: "con", etiqueta: "Mantener" },
  { id: "sin", etiqueta: "Quitar" },
];

/** Tamaño de salida si aún no se conocen las dimensiones del video principal. */
const TAMANO_POR_DEFECTO: { ancho: number; alto: number } = { ancho: 1280, alto: 720 };

/** Mueve el elemento `indice` una posición (`-1` arriba, `1` abajo). */
function mover<T>(lista: readonly T[], indice: number, sentido: -1 | 1): T[] {
  const destino: number = indice + sentido;
  if (destino < 0 || destino >= lista.length) {
    return [...lista];
  }
  const copia: T[] = [...lista];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
}

export function useUnir({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [clips, setClips] = useState<Clip[]>([]);
  const [siguienteId, setSiguienteId] = useState<number>(1);
  const [audio, setAudio] = useState<Audio>("con");

  const cambiarClips = (nuevos: Clip[]): void => {
    setClips(nuevos);
    proceso.invalidar();
  };

  const anadir = (archivos: File[]): void => {
    const validos: File[] = archivos.filter(isAcceptedVideoFile);
    if (validos.length === 0) {
      return;
    }
    cambiarClips([...clips, ...validos.map((archivo: File, indice: number): Clip => ({ id: siguienteId + indice, archivo }))]);
    setSiguienteId(siguienteId + validos.length);
  };

  const procesador = async ({ archivo, video, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const tamano: { ancho: number; alto: number } =
      video && video.videoWidth > 0 ? { ancho: video.videoWidth, alto: video.videoHeight } : TAMANO_POR_DEFECTO;
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      adicionales: clips.map((clip: Clip): File => clip.archivo),
      extensionSalida: "mp4",
      tipoMime: "video/mp4",
      argumentos: (entrada: string, salida: string, adicionales: readonly string[]): string[] =>
        argumentosUnion([entrada, ...adicionales], salida, { ...tamano, conAudio: audio === "con" }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "unido", "mp4") };
  };

  return {
    procesador,
    motivoBloqueo: clips.length === 0 ? "Añade al menos un clip para unir." : null,
    ajustes: (
      <>
        <Ajuste
          titulo="Clips a continuación"
          nota="Se reproducen después del video abierto, en este orden. Cada clip se encaja al tamaño del principal con bandas negras."
        >
          {clips.length > 0 && (
            <ol className="flex flex-col gap-1">
              {clips.map((clip: Clip, indice: number) => (
                <li
                  key={clip.id}
                  className="flex items-center gap-1 rounded-md border border-black/[.08] py-0.5 pr-0.5 pl-2 dark:border-white/[.1]"
                >
                  <span className="w-4 shrink-0 text-[11px] tabular-nums text-zinc-500">{indice + 2}</span>
                  <span className="min-w-0 flex-1 truncate text-[12px]" title={clip.archivo.name}>
                    {clip.archivo.name}
                  </span>
                  <span className="shrink-0 text-[11px] text-zinc-500">{formatFileSize(clip.archivo.size)}</span>
                  <button
                    type="button"
                    aria-label={`Subir ${clip.archivo.name}`}
                    disabled={indice === 0}
                    onClick={(): void => cambiarClips(mover(clips, indice, -1))}
                    className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                  >
                    <span aria-hidden="true">↑</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Bajar ${clip.archivo.name}`}
                    disabled={indice === clips.length - 1}
                    onClick={(): void => cambiarClips(mover(clips, indice, 1))}
                    className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                  >
                    <span aria-hidden="true">↓</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Quitar ${clip.archivo.name}`}
                    onClick={(): void => cambiarClips(clips.filter((otro: Clip): boolean => otro.id !== clip.id))}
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
        <Ajuste titulo="Audio" nota="Para mantenerlo, todos los clips deben tener sonido.">
          <Segmentos
            etiqueta="Audio"
            opciones={AUDIO}
            valor={audio}
            onCambio={(valor: Audio): void => {
              setAudio(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
      </>
    ),
  };
}
