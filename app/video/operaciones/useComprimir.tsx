"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName } from "../lib/archivos";
import { argumentosCompresion } from "../lib/argumentos";
import type { CalidadCompresion, ResolucionCompresion } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

type Audio = "con" | "sin";

const CALIDADES: readonly OpcionSegmento<CalidadCompresion>[] = [
  { id: "alta", etiqueta: "Alta" },
  { id: "media", etiqueta: "Media" },
  { id: "baja", etiqueta: "Baja" },
];

const RESOLUCIONES: readonly OpcionSegmento<ResolucionCompresion>[] = [
  { id: "original", etiqueta: "Original" },
  { id: "1080", etiqueta: "1080p" },
  { id: "720", etiqueta: "720p" },
  { id: "480", etiqueta: "480p" },
];

const AUDIO: readonly OpcionSegmento<Audio>[] = [
  { id: "con", etiqueta: "Mantener" },
  { id: "sin", etiqueta: "Quitar" },
];

export function useComprimir({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [calidad, setCalidad] = useState<CalidadCompresion>("media");
  const [resolucion, setResolucion] = useState<ResolucionCompresion>("720");
  const [audio, setAudio] = useState<Audio>("con");

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: "mp4",
      tipoMime: "video/mp4",
      argumentos: (entrada: string, salida: string): string[] =>
        argumentosCompresion(entrada, salida, { calidad, resolucion, conAudio: audio === "con" }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "comprimido", "mp4") };
  };

  return {
    procesador,
    motivoBloqueo: null,
    ajustes: (
      <>
        <Ajuste titulo="Calidad" nota="Baja pesa mucho menos, pero se notan bloques en escenas con movimiento.">
          <Segmentos
            etiqueta="Calidad"
            opciones={CALIDADES}
            valor={calidad}
            onCambio={(valor: CalidadCompresion): void => {
              setCalidad(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <Ajuste titulo="Resolución máxima" nota="Nunca se amplía: si el video ya es menor, conserva su tamaño.">
          <Segmentos
            etiqueta="Resolución máxima"
            opciones={RESOLUCIONES}
            valor={resolucion}
            onCambio={(valor: ResolucionCompresion): void => {
              setResolucion(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <Ajuste titulo="Audio">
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
