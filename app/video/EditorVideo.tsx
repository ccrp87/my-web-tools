"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { descargarBlob } from "../imagen/lib/lienzo";
import { BarraOperaciones } from "./components/BarraOperaciones";
import { BarraVideo } from "./components/BarraVideo";
import { LienzoVideo } from "./components/LienzoVideo";
import { PanelOperacion } from "./components/PanelOperacion";
import { useGrabacion } from "./components/useGrabacion";
import type { Grabacion } from "./components/useGrabacion";
import { useProcesoVideo } from "./components/useProcesoVideo";
import type { ProcesoVideo } from "./components/useProcesoVideo";
import { useRango } from "./components/useRango";
import type { Rango } from "./components/useRango";
import { useTransporte } from "./components/useTransporte";
import type { Transporte } from "./components/useTransporte";
import { DESCRIPCION_FORMATOS_VIDEO, formatFileSize, formatTimestamp } from "./lib/archivos";
import { OPERACIONES } from "./operaciones/registro";
import type { ConfiguracionOperacion, ContextoOperacion, DatosOperacion, IdOperacion } from "./operaciones/tipos";
import { useAudio } from "./operaciones/useAudio";
import { useComprimir } from "./operaciones/useComprimir";
import { useConvertir } from "./operaciones/useConvertir";
import { useFotograma } from "./operaciones/useFotograma";
import { useGif } from "./operaciones/useGif";
import { useRecortar } from "./operaciones/useRecortar";
import { useSubtitulos } from "./operaciones/useSubtitulos";
import { useTransformar } from "./operaciones/useTransformar";
import { useUnir } from "./operaciones/useUnir";
import { useVelocidad } from "./operaciones/useVelocidad";

interface EditorVideoProps {
  /** Enlace a la portada, o `null` si no hay a dónde volver. */
  urlVolver: string | null;
}

/** Operación que corresponde a una tecla de atajo, si la hay. */
function operacionPorTecla(tecla: string): DatosOperacion | undefined {
  const mayuscula: string = tecla.toUpperCase();
  return OPERACIONES.find((operacion: DatosOperacion): boolean => operacion.tecla === mayuscula);
}

/** Indica si el foco está en un campo donde las teclas deben escribir, no actuar como atajos. */
function enCampoDeTexto(destino: EventTarget | null): boolean {
  if (!(destino instanceof HTMLElement)) {
    return false;
  }
  const etiqueta: string = destino.tagName;
  return destino.isContentEditable || etiqueta === "INPUT" || etiqueta === "TEXTAREA" || etiqueta === "SELECT";
}

/** Texto de detalle de la barra superior: «1920 × 1080 · 1:23 · 45 MB». */
function detalleVideo(proceso: ProcesoVideo, transporte: Transporte): string | null {
  if (!proceso.archivo) {
    return null;
  }
  const partes: string[] = [];
  if (transporte.dimensiones) {
    partes.push(`${transporte.dimensiones.ancho} × ${transporte.dimensiones.alto}`);
  }
  if (proceso.duracion > 0) {
    partes.push(formatTimestamp(proceso.duracion));
  }
  partes.push(formatFileSize(proceso.archivo.size));
  return partes.join(" · ");
}

/** Editor de video a pantalla completa con la misma distribución que el editor SVG. */
export function EditorVideo({ urlVolver }: EditorVideoProps): React.JSX.Element {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const proceso: ProcesoVideo = useProcesoVideo({ usaFfmpeg: true, videoRef });
  const rangoBase: Rango = useRango(proceso.url, proceso.duracion);
  const transporte: Transporte = useTransporte(videoRef, proceso.fijarDuracion);
  // Mover el tramo descarta el resultado anterior, venga de las asas, del panel o de I/O.
  const rango: Rango = {
    ...rangoBase,
    fijar: (inicio: number, fin: number): void => {
      rangoBase.fijar(inicio, fin);
      proceso.invalidar();
    },
  };
  const grabacion: Grabacion = useGrabacion({ onListo: proceso.cargar, onError: proceso.rechazar });
  const [idOperacion, setIdOperacion] = useState<IdOperacion>("recortar");

  const contexto: ContextoOperacion = { proceso, rango, leerCabezal: transporte.leerTiempo };
  const configuraciones: Record<IdOperacion, ConfiguracionOperacion> = {
    recortar: useRecortar(contexto),
    comprimir: useComprimir(contexto),
    gif: useGif(contexto),
    fotograma: useFotograma(contexto),
    audio: useAudio(contexto),
    convertir: useConvertir(contexto),
    velocidad: useVelocidad(contexto),
    transformar: useTransformar(contexto),
    unir: useUnir(contexto),
    subtitulos: useSubtitulos(contexto),
  };

  const datos: DatosOperacion =
    OPERACIONES.find((operacion: DatosOperacion): boolean => operacion.id === idOperacion) ?? OPERACIONES[0];
  const configuracion: ConfiguracionOperacion = configuraciones[idOperacion];
  const procesando: boolean = proceso.estado === "procesando";

  const elegirOperacion = (id: IdOperacion): void => {
    if (id !== idOperacion) {
      setIdOperacion(id);
      proceso.invalidar();
    }
  };

  const recibirArchivos = (aceptados: File[], rechazados: number): void => {
    const archivo: File | undefined = aceptados[0];
    if (archivo) {
      proceso.cargar(archivo);
    } else if (rechazados > 0) {
      proceso.rechazar(`Formato no admitido. Usa ${DESCRIPCION_FORMATOS_VIDEO}.`);
    }
  };

  const procesar = (): void => {
    if (!procesando && configuracion.motivoBloqueo === null) {
      void proceso.procesar(configuracion.procesador, datos.mensajeError);
    }
  };

  const descargar = (): void => {
    if (proceso.resultado) {
      descargarBlob(proceso.resultado.blob, proceso.resultado.nombre);
    }
  };

  const alTeclear = useEffectEvent((evento: KeyboardEvent): void => {
    if (evento.ctrlKey || evento.metaKey || evento.altKey || enCampoDeTexto(evento.target)) {
      return;
    }
    const hayVideo: boolean = proceso.url !== null && grabacion.estado !== "grabando";
    if (hayVideo && evento.key === " ") {
      if (evento.target instanceof HTMLButtonElement) {
        return;
      }
      evento.preventDefault();
      transporte.alternar();
    } else if (hayVideo && (evento.key === "ArrowLeft" || evento.key === "ArrowRight")) {
      evento.preventDefault();
      transporte.paso(evento.key === "ArrowLeft" ? -1 : 1);
    } else if (hayVideo && datos.usaRango && !procesando && (evento.key === "i" || evento.key === "I")) {
      rango.fijar(transporte.leerTiempo(), rango.fin);
    } else if (hayVideo && datos.usaRango && !procesando && (evento.key === "o" || evento.key === "O")) {
      rango.fijar(rango.inicio, transporte.leerTiempo());
    } else if (!procesando) {
      const operacion: DatosOperacion | undefined = operacionPorTecla(evento.key);
      if (operacion) {
        elegirOperacion(operacion.id);
      }
    }
  });

  useEffect(() => {
    const manejar = (evento: KeyboardEvent): void => alTeclear(evento);
    window.addEventListener("keydown", manejar);
    return (): void => window.removeEventListener("keydown", manejar);
  }, []);

  return (
    <div data-app-diseno="" className="flex flex-col bg-background text-zinc-900 lg:h-dvh lg:overflow-hidden dark:text-zinc-100">
      <BarraVideo
        urlVolver={urlVolver}
        nombre={proceso.archivo?.name ?? null}
        detalle={detalleVideo(proceso, transporte)}
        ocupado={procesando}
        hayResultado={proceso.resultado !== null}
        onAbrir={proceso.cargar}
        onGrabar={grabacion.estado === "inactivo" ? grabacion.iniciar : null}
        onDescargar={descargar}
        onCerrar={proceso.limpiar}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <BarraOperaciones activa={idOperacion} deshabilitada={procesando} onElegir={elegirOperacion} />
        <section className="flex h-[70vh] min-w-0 flex-col lg:h-auto lg:min-h-0 lg:flex-1">
          <LienzoVideo
            proceso={proceso}
            videoRef={videoRef}
            transporte={transporte}
            rango={datos.usaRango ? rango : null}
            onArchivos={recibirArchivos}
            grabacion={grabacion}
          />
        </section>
        <aside className="flex min-h-0 flex-col border-t border-black/[.08] bg-background lg:w-72 lg:shrink-0 lg:border-t-0 lg:border-l dark:border-white/[.1]">
          <PanelOperacion
            datos={datos}
            configuracion={configuracion}
            proceso={proceso}
            onProcesar={procesar}
            onDescargar={descargar}
          />
        </aside>
      </div>
    </div>
  );
}
