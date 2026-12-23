"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName } from "../lib/archivos";
import { argumentosConversion } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import { buscarFormato, FORMATOS_VIDEO } from "../lib/formatos";
import type { FormatoVideo } from "../lib/formatos";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

const OPCIONES_FORMATO: readonly OpcionSegmento<string>[] = FORMATOS_VIDEO.map(
  (formato: FormatoVideo): OpcionSegmento<string> => ({ id: formato.id, etiqueta: formato.etiqueta }),
);

export function useConvertir({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [idFormato, setIdFormato] = useState<string>("mp4");
  const formato: FormatoVideo = buscarFormato(FORMATOS_VIDEO, idFormato);

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: formato.extension,
      tipoMime: formato.tipoMime,
      argumentos: (entrada: string, salida: string): string[] => argumentosConversion(entrada, salida, formato),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "convertido", formato.extension) };
  };

  return {
    procesador,
    motivoBloqueo: null,
    ajustes: (
      <Ajuste titulo="Convertir a" nota="MP4 es el más compatible: móviles, redes sociales y WhatsApp.">
        <Segmentos
          etiqueta="Formato de destino"
          opciones={OPCIONES_FORMATO}
          valor={idFormato}
          onCambio={(valor: string): void => {
            setIdFormato(valor);
            proceso.invalidar();
          }}
        />
      </Ajuste>
    ),
  };
}
