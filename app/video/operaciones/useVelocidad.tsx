"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName, formatTimestamp } from "../lib/archivos";
import { argumentosVelocidad } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

type Audio = "con" | "sin";

const FACTORES: readonly OpcionSegmento<string>[] = [
  { id: "0.25", etiqueta: "0,25×" },
  { id: "0.5", etiqueta: "0,5×" },
  { id: "0.75", etiqueta: "0,75×" },
  { id: "1.5", etiqueta: "1,5×" },
  { id: "2", etiqueta: "2×" },
  { id: "4", etiqueta: "4×" },
];

const AUDIO: readonly OpcionSegmento<Audio>[] = [
  { id: "con", etiqueta: "Mantener" },
  { id: "sin", etiqueta: "Quitar" },
];

export function useVelocidad({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [idFactor, setIdFactor] = useState<string>("2");
  const [audio, setAudio] = useState<Audio>("con");
  const factor: number = Number(idFactor);

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: "mp4",
      tipoMime: "video/mp4",
      argumentos: (entrada: string, salida: string): string[] =>
        argumentosVelocidad(entrada, salida, { factor, conAudio: audio === "con" }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, `${idFactor}x`, "mp4") };
  };

  const duracionFinal: string | null = proceso.duracion > 0 ? formatTimestamp(proceso.duracion / factor) : null;

  return {
    procesador,
    motivoBloqueo: null,
    ajustes: (
      <>
        <Ajuste
          titulo="Velocidad"
          nota={
            duracionFinal
              ? `Duración final: ${duracionFinal}. Menos de 1× ralentiza; más de 1× acelera.`
              : "Menos de 1× ralentiza; más de 1× acelera."
          }
        >
          <Segmentos
            etiqueta="Velocidad"
            opciones={FACTORES}
            valor={idFactor}
            onCambio={(valor: string): void => {
              setIdFactor(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <Ajuste titulo="Audio" nota="El audio cambia de ritmo sin cambiar de tono.">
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
