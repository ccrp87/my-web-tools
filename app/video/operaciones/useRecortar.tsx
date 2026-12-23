"use client";

import { useState } from "react";
import { AjusteTramo, tramoEsCompleto } from "../components/AjusteTramo";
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

export function useRecortar({ proceso, rango, leerCabezal }: ContextoOperacion): ConfiguracionOperacion {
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
    motivoBloqueo: !rango.valido
      ? "El fin del tramo debe ser posterior al inicio."
      : tramoEsCompleto(rango, proceso.duracion)
        ? "Marca qué parte conservar: lleva el cabezal al inicio y pulsa I, luego al final y pulsa O. También puedes arrastrar las asas amarillas."
        : null,
    ajustes: (
      <>
        <AjusteTramo
          rango={rango}
          duracion={proceso.duracion}
          leerCabezal={leerCabezal}
          explicacion="Se conserva solo la parte resaltada en amarillo; el resto se descarta."
        />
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
      </>
    ),
  };
}
