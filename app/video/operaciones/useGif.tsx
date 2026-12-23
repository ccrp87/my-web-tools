"use client";

import { useState } from "react";
import { AjusteTramo } from "../components/AjusteTramo";
import { Ajuste, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName } from "../lib/archivos";
import { argumentosGif } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

/** Tramo máximo: un GIF largo pesa decenas de MB y agota la memoria de FFmpeg.wasm. */
export const DURACION_MAXIMA_GIF_SEGUNDOS: number = 30;

type Fps = "10" | "15" | "24";
type Ancho = "320" | "480" | "640" | "original";

const FPS: readonly OpcionSegmento<Fps>[] = [
  { id: "10", etiqueta: "10" },
  { id: "15", etiqueta: "15" },
  { id: "24", etiqueta: "24" },
];

const ANCHOS: readonly OpcionSegmento<Ancho>[] = [
  { id: "320", etiqueta: "320" },
  { id: "480", etiqueta: "480" },
  { id: "640", etiqueta: "640" },
  { id: "original", etiqueta: "Original" },
];

export function useGif({ proceso, rango, leerCabezal }: ContextoOperacion): ConfiguracionOperacion {
  const [fps, setFps] = useState<Fps>("15");
  const [ancho, setAncho] = useState<Ancho>("480");

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: "gif",
      tipoMime: "image/gif",
      argumentos: (entrada: string, salida: string): string[] =>
        argumentosGif(entrada, salida, {
          inicio: rango.inicio,
          fin: rango.fin,
          fps: Number(fps),
          ancho: ancho === "original" ? null : Number(ancho),
        }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "animado", "gif") };
  };

  const tramo: number = rango.fin - rango.inicio;
  const motivoBloqueo: string | null = !rango.valido
    ? "El fin del tramo debe ser posterior al inicio."
    : tramo > DURACION_MAXIMA_GIF_SEGUNDOS
      ? `El tramo dura ${Math.round(tramo)} s. Acórtalo a ${DURACION_MAXIMA_GIF_SEGUNDOS} s o menos en la línea de tiempo.`
      : null;

  return {
    procesador,
    motivoBloqueo,
    ajustes: (
      <>
        <AjusteTramo
          rango={rango}
          duracion={proceso.duracion}
          leerCabezal={leerCabezal}
          explicacion={`El GIF usa solo la parte resaltada en amarillo (máximo ${DURACION_MAXIMA_GIF_SEGUNDOS} s) y se repite en bucle.`}
        />
        <Ajuste titulo="Fotogramas por segundo" nota="Más fotogramas: movimiento más suave y archivo más pesado.">
          <Segmentos
            etiqueta="Fotogramas por segundo"
            opciones={FPS}
            valor={fps}
            onCambio={(valor: Fps): void => {
              setFps(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <Ajuste titulo="Ancho máximo (px)">
          <Segmentos
            etiqueta="Ancho máximo"
            opciones={ANCHOS}
            valor={ancho}
            onCambio={(valor: Ancho): void => {
              setAncho(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
      </>
    ),
  };
}
