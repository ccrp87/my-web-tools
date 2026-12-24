"use client";

import { useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { AjustePista } from "../lib/edicion";
import { recortarPicos } from "../lib/onda";
import { FormaOnda } from "./FormaOnda";
import { useOnda } from "./useOnda";

/** Pista de audio tal como se dibuja en su carril. */
export interface CarrilPista {
  id: number;
  numero: number;
  archivo: File;
  /** Segundo del video abierto donde empieza a sonar. */
  inicio: number;
  /** Segundo del video abierto donde deja de sonar, o `null` si aún no se conoce. */
  fin: number | null;
  /** Parte elegida del archivo, en fracciones 0–1, o `null` si aún no se conoce la duración. */
  recorte: { desde: number; hasta: number } | null;
  /** Segundo del archivo desde el que suena. */
  desdeArchivo: number;
  /** Segundo del archivo hasta el que suena, o `null` hasta el final. */
  hastaArchivo: number | null;
  /** Duración del archivo, o `null` mientras se lee. */
  duracionArchivo: number | null;
}

interface CarrilesAudioProps {
  pistas: readonly CarrilPista[];
  /** Duración del video abierto (escala de la línea de tiempo). */
  duracion: number;
  /** Segundo del resultado exportado que corresponde a un segundo de la línea de tiempo (salta partes borradas, cuenta clips y velocidad). */
  aResultado: (segundos: number) => number;
  tiempo: number;
  deshabilitado: boolean;
  onCambiar: (id: number, ajuste: AjustePista) => void;
  onBuscar: (segundos: number) => void;
}

/** Píxeles que hay que mover el puntero para que un clic cuente como arrastre. */
const UMBRAL_ARRASTRE_PX: number = 3;
const PASO_TECLADO_SEGUNDOS: number = 0.1;
/** Parte mínima del audio que puede quedar al recortar. */
const LARGO_MINIMO_SEGUNDOS: number = 0.2;

type TipoAgarre = "mover" | "inicio" | "fin";

interface Agarre {
  tipo: TipoAgarre;
  pista: CarrilPista;
  clientX: number;
  movido: boolean;
}

/**
 * Ajuste al arrastrar `delta` segundos de la línea de tiempo: el cuerpo mueve
 * la pista; el borde izquierdo recorta el principio del audio (y la pista
 * empieza más tarde) y el derecho recorta el final. El audio avanza con el
 * resultado exportado, así que los bordes se convierten con `aResultado`
 * (las partes borradas no suenan y los clips sí).
 */
function ajusteArrastre(
  tipo: TipoAgarre,
  pista: CarrilPista,
  delta: number,
  aResultado: (segundos: number) => number,
  duracion: number,
): AjustePista {
  const destino: number = Math.min(duracion, Math.max(0, (tipo === "fin" ? (pista.fin ?? pista.inicio) : pista.inicio) + delta));
  if (tipo === "mover") {
    return { posicion: destino };
  }
  const total: number | null = pista.duracionArchivo;
  let hasta: number = pista.hastaArchivo ?? total ?? Number.POSITIVE_INFINITY;
  // Si la pista se corta al final del video, el borde derecho es ese corte, no el final del audio.
  if (pista.fin !== null && pista.fin >= duracion - 0.01) {
    hasta = Math.min(hasta, pista.desdeArchivo + aResultado(pista.fin) - aResultado(pista.inicio));
  }
  if (tipo === "inicio") {
    const pedido: number = pista.desdeArchivo + aResultado(destino) - aResultado(pista.inicio);
    const desde: number = Math.min(hasta - LARGO_MINIMO_SEGUNDOS, Math.max(0, pedido));
    // Si el recorte topa (principio del archivo o largo mínimo), la pista no se desplaza.
    return { recorteInicio: Number(desde.toFixed(2)), posicion: desde === pedido ? destino : pista.inicio };
  }
  if (total === null || pista.fin === null) {
    return {};
  }
  const fin: number = Math.min(total, Math.max(pista.desdeArchivo + LARGO_MINIMO_SEGUNDOS, hasta + aResultado(destino) - aResultado(pista.fin)));
  return { recorteFin: fin >= total - 0.01 ? null : Number(fin.toFixed(2)) };
}

/**
 * Carriles bajo la línea de tiempo, uno por pista de audio: una barra verde
 * desde donde empieza hasta donde acaba, con su forma de onda. La barra se
 * arrastra (o ← y → con foco) para moverla y sus bordes recortan el audio;
 * un clic mueve el cabezal.
 */
export function CarrilesAudio({ pistas, duracion, aResultado, tiempo, deshabilitado, onCambiar, onBuscar }: CarrilesAudioProps): React.JSX.Element {
  const refCarriles = useRef<HTMLDivElement | null>(null);
  const refAgarre = useRef<Agarre | null>(null);

  const porcentaje = (segundos: number): number => (duracion > 0 ? Math.min(100, Math.max(0, (segundos / duracion) * 100)) : 0);

  const segundosPorPixel = (): number => {
    const ancho: number = refCarriles.current?.getBoundingClientRect().width ?? 0;
    return ancho > 0 ? duracion / ancho : 0;
  };

  const tiempoEn = (clientX: number): number => {
    const caja: DOMRect | undefined = refCarriles.current?.getBoundingClientRect();
    if (!caja || caja.width <= 0) {
      return 0;
    }
    return Math.min(duracion, Math.max(0, ((clientX - caja.left) / caja.width) * duracion));
  };

  const empezar = (tipo: TipoAgarre, pista: CarrilPista, evento: ReactPointerEvent<HTMLElement>): void => {
    if (deshabilitado || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    refCarriles.current?.setPointerCapture(evento.pointerId);
    refAgarre.current = { tipo, pista, clientX: evento.clientX, movido: false };
  };

  const mover = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const agarre: Agarre | null = refAgarre.current;
    if (!agarre) {
      return;
    }
    const desplazamiento: number = evento.clientX - agarre.clientX;
    if (!agarre.movido && Math.abs(desplazamiento) < UMBRAL_ARRASTRE_PX) {
      return;
    }
    agarre.movido = true;
    onCambiar(agarre.pista.id, ajusteArrastre(agarre.tipo, agarre.pista, desplazamiento * segundosPorPixel(), aResultado, duracion));
  };

  const soltar = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const agarre: Agarre | null = refAgarre.current;
    if (agarre && !agarre.movido && agarre.tipo === "mover") {
      onBuscar(tiempoEn(evento.clientX));
    }
    refAgarre.current = null;
  };

  const teclear = (tipo: TipoAgarre, pista: CarrilPista, evento: ReactKeyboardEvent<HTMLElement>): void => {
    if (deshabilitado) {
      return;
    }
    const delta: number = evento.key === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : evento.key === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      onCambiar(pista.id, ajusteArrastre(tipo, pista, delta, aResultado, duracion));
    }
  };

  return (
    <div
      ref={refCarriles}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={soltar}
      className={`relative mx-1.5 mt-1 flex touch-none flex-col gap-1 ${deshabilitado ? "opacity-60" : ""}`}
    >
      {pistas.map((pista: CarrilPista) => (
        <div key={pista.id} data-menu-linea="" data-menu-video={`pista:${pista.id}`} className="relative h-8 rounded bg-black/[.04] dark:bg-white/[.05]">
          <BarraPista
            pista={pista}
            izquierda={porcentaje(pista.inicio)}
            ancho={Math.max(0.6, porcentaje(pista.fin ?? duracion) - porcentaje(pista.inicio))}
            deshabilitado={deshabilitado}
            onEmpezar={(tipo: TipoAgarre, evento: ReactPointerEvent<HTMLElement>): void => empezar(tipo, pista, evento)}
            onTeclear={(tipo: TipoAgarre, evento: ReactKeyboardEvent<HTMLElement>): void => teclear(tipo, pista, evento)}
          />
        </div>
      ))}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-red-500/70"
        style={{ left: `${porcentaje(tiempo)}%` }}
      />
    </div>
  );
}

interface BarraPistaProps {
  pista: CarrilPista;
  izquierda: number;
  ancho: number;
  deshabilitado: boolean;
  onEmpezar: (tipo: TipoAgarre, evento: ReactPointerEvent<HTMLElement>) => void;
  onTeclear: (tipo: TipoAgarre, evento: ReactKeyboardEvent<HTMLElement>) => void;
}

const CLASE_BORDE: string =
  "absolute inset-y-0 z-10 w-2.5 cursor-ew-resize touch-none bg-emerald-600/70 hover:bg-emerald-600 focus:bg-emerald-600 focus:outline-none";

function BarraPista({ pista, izquierda, ancho, deshabilitado, onEmpezar, onTeclear }: BarraPistaProps): React.JSX.Element {
  const picos: number[] | null = useOnda(pista.archivo);
  const visibles: number[] = picos && pista.recorte ? recortarPicos(picos, pista.recorte.desde, pista.recorte.hasta) : [];
  const nombre: string = pista.archivo.name;
  const indiceTab: number = deshabilitado ? -1 : 0;
  return (
    <div
      className={`absolute inset-y-0 overflow-hidden rounded border border-emerald-600 bg-emerald-500/25 text-emerald-700 select-none dark:bg-emerald-500/20 dark:text-emerald-300 ${
        pista.fin === null ? "border-dashed" : ""
      }`}
      style={{ left: `${izquierda}%`, width: `${ancho}%` }}
    >
      <div
        role="slider"
        aria-label={`Inicio de la pista ${pista.numero}: ${nombre}`}
        aria-valuetext={formatearTiempoPreciso(pista.inicio)}
        aria-valuenow={Math.round(pista.inicio)}
        aria-disabled={deshabilitado}
        tabIndex={indiceTab}
        title={`Pista ${pista.numero}: ${nombre}. Suena de ${formatearTiempoPreciso(pista.inicio)}${
          pista.fin === null ? "" : ` a ${formatearTiempoPreciso(pista.fin)}`
        }. Arrastra para moverla; arrastra sus bordes para recortar el audio`}
        onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => onEmpezar("mover", evento)}
        onKeyDown={(evento: ReactKeyboardEvent<HTMLElement>): void => onTeclear("mover", evento)}
        className="absolute inset-0 cursor-grab focus:outline-2 focus:-outline-offset-2 focus:outline-emerald-500 active:cursor-grabbing"
      >
        <FormaOnda picos={visibles} className="opacity-70" />
        <span className="pointer-events-none absolute top-0 left-3 max-w-full truncate text-[10px] leading-4 font-semibold text-emerald-900 dark:text-emerald-100">
          ♪{pista.numero} {nombre}
        </span>
      </div>
      <span
        role="slider"
        aria-label={`Recortar el principio de la pista ${pista.numero}`}
        aria-valuetext={formatearTiempoPreciso(pista.desdeArchivo)}
        aria-valuenow={Math.round(pista.desdeArchivo)}
        tabIndex={indiceTab}
        title="Arrastra para recortar el principio del audio"
        onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => onEmpezar("inicio", evento)}
        onKeyDown={(evento: ReactKeyboardEvent<HTMLElement>): void => onTeclear("inicio", evento)}
        className={`${CLASE_BORDE} left-0`}
      />
      {pista.duracionArchivo !== null && (
        <span
          role="slider"
          aria-label={`Recortar el final de la pista ${pista.numero}`}
          aria-valuetext={formatearTiempoPreciso(pista.hastaArchivo ?? pista.duracionArchivo)}
          aria-valuenow={Math.round(pista.hastaArchivo ?? pista.duracionArchivo)}
          tabIndex={indiceTab}
          title="Arrastra para recortar el final del audio"
          onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => onEmpezar("fin", evento)}
          onKeyDown={(evento: ReactKeyboardEvent<HTMLElement>): void => onTeclear("fin", evento)}
          className={`${CLASE_BORDE} right-0`}
        />
      )}
    </div>
  );
}
