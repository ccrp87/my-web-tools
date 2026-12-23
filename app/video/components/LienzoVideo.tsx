"use client";

import { ZonaArchivos } from "../../imagen/components/ZonaArchivos";
import { ACCEPT_VIDEO, DESCRIPCION_FORMATOS_VIDEO, formatearTiempoPreciso, isAcceptedVideoFile } from "../lib/archivos";
import { CLASE_BOTON, CLASE_BOTON_ICONO } from "./Controles";
import { IconoVideo } from "./IconoVideo";
import { LineaTiempo } from "./LineaTiempo";
import { VistaGrabacion } from "./VistaGrabacion";
import type { RefObject } from "react";
import type { FuenteGrabacion, Grabacion } from "./useGrabacion";
import type { ProcesoVideo } from "./useProcesoVideo";
import type { Rango } from "./useRango";
import type { Transporte } from "./useTransporte";

interface LienzoVideoProps {
  proceso: ProcesoVideo;
  videoRef: RefObject<HTMLVideoElement | null>;
  transporte: Transporte;
  /** Tramo editable de la operación activa, o `null` si no usa tramo. */
  rango: Rango | null;
  onArchivos: (aceptados: File[], rechazados: number) => void;
  grabacion: Grabacion;
}

/** Zona central: vista previa del video sobre el fondo del lienzo y la barra de transporte con la línea de tiempo. */
export function LienzoVideo({ proceso, videoRef, transporte, rango, onArchivos, grabacion }: LienzoVideoProps): React.JSX.Element {
  const ocupado: boolean = proceso.estado === "procesando";

  if (grabacion.estado === "grabando") {
    return <VistaGrabacion grabacion={grabacion} />;
  }

  if (!proceso.url) {
    return (
      <div className="lienzo-fondo flex flex-1 items-center justify-center p-6">
        <div className="w-full max-w-lg">
          <ZonaArchivos
            onArchivos={onArchivos}
            titulo="Arrastra un video, haz clic para elegirlo o pégalo (Ctrl+V)"
            accept={ACCEPT_VIDEO}
            esAceptado={isAcceptedVideoFile}
            descripcionFormatos={DESCRIPCION_FORMATOS_VIDEO}
            multiple={false}
          />
          <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
            <span className="text-[12px] text-zinc-500 dark:text-zinc-400">o graba uno:</span>
            {(["pantalla", "camara"] as const).map((fuente: FuenteGrabacion) => (
              <button
                key={fuente}
                type="button"
                disabled={grabacion.estado === "pidiendo"}
                onClick={(): void => void grabacion.iniciar(fuente)}
                className={CLASE_BOTON}
              >
                <IconoVideo nombre="grabar" tamano={14} />
                {fuente === "pantalla" ? "Pantalla" : "Cámara"}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const fijarEntrada = (): void => rango?.fijar(transporte.leerTiempo(), rango.fin);
  const fijarSalida = (): void => rango?.fijar(rango.inicio, transporte.leerTiempo());

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="lienzo-fondo flex min-h-0 flex-1 items-center justify-center p-4">
        <video
          ref={videoRef}
          src={proceso.url}
          playsInline
          preload="metadata"
          onClick={transporte.alternar}
          {...transporte.eventos}
          className="max-h-full max-w-full cursor-pointer rounded-sm bg-black shadow-lg"
        />
      </div>
      <div className="shrink-0 border-t border-black/[.08] bg-background px-2 pt-1.5 pb-2 dark:border-white/[.1]">
        <div className="flex flex-wrap items-center gap-1">
          <button
            type="button"
            aria-label="Fotograma anterior"
            title="Fotograma anterior (←)"
            onClick={(): void => transporte.paso(-1)}
            className={CLASE_BOTON_ICONO}
          >
            <IconoVideo nombre="anterior" tamano={16} />
          </button>
          <button
            type="button"
            aria-label={transporte.reproduciendo ? "Pausar" : "Reproducir"}
            title={`${transporte.reproduciendo ? "Pausar" : "Reproducir"} (Espacio)`}
            onClick={transporte.alternar}
            className={CLASE_BOTON_ICONO}
          >
            {transporte.reproduciendo ? (
              <svg width={16} height={16} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <rect x="6" y="5" width="4" height="14" rx="1" />
                <rect x="14" y="5" width="4" height="14" rx="1" />
              </svg>
            ) : (
              <IconoVideo nombre="reproducir" tamano={16} />
            )}
          </button>
          <button
            type="button"
            aria-label="Fotograma siguiente"
            title="Fotograma siguiente (→)"
            onClick={(): void => transporte.paso(1)}
            className={CLASE_BOTON_ICONO}
          >
            <IconoVideo nombre="siguiente" tamano={16} />
          </button>
          <span className="px-1.5 text-[12px] tabular-nums text-zinc-600 dark:text-zinc-300">
            {formatearTiempoPreciso(transporte.tiempo)} / {formatearTiempoPreciso(proceso.duracion)}
          </span>
          {rango && (
            <div className="ml-auto flex flex-wrap items-center gap-1">
              <button type="button" disabled={ocupado} onClick={fijarEntrada} title="Marca la entrada en el cabezal (I)" className={CLASE_BOTON}>
                Entrada <kbd className="text-[10px] text-zinc-500">I</kbd>
              </button>
              <button type="button" disabled={ocupado} onClick={fijarSalida} title="Marca la salida en el cabezal (O)" className={CLASE_BOTON}>
                Salida <kbd className="text-[10px] text-zinc-500">O</kbd>
              </button>
              <button
                type="button"
                disabled={!rango.valido}
                onClick={(): void => transporte.verTramo(rango.inicio, rango.fin)}
                title="Reproduce solo el tramo marcado"
                className={CLASE_BOTON}
              >
                Ver tramo
              </button>
              <span className="px-1 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
                {formatearTiempoPreciso(rango.inicio)} – {formatearTiempoPreciso(rango.fin)}
                {rango.valido ? ` (${formatearTiempoPreciso(rango.fin - rango.inicio)})` : ""}
              </span>
            </div>
          )}
        </div>
        <div className="pt-2">
          <LineaTiempo
            duracion={proceso.duracion}
            tiempo={transporte.tiempo}
            onBuscar={transporte.buscar}
            rango={rango ?? undefined}
            deshabilitado={ocupado}
          />
        </div>
      </div>
    </div>
  );
}
