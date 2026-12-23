"use client";

import { useState } from "react";
import { Ajuste, Interruptor, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName } from "../lib/archivos";
import { argumentosTransformacion, filtroTransformacion } from "../lib/argumentos";
import type { OpcionesTransformacion, Rotacion } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

type IdRotacion = "0" | "90" | "180" | "270";

const ROTACIONES: readonly OpcionSegmento<IdRotacion>[] = [
  { id: "0", etiqueta: "0°" },
  { id: "90", etiqueta: "90°" },
  { id: "180", etiqueta: "180°" },
  { id: "270", etiqueta: "270°" },
];

export function useTransformar({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [rotacion, setRotacion] = useState<IdRotacion>("90");
  const [voltearHorizontal, setVoltearHorizontal] = useState<boolean>(false);
  const [voltearVertical, setVoltearVertical] = useState<boolean>(false);
  const opciones: OpcionesTransformacion = {
    rotacion: Number(rotacion) as Rotacion,
    voltearHorizontal,
    voltearVertical,
  };

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      extensionSalida: "mp4",
      tipoMime: "video/mp4",
      argumentos: (entrada: string, salida: string): string[] => argumentosTransformacion(entrada, salida, opciones),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "girado", "mp4") };
  };

  const cambiar = (aplicar: () => void): void => {
    aplicar();
    proceso.invalidar();
  };

  return {
    procesador,
    motivoBloqueo: filtroTransformacion(opciones) === null ? "Elige un giro o un volteo." : null,
    ajustes: (
      <>
        <Ajuste titulo="Girar (sentido horario)">
          <Segmentos
            etiqueta="Girar"
            opciones={ROTACIONES}
            valor={rotacion}
            onCambio={(valor: IdRotacion): void => cambiar((): void => setRotacion(valor))}
          />
        </Ajuste>
        <Ajuste titulo="Voltear" nota="El volteo se aplica después del giro.">
          <div className="flex gap-1.5">
            <Interruptor
              etiqueta="Voltear horizontal"
              activo={voltearHorizontal}
              onCambio={(activo: boolean): void => cambiar((): void => setVoltearHorizontal(activo))}
            >
              <IconoVideo nombre="voltearH" tamano={14} />
              Horizontal
            </Interruptor>
            <Interruptor
              etiqueta="Voltear vertical"
              activo={voltearVertical}
              onCambio={(activo: boolean): void => cambiar((): void => setVoltearVertical(activo))}
            >
              <IconoVideo nombre="voltearV" tamano={14} />
              Vertical
            </Interruptor>
          </div>
        </Ajuste>
      </>
    ),
  };
}
