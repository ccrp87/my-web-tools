"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName } from "../lib/archivos";
import { argumentosAudio } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import { BITRATES_AUDIO_KBPS, buscarFormato, FORMATOS_AUDIO } from "../lib/formatos";
import type { FormatoAudio } from "../lib/formatos";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

const OPCIONES_FORMATO: readonly OpcionSegmento<string>[] = FORMATOS_AUDIO.map(
  (formato: FormatoAudio): OpcionSegmento<string> => ({ id: formato.id, etiqueta: formato.etiqueta }),
);

const OPCIONES_BITRATE: readonly OpcionSegmento<string>[] = BITRATES_AUDIO_KBPS.map(
  (kbps: number): OpcionSegmento<string> => ({ id: String(kbps), etiqueta: String(kbps) }),
);

export function useAudio({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [idFormato, setIdFormato] = useState<string>("mp3");
  const [bitrate, setBitrate] = useState<string>("192");
  const formato: FormatoAudio = buscarFormato(FORMATOS_AUDIO, idFormato);

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: formato.extension,
      tipoMime: formato.tipoMime,
      argumentos: (entrada: string, salida: string): string[] => argumentosAudio(entrada, salida, formato, Number(bitrate)),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "audio", formato.extension) };
  };

  return {
    procesador,
    motivoBloqueo: null,
    ajustes: (
      <>
        <Ajuste titulo="Formato">
          <Segmentos
            etiqueta="Formato de audio"
            opciones={OPCIONES_FORMATO}
            valor={idFormato}
            onCambio={(valor: string): void => {
              setIdFormato(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        {formato.admiteBitrate ? (
          <Ajuste titulo="Calidad (kbps)">
            <Segmentos
              etiqueta="Calidad en kbps"
              opciones={OPCIONES_BITRATE}
              valor={bitrate}
              onCambio={(valor: string): void => {
                setBitrate(valor);
                proceso.invalidar();
              }}
            />
          </Ajuste>
        ) : (
          <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
            WAV guarda sin compresión: máxima calidad y archivo grande.
          </p>
        )}
      </>
    ),
  };
}
