"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { capturarFotograma, nombreFotograma } from "../lib/fotograma";
import type { TipoFotograma } from "../lib/fotograma";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

const FORMATOS: readonly OpcionSegmento<TipoFotograma>[] = [
  { id: "image/png", etiqueta: "PNG" },
  { id: "image/jpeg", etiqueta: "JPG" },
];

export function useFotograma({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [tipo, setTipo] = useState<TipoFotograma>("image/png");

  const procesador = async ({ archivo, video }: ContextoProceso): Promise<ResultadoVideo> => {
    if (!video) {
      throw new Error("No hay vista previa del video.");
    }
    video.pause();
    const blob: Blob = await capturarFotograma(video, tipo);
    return { blob, nombre: nombreFotograma(archivo.name, video.currentTime, tipo) };
  };

  return {
    procesador,
    motivoBloqueo: null,
    ajustes: (
      <>
        <Ajuste titulo="Formato" nota="PNG guarda sin pérdida; JPG pesa menos.">
          <Segmentos
            etiqueta="Formato"
            opciones={FORMATOS}
            valor={tipo}
            onCambio={(valor: TipoFotograma): void => {
              setTipo(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
          Lleva el cabezal al fotograma que quieras (← y → avanzan de a uno) y captura. Se guarda a la resolución
          original del video.
        </p>
      </>
    ),
  };
}
