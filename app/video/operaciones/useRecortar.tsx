"use client";

import { useState } from "react";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName, getFileExtension } from "../lib/archivos";
import { argumentosRecorte } from "../lib/argumentos";
import type { PrecisionRecorte } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import { tipoMimeVideoPorExtension } from "../lib/formatos";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

const PRECISIONES: readonly OpcionSegmento<PrecisionRecorte>[] = [
  { id: "exacto", etiqueta: "Exacto" },
  { id: "rapido", etiqueta: "Rápido" },
];

export function useRecortar({ proceso, rango }: ContextoOperacion): ConfiguracionOperacion {
  const [precision, setPrecision] = useState<PrecisionRecorte>("exacto");

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const extension: string = precision === "rapido" ? getFileExtension(archivo.name) || "mp4" : "mp4";
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: extension,
      tipoMime: tipoMimeVideoPorExtension(extension),
      argumentos: (entrada: string, salida: string): string[] =>
        argumentosRecorte(entrada, salida, { inicio: rango.inicio, fin: rango.fin, precision }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "recortado", extension) };
  };

  return {
    procesador,
    motivoBloqueo: rango.valido ? null : "El fin del tramo debe ser posterior al inicio.",
    ajustes: (
      <>
        <Ajuste
          titulo="Precisión del corte"
          nota={
            precision === "exacto"
              ? "Corta en el fotograma elegido y guarda en MP4. Tarda más porque vuelve a codificar."
              : "Casi instantáneo y sin pérdida, pero corta en el fotograma clave más cercano (puede desfasar 1–2 s)."
          }
        >
          <Segmentos
            etiqueta="Precisión del corte"
            opciones={PRECISIONES}
            valor={precision}
            onCambio={(valor: PrecisionRecorte): void => {
              setPrecision(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
          Elige el tramo en la línea de tiempo: arrastra las asas o usa I (entrada) y O (salida) en el cabezal.
        </p>
      </>
    ),
  };
}
