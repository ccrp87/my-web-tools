"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, PointerEvent as ReactPointerEvent, RefObject } from "react";
import { capaVisible, COLOR_FONDO_TEXTO, FUENTE_TEXTO, MEDIDAS_TEXTO, PESO_TEXTO } from "../lib/capas";
import type { AjusteCapa, Capa, CapaAnotacion, CapaImagen, CapaVideo } from "../lib/capas";
import { anotacionDesdeArrastre, cajaAnotacion } from "../lib/anotaciones";
import type { CajaPx, DatosAnotacion, EstiloDibujo, Marco } from "../lib/anotaciones";
import { LienzoAnotacion } from "./LienzoAnotacion";

/** Caja del fotograma visible (ya girado) dentro del marco, en píxeles. */
interface CajaFotograma {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface CapasPreviaProps {
  capas: readonly Capa[];
  /** Segundo actual del video abierto. */
  tiempo: number;
  reproduciendo: boolean;
  videoRef: RefObject<HTMLVideoElement | null>;
  marcoRef: RefObject<HTMLDivElement | null>;
  /** Cambia cuando el video puede haber cambiado de tamaño o de giro. */
  claveMedida: string;
  capaActiva: number | null;
  deshabilitado: boolean;
  /** Segundo del resultado que corresponde a un segundo del video abierto. */
  aResultado: (segundos: number) => number;
  onElegir: (id: number) => void;
  onCambiar: (id: number, ajuste: AjusteCapa) => void;
  /** Herramienta de dibujo activa: arrastrar sobre el fotograma crea una anotación. */
  dibujo: EstiloDibujo | null;
  onCrearAnotacion: (datos: DatosAnotacion) => void;
}

type TipoAgarre = "mover" | "tamano";

interface Agarre {
  tipo: TipoAgarre;
  capa: Capa;
  clientX: number;
  clientY: number;
  /** Ancho y alto del elemento al empezar, para escalar en proporción. */
  anchoPx: number;
  altoPx: number;
}

/** Mide dónde está el fotograma visible del video dentro del marco y lo vuelve a medir al redimensionarse. */
function useCajaFotograma(videoRef: RefObject<HTMLVideoElement | null>, marcoRef: RefObject<HTMLDivElement | null>, clave: string): CajaFotograma | null {
  const [caja, setCaja] = useState<CajaFotograma | null>(null);
  useEffect(() => {
    const video: HTMLVideoElement | null = videoRef.current;
    const marco: HTMLDivElement | null = marcoRef.current;
    if (!video || !marco) {
      return;
    }
    const medir = (): void => {
      const cajaVideo: DOMRect = video.getBoundingClientRect();
      const cajaMarco: DOMRect = marco.getBoundingClientRect();
      setCaja({ left: cajaVideo.left - cajaMarco.left, top: cajaVideo.top - cajaMarco.top, width: cajaVideo.width, height: cajaVideo.height });
    };
    medir();
    const observador: ResizeObserver = new ResizeObserver(medir);
    observador.observe(video);
    observador.observe(marco);
    // Las transformaciones CSS (giro) no avisan al observador: se mide también tras la transición.
    video.addEventListener("loadedmetadata", medir);
    return (): void => {
      observador.disconnect();
      video.removeEventListener("loadedmetadata", medir);
    };
  }, [videoRef, marcoRef, clave]);
  return caja;
}

/**
 * Capas superpuestas sobre la vista previa, con la misma posición y tamaño
 * relativos que tendrán al exportar. Se arrastran para moverlas y su esquina
 * inferior derecha cambia el tamaño.
 */
export function CapasPrevia({
  capas,
  tiempo,
  reproduciendo,
  videoRef,
  marcoRef,
  claveMedida,
  capaActiva,
  deshabilitado,
  aResultado,
  onElegir,
  onCambiar,
  dibujo,
  onCrearAnotacion,
}: CapasPreviaProps): React.JSX.Element | null {
  const caja: CajaFotograma | null = useCajaFotograma(videoRef, marcoRef, claveMedida);
  const refAgarre = useRef<Agarre | null>(null);
  const visibles: Capa[] = capas.filter((capa: Capa): boolean => capaVisible(capa, tiempo));
  if (!caja || caja.width <= 0 || (visibles.length === 0 && dibujo === null)) {
    return null;
  }
  const marco: Marco = { ancho: caja.width, alto: caja.height };

  const empezar = (tipo: TipoAgarre, capa: Capa, evento: ReactPointerEvent<HTMLElement>): void => {
    if (deshabilitado || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    evento.preventDefault();
    const elemento: HTMLElement | null = (evento.currentTarget.closest("[data-capa]") as HTMLElement | null) ?? evento.currentTarget;
    const medida: DOMRect = elemento.getBoundingClientRect();
    evento.currentTarget.setPointerCapture(evento.pointerId);
    refAgarre.current = { tipo, capa, clientX: evento.clientX, clientY: evento.clientY, anchoPx: medida.width, altoPx: medida.height };
    onElegir(capa.id);
  };

  const mover = (evento: ReactPointerEvent<HTMLElement>): void => {
    const agarre: Agarre | null = refAgarre.current;
    if (!agarre) {
      return;
    }
    const dx: number = evento.clientX - agarre.clientX;
    const dy: number = evento.clientY - agarre.clientY;
    const { capa } = agarre;
    if (agarre.tipo === "mover") {
      onCambiar(capa.id, { x: capa.x + dx / caja.width, y: capa.y + dy / caja.height });
    } else if (capa.tipo === "texto") {
      onCambiar(capa.id, { tamano: capa.tamano * Math.max(0.1, (agarre.altoPx + dy) / agarre.altoPx) });
    } else if (capa.tipo === "forma") {
      // El asa está en el extremo final: mueve ese extremo (o la esquina inferior derecha).
      onCambiar(capa.id, { ancho: capa.ancho + dx / caja.width, alto: capa.alto + dy / caja.height });
    } else if (capa.tipo !== "trazo") {
      onCambiar(capa.id, { ancho: capa.ancho * Math.max(0.1, (agarre.anchoPx + dx) / agarre.anchoPx) });
    }
  };

  const soltar = (): void => {
    refAgarre.current = null;
  };

  return (
    <div className="pointer-events-none absolute overflow-hidden" style={{ left: caja.left, top: caja.top, width: caja.width, height: caja.height }}>
      {visibles.map((capa: Capa) => {
        const elegida: boolean = capa.id === capaActiva;
        const cajaDibujo: CajaPx | null = capa.tipo === "forma" || capa.tipo === "trazo" ? cajaAnotacion(capa, marco) : null;
        const posicion: CSSProperties = cajaDibujo
          ? { left: cajaDibujo.x, top: cajaDibujo.y }
          : { left: capa.x * caja.width, top: capa.y * caja.height };
        return (
          <div
            key={capa.id}
            data-capa=""
            data-menu-video={`capa:${capa.id}`}
            onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => empezar("mover", capa, evento)}
            onPointerMove={mover}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            onClick={(evento: React.MouseEvent<HTMLElement>): void => evento.stopPropagation()}
            className={`pointer-events-auto absolute touch-none select-none ${deshabilitado ? "" : "cursor-move"} ${
              elegida ? "outline-2 outline-offset-1 outline-violet-500 outline-dashed" : "hover:outline-1 hover:outline-violet-400/70 hover:outline-dashed"
            }`}
            style={posicion}
          >
            {(capa.tipo === "forma" || capa.tipo === "trazo") && cajaDibujo ? (
              <LienzoAnotacion capa={capa} marco={marco} caja={cajaDibujo} />
            ) : capa.tipo === "texto" ? (
              <TextoCapa texto={capa.texto} tamanoPx={capa.tamano * caja.height} color={capa.color} fondo={capa.fondo} />
            ) : capa.tipo === "imagen" ? (
              <ImagenCapa capa={capa} anchoPx={capa.ancho * caja.width} />
            ) : capa.tipo === "video" ? (
              <VideoCapa capa={capa} anchoPx={capa.ancho * caja.width} tiempo={tiempo} reproduciendo={reproduciendo} aResultado={aResultado} />
            ) : null}
            {elegida && !deshabilitado && capa.tipo !== "trazo" && (
              <span
                aria-hidden="true"
                style={capa.tipo === "forma" && cajaDibujo ? estiloAsaForma(capa, marco, cajaDibujo) : undefined}
                onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => empezar("tamano", capa, evento)}
                onPointerMove={mover}
                onPointerUp={soltar}
                onPointerCancel={soltar}
                className="absolute -right-1.5 -bottom-1.5 h-3 w-3 cursor-nwse-resize rounded-sm border border-white bg-violet-500 shadow"
              />
            )}
          </div>
        );
      })}
      {dibujo && <ZonaDibujo estilo={dibujo} marco={marco} onCrear={onCrearAnotacion} />}
    </div>
  );
}

/** Coloca el asa de una forma en su extremo final (línea y flecha) o en la esquina inferior derecha. */
function estiloAsaForma(capa: CapaAnotacion & { tipo: "forma" }, marco: Marco, cajaDibujo: CajaPx): CSSProperties {
  return {
    left: (capa.x + capa.ancho) * marco.ancho - cajaDibujo.x - 6,
    top: (capa.y + capa.alto) * marco.alto - cajaDibujo.y - 6,
    right: "auto",
    bottom: "auto",
  };
}

/**
 * Superficie que cubre el fotograma mientras hay una herramienta de dibujo:
 * arrastrar dibuja la forma o el trazo y al soltar se crea la capa.
 */
function ZonaDibujo({ estilo, marco, onCrear }: { estilo: EstiloDibujo; marco: Marco; onCrear: (datos: DatosAnotacion) => void }): React.JSX.Element {
  const refRecorrido = useRef<number[] | null>(null);
  const [borrador, setBorrador] = useState<DatosAnotacion | null>(null);

  const punto = (evento: ReactPointerEvent<HTMLDivElement>): [number, number] => {
    const caja: DOMRect = evento.currentTarget.getBoundingClientRect();
    return [(evento.clientX - caja.left) / marco.ancho, (evento.clientY - caja.top) / marco.alto];
  };

  const empezar = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    if (evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    evento.currentTarget.setPointerCapture(evento.pointerId);
    refRecorrido.current = punto(evento);
  };

  const mover = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const recorrido: number[] | null = refRecorrido.current;
    if (!recorrido) {
      return;
    }
    recorrido.push(...punto(evento));
    setBorrador(anotacionDesdeArrastre(estilo, recorrido));
  };

  const soltar = (): void => {
    const recorrido: number[] | null = refRecorrido.current;
    refRecorrido.current = null;
    setBorrador(null);
    const datos: DatosAnotacion | null = recorrido ? anotacionDesdeArrastre(estilo, recorrido) : null;
    if (datos) {
      onCrear(datos);
    }
  };

  const vista: CapaAnotacion | null = borrador ? ({ ...borrador, id: -1, inicio: 0, fin: 0 } as CapaAnotacion) : null;
  const cajaVista: CajaPx | null = vista ? cajaAnotacion(vista, marco) : null;
  return (
    <div
      role="application"
      aria-label="Arrastra para dibujar"
      onPointerDown={empezar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      onClick={(evento: React.MouseEvent<HTMLDivElement>): void => evento.stopPropagation()}
      className="pointer-events-auto absolute inset-0 z-10 cursor-crosshair touch-none"
    >
      {vista && cajaVista && (
        <div className="pointer-events-none absolute" style={{ left: cajaVista.x, top: cajaVista.y }}>
          <LienzoAnotacion capa={vista} marco={marco} caja={cajaVista} />
        </div>
      )}
    </div>
  );
}

/** Texto con las mismas medidas que el PNG que se genera al exportar. */
function TextoCapa({ texto, tamanoPx, color, fondo }: { texto: string; tamanoPx: number; color: string; fondo: boolean }): React.JSX.Element {
  return (
    <div
      style={{
        fontFamily: FUENTE_TEXTO,
        fontWeight: PESO_TEXTO,
        fontSize: tamanoPx,
        lineHeight: MEDIDAS_TEXTO.interlineado,
        padding: `${MEDIDAS_TEXTO.rellenoY}em ${MEDIDAS_TEXTO.rellenoX}em`,
        borderRadius: `${MEDIDAS_TEXTO.radio}em`,
        background: fondo ? COLOR_FONDO_TEXTO : "transparent",
        textShadow: fondo ? "none" : `0 ${0.04 * tamanoPx}px ${0.12 * tamanoPx}px rgba(0, 0, 0, 0.7)`,
        color,
      }}
      className="text-center whitespace-pre"
    >
      {texto.length > 0 ? texto : " "}
    </div>
  );
}

/** Asigna al elemento la URL de un archivo mientras esté montado. */
function useUrlArchivo(elementoRef: RefObject<HTMLImageElement | HTMLVideoElement | null>, archivo: File): void {
  useEffect(() => {
    const elemento: HTMLImageElement | HTMLVideoElement | null = elementoRef.current;
    if (!elemento) {
      return;
    }
    const url: string = URL.createObjectURL(archivo);
    elemento.src = url;
    return (): void => {
      elemento.removeAttribute("src");
      URL.revokeObjectURL(url);
    };
  }, [elementoRef, archivo]);
}

function ImagenCapa({ capa, anchoPx }: { capa: CapaImagen; anchoPx: number }): React.JSX.Element {
  const refImagen = useRef<HTMLImageElement | null>(null);
  useUrlArchivo(refImagen, capa.archivo);
  return (
    // eslint-disable-next-line @next/next/no-img-element -- la imagen es un archivo local del usuario
    <img
      ref={refImagen}
      alt={capa.archivo.name}
      draggable={false}
      style={{ width: anchoPx, height: anchoPx * (capa.proporcion ?? 1) }}
      className="block object-fill"
    />
  );
}

/** Segundos de diferencia a partir de los que el video de la capa se vuelve a sincronizar. */
const DESFASE_MAXIMO: number = 0.3;

function VideoCapa({
  capa,
  anchoPx,
  tiempo,
  reproduciendo,
  aResultado,
}: {
  capa: CapaVideo;
  anchoPx: number;
  tiempo: number;
  reproduciendo: boolean;
  aResultado: (segundos: number) => number;
}): React.JSX.Element {
  const refVideo = useRef<HTMLVideoElement | null>(null);
  useUrlArchivo(refVideo, capa.archivo);
  const desplazamiento: number = aResultado(tiempo) - aResultado(capa.inicio);
  const terminado: boolean = capa.duracion !== null && desplazamiento >= capa.duracion;

  // El video de la capa sigue al principal: mismo punto relativo y mismo estado de reproducción.
  useEffect(() => {
    const video: HTMLVideoElement | null = refVideo.current;
    if (!video) {
      return;
    }
    if (Math.abs(video.currentTime - desplazamiento) > DESFASE_MAXIMO || !reproduciendo) {
      video.currentTime = Math.max(0, desplazamiento);
    }
    if (reproduciendo && video.paused && !terminado) {
      void video.play().catch((): void => undefined);
    } else if (!reproduciendo && !video.paused) {
      video.pause();
    }
  }, [desplazamiento, reproduciendo, terminado]);

  return (
    <video
      ref={refVideo}
      muted
      playsInline
      preload="auto"
      style={{ width: anchoPx, height: anchoPx * (capa.proporcion ?? 9 / 16), visibility: terminado ? "hidden" : "visible" }}
      className="block bg-black object-fill"
    />
  );
}
