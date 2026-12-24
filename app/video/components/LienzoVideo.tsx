"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, RefObject } from "react";
import { ZonaArchivos } from "../../imagen/components/ZonaArchivos";
import { finPistaEnVideo, segundoEnResultado, transformacionCss } from "../lib/edicion";
import type { AjustePista, ClipUnido, Edicion, PistaAudio, Tramo } from "../lib/edicion";
import { textoEfecto } from "../lib/efectos";
import type { EfectoTramo } from "../lib/efectos";
import type { DatosAnotacion, EstiloDibujo } from "../lib/anotaciones";
import type { AjusteCapa } from "../lib/capas";
import type { Cue } from "../lib/subtitulos";
import { ACCEPT_VIDEO, DESCRIPCION_FORMATOS_VIDEO, formatearTiempoPreciso, isAcceptedVideoFile } from "../lib/archivos";
import { CLASE_BOTON, CLASE_BOTON_ICONO } from "./Controles";
import { CapasPrevia } from "./CapasPrevia";
import { CarrilesAudio } from "./CarrilesAudio";
import { CarrilesCapas } from "./CarrilesCapas";
import type { CarrilPista } from "./CarrilesAudio";
import { IconoVideo } from "./IconoVideo";
import { LineaTiempo } from "./LineaTiempo";
import type { MarcaClip, MarcaEfecto } from "./LineaTiempo";
import { VistaGrabacion } from "./VistaGrabacion";
import type { FuenteGrabacion, Grabacion } from "./useGrabacion";
import type { ProcesoVideo } from "./useProcesoVideo";
import type { Rango } from "./useRango";
import type { Dimensiones, Transporte } from "./useTransporte";

interface LienzoVideoProps {
  proceso: ProcesoVideo;
  videoRef: RefObject<HTMLVideoElement | null>;
  transporte: Transporte;
  rango: Rango;
  /** Edición acumulada que la vista previa muestra en vivo. */
  edicion: Edicion;
  /** Tramo que se exporta (el marcado, o el video entero). */
  tramo: Tramo;
  onArchivos: (aceptados: File[], rechazados: number) => void;
  grabacion: Grabacion;
  /** Cambia el punto donde entra un clip insertado. */
  onMoverClip: (id: number, posicion: number) => void;
  /** Mueve o recorta una pista de audio. */
  onCambiarPista: (id: number, ajuste: AjustePista) => void;
  /** Reemplaza las partes eliminadas (al moverlas, estirarlas, recuperarlas o marcar una nueva). */
  onCambiarEliminados: (eliminados: readonly Tramo[]) => void;
  /** Capa superpuesta elegida, o `null`. */
  capaActiva: number | null;
  onElegirCapa: (id: number) => void;
  /** Mueve, redimensiona o cambia el intervalo de una capa superpuesta. */
  onCambiarCapa: (id: number, ajuste: AjusteCapa) => void;
  /** Herramienta de dibujo activa sobre la vista previa, o `null`. */
  dibujo: EstiloDibujo | null;
  onCrearAnotacion: (datos: DatosAnotacion) => void;
}

/** Marcas de los clips; los de «al final» se dibujan al final del video para poder arrastrarlos. */
function marcasClips(clips: readonly ClipUnido[], duracion: number): MarcaClip[] {
  return clips.map(
    (clip: ClipUnido, indice: number): MarcaClip => ({
      id: clip.id,
      numero: indice + 1,
      nombre: clip.archivo.name,
      posicion: clip.posicion ?? duracion,
      alFinal: clip.posicion === null,
    }),
  );
}

/** Carriles de las pistas de audio: dónde empieza y acaba cada una en el video abierto. */
function carrilesPistas(tramo: Tramo, edicion: Edicion): CarrilPista[] {
  return edicion.pistasAudio.map(
    (pista: PistaAudio, indice: number): CarrilPista => ({
      id: pista.id,
      numero: indice + 1,
      archivo: pista.archivo,
      inicio: pista.posicion,
      fin: finPistaEnVideo(tramo, edicion, pista),
      desdeArchivo: pista.recorteInicio,
      hastaArchivo: pista.recorteFin,
      duracionArchivo: pista.duracion,
      recorte: pista.duracion ? { desde: pista.recorteInicio / pista.duracion, hasta: (pista.recorteFin ?? pista.duracion) / pista.duracion } : null,
    }),
  );
}

/** Zona central: vista previa del video sobre el fondo del lienzo y la barra de transporte con la línea de tiempo. */
export function LienzoVideo({
  proceso,
  videoRef,
  transporte,
  rango,
  edicion,
  tramo,
  onArchivos,
  grabacion,
  onMoverClip,
  onCambiarPista,
  onCambiarEliminados,
  capaActiva,
  onElegirCapa,
  onCambiarCapa,
  dibujo,
  onCrearAnotacion,
}: LienzoVideoProps): React.JSX.Element {
  const ocupado: boolean = proceso.estado === "procesando";
  const [modoBorrar, setModoBorrar] = useState<boolean>(false);
  const marcoRef = useRef<HTMLDivElement | null>(null);
  const marco: Dimensiones | null = useTamanoElemento(marcoRef, proceso.url);
  const { velocidad, conAudio, volumen } = edicion;

  // Velocidad y audio se aplican al propio <video>; también tras cargar otro archivo.
  useEffect(() => {
    const video: HTMLVideoElement | null = videoRef.current;
    if (!video) {
      return;
    }
    video.defaultPlaybackRate = velocidad;
    video.playbackRate = velocidad;
    video.muted = !conAudio;
    video.volume = Math.min(1, volumen);
  }, [videoRef, proceso.url, velocidad, conAudio, volumen]);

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

  const fijarEntrada = (): void => rango.fijar(transporte.leerTiempo(), rango.fin);
  const fijarSalida = (): void => rango.fijar(rango.inicio, transporte.leerTiempo());
  const aResultado = (segundos: number): number => segundoEnResultado(tramo, edicion, segundos);
  const subtitulo: Cue | undefined = edicion.subtitulos?.cues.find(
    (cue: Cue): boolean => transporte.tiempo >= cue.inicio && transporte.tiempo < cue.fin,
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div ref={marcoRef} className="lienzo-fondo relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4">
        <video
          ref={videoRef}
          src={proceso.url}
          playsInline
          preload="metadata"
          onClick={transporte.alternar}
          {...transporte.eventos}
          style={estiloVista(edicion, transporte.dimensiones, marco)}
          className="max-h-full max-w-full cursor-pointer rounded-sm bg-black shadow-lg"
        />
        <CapasPrevia
          capas={edicion.capas}
          tiempo={transporte.tiempo}
          reproduciendo={transporte.reproduciendo}
          videoRef={videoRef}
          marcoRef={marcoRef}
          claveMedida={`${edicion.rotacion}|${transporte.dimensiones?.ancho ?? 0}x${transporte.dimensiones?.alto ?? 0}|${marco?.ancho ?? 0}x${marco?.alto ?? 0}`}
          capaActiva={capaActiva}
          deshabilitado={ocupado}
          aResultado={aResultado}
          onElegir={onElegirCapa}
          onCambiar={onCambiarCapa}
          dibujo={dibujo}
          onCrearAnotacion={onCrearAnotacion}
        />
        {subtitulo && (
          <p className="pointer-events-none absolute inset-x-4 bottom-6 text-center">
            <span className="rounded bg-black/75 box-decoration-clone px-2 py-0.5 text-[15px] leading-7 whitespace-pre-line text-white">
              {subtitulo.texto}
            </span>
          </p>
        )}
      </div>
      <div className="shrink-0 border-t border-black/[.08] bg-background px-2 pt-1.5 pb-6 dark:border-white/[.1]">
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
          <div className="ml-auto flex flex-wrap items-center gap-1">
            <button
              type="button"
              disabled={ocupado}
              aria-pressed={modoBorrar}
              onClick={(): void => setModoBorrar((activo: boolean): boolean => !activo)}
              title="Arrastra en la línea de tiempo para marcar la zona que se borra (también Mayús+arrastrar)"
              className={`${CLASE_BOTON} ${modoBorrar ? "border-red-600 bg-red-600 text-white hover:bg-red-700 dark:border-red-500 dark:bg-red-600" : ""}`}
            >
              Borrar zona
            </button>
            <button type="button" disabled={ocupado} onClick={fijarEntrada} title="Marca la entrada en el cabezal (I)" className={CLASE_BOTON}>
              Entrada <kbd className="text-[10px] text-zinc-500">I</kbd>
            </button>
            <button type="button" disabled={ocupado} onClick={fijarSalida} title="Marca la salida en el cabezal (O)" className={CLASE_BOTON}>
              Salida <kbd className="text-[10px] text-zinc-500">O</kbd>
            </button>
            <span className="px-1 text-[11px] tabular-nums text-zinc-500 dark:text-zinc-400">
              {formatearTiempoPreciso(rango.inicio)} – {formatearTiempoPreciso(rango.fin)}
              {rango.valido ? ` (${formatearTiempoPreciso(rango.fin - rango.inicio)})` : ""}
            </span>
          </div>
        </div>
        <div className="pt-2">
          <LineaTiempo
            duracion={proceso.duracion}
            tiempo={transporte.tiempo}
            onBuscar={transporte.buscar}
            rango={rango}
            deshabilitado={ocupado}
            eliminados={edicion.eliminados}
            efectos={edicion.efectosTramo.map(
              (efecto: EfectoTramo): MarcaEfecto => ({ id: efecto.id, inicio: efecto.inicio, fin: efecto.fin, texto: textoEfecto(efecto) }),
            )}
            clips={marcasClips(edicion.clips, proceso.duracion)}
            onMoverClip={onMoverClip}
            onCambiarEliminados={onCambiarEliminados}
            modoBorrar={modoBorrar}
          />
          {edicion.pistasAudio.length > 0 && (
            <CarrilesAudio
              pistas={carrilesPistas(tramo, edicion)}
              duracion={proceso.duracion}
              tiempo={transporte.tiempo}
              deshabilitado={ocupado}
              aResultado={aResultado}
              onCambiar={onCambiarPista}
              onBuscar={transporte.buscar}
            />
          )}
          {edicion.capas.length > 0 && (
            <CarrilesCapas
              capas={edicion.capas}
              duracion={proceso.duracion}
              tiempo={transporte.tiempo}
              capaActiva={capaActiva}
              deshabilitado={ocupado}
              onElegir={onElegirCapa}
              onCambiar={onCambiarCapa}
              onBuscar={transporte.buscar}
            />
          )}
        </div>
      </div>
    </div>
  );
}

/** Tamaño del contenido de un elemento, actualizado al redimensionarse; `clave` vuelve a observarlo. */
function useTamanoElemento(elementoRef: RefObject<HTMLElement | null>, clave: string | null): Dimensiones | null {
  const [tamano, setTamano] = useState<Dimensiones | null>(null);
  useEffect(() => {
    const elemento: HTMLElement | null = elementoRef.current;
    if (!elemento) {
      return;
    }
    const observador: ResizeObserver = new ResizeObserver((entradas: ResizeObserverEntry[]): void => {
      const caja: DOMRectReadOnly = entradas[0].contentRect;
      setTamano({ ancho: caja.width, alto: caja.height });
    });
    observador.observe(elemento);
    return (): void => observador.disconnect();
  }, [elementoRef, clave]);
  return tamano;
}

/**
 * Giro y volteo en vivo. Con 90° o 270° el video tumbado se encoge para caber
 * en el marco, porque una transformación CSS no cambia el tamaño que ocupa.
 */
function estiloVista(edicion: Edicion, video: Dimensiones | null, marco: Dimensiones | null): CSSProperties | undefined {
  const transform: string | undefined = transformacionCss(edicion);
  if (!transform) {
    return undefined;
  }
  if (!video || !marco) {
    return { transform };
  }
  const tumbado: boolean = edicion.rotacion === 90 || edicion.rotacion === 270;
  const anchoVisible: number = tumbado ? video.alto : video.ancho;
  const altoVisible: number = tumbado ? video.ancho : video.alto;
  const escala: number = Math.min(marco.ancho / anchoVisible, marco.alto / altoVisible, 1);
  return { transform, width: video.ancho * escala, height: video.alto * escala, maxWidth: "none", maxHeight: "none" };
}
