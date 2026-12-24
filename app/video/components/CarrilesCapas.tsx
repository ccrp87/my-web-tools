"use client";

import { useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { formatearTiempoPreciso } from "../lib/archivos";
import { nombreCapa } from "../lib/capas";
import type { AjusteCapa, Capa } from "../lib/capas";

interface CarrilesCapasProps {
  capas: readonly Capa[];
  /** Duración del video abierto (escala de la línea de tiempo). */
  duracion: number;
  tiempo: number;
  capaActiva: number | null;
  deshabilitado: boolean;
  onElegir: (id: number) => void;
  onCambiar: (id: number, ajuste: AjusteCapa) => void;
  onBuscar: (segundos: number) => void;
}

/** Píxeles que hay que mover el puntero para que un clic cuente como arrastre. */
const UMBRAL_ARRASTRE_PX: number = 3;
const PASO_TECLADO_SEGUNDOS: number = 0.1;

type TipoAgarre = "mover" | "inicio" | "fin";

interface Agarre {
  tipo: TipoAgarre;
  capa: Capa;
  clientX: number;
  movido: boolean;
}

/** Nuevo intervalo al arrastrar `delta` segundos: el cuerpo mueve la capa entera y cada borde cambia ese extremo. */
function ajusteArrastre(tipo: TipoAgarre, capa: Capa, delta: number, duracion: number): AjusteCapa {
  if (tipo === "inicio") {
    return { inicio: capa.inicio + delta };
  }
  if (tipo === "fin") {
    return { fin: capa.fin + delta };
  }
  const largo: number = capa.fin - capa.inicio;
  const inicio: number = Math.min(duracion - largo, Math.max(0, capa.inicio + delta));
  return { inicio, fin: inicio + largo };
}

const CLASE_BORDE: string =
  "absolute inset-y-0 z-10 w-2 cursor-ew-resize touch-none bg-violet-600/60 hover:bg-violet-600 focus:bg-violet-600 focus:outline-none";

/**
 * Carriles de las capas superpuestas bajo la línea de tiempo: una barra
 * violeta por capa desde donde aparece hasta donde desaparece. La barra se
 * arrastra (o ← y → con foco) para moverla y sus bordes cambian el intervalo;
 * un clic la elige y mueve el cabezal.
 */
export function CarrilesCapas({ capas, duracion, tiempo, capaActiva, deshabilitado, onElegir, onCambiar, onBuscar }: CarrilesCapasProps): React.JSX.Element {
  const refCarriles = useRef<HTMLDivElement | null>(null);
  const refAgarre = useRef<Agarre | null>(null);
  const indiceTab: number = deshabilitado ? -1 : 0;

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

  const empezar = (tipo: TipoAgarre, capa: Capa, evento: ReactPointerEvent<HTMLElement>): void => {
    if (deshabilitado || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    refCarriles.current?.setPointerCapture(evento.pointerId);
    refAgarre.current = { tipo, capa, clientX: evento.clientX, movido: false };
    onElegir(capa.id);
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
    onCambiar(agarre.capa.id, ajusteArrastre(agarre.tipo, agarre.capa, desplazamiento * segundosPorPixel(), duracion));
  };

  const soltar = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const agarre: Agarre | null = refAgarre.current;
    if (agarre && !agarre.movido && agarre.tipo === "mover") {
      onBuscar(tiempoEn(evento.clientX));
    }
    refAgarre.current = null;
  };

  const teclear = (tipo: TipoAgarre, capa: Capa, evento: ReactKeyboardEvent<HTMLElement>): void => {
    if (deshabilitado) {
      return;
    }
    const delta: number = evento.key === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : evento.key === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      onCambiar(capa.id, ajusteArrastre(tipo, capa, delta, duracion));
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
      {capas.map((capa: Capa) => {
        const nombre: string = nombreCapa(capa);
        const elegida: boolean = capa.id === capaActiva;
        return (
          <div key={capa.id} data-menu-linea="" data-menu-video={`capa:${capa.id}`} className="relative h-6 rounded bg-black/[.04] dark:bg-white/[.05]">
            <div
              className={`absolute inset-y-0 overflow-hidden rounded border text-violet-800 select-none dark:text-violet-200 ${
                elegida ? "border-violet-600 bg-violet-500/40" : "border-violet-500/70 bg-violet-500/20"
              }`}
              style={{ left: `${porcentaje(capa.inicio)}%`, width: `${Math.max(0.6, porcentaje(capa.fin) - porcentaje(capa.inicio))}%` }}
            >
              <div
                role="slider"
                aria-label={`Capa ${nombre}`}
                aria-valuetext={`${formatearTiempoPreciso(capa.inicio)} a ${formatearTiempoPreciso(capa.fin)}`}
                aria-valuenow={Math.round(capa.inicio)}
                aria-disabled={deshabilitado}
                tabIndex={indiceTab}
                title={`${nombre}: de ${formatearTiempoPreciso(capa.inicio)} a ${formatearTiempoPreciso(capa.fin)}. Arrastra para moverla; arrastra sus bordes para cambiar cuándo aparece y desaparece`}
                onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => empezar("mover", capa, evento)}
                onKeyDown={(evento: ReactKeyboardEvent<HTMLElement>): void => teclear("mover", capa, evento)}
                className="absolute inset-0 cursor-grab focus:outline-2 focus:-outline-offset-2 focus:outline-violet-500 active:cursor-grabbing"
              >
                <span className="pointer-events-none absolute top-0 left-2.5 max-w-full truncate text-[10px] leading-[22px] font-semibold">{nombre}</span>
              </div>
              {(["inicio", "fin"] as const).map((borde: "inicio" | "fin") => (
                <span
                  key={borde}
                  role="slider"
                  aria-label={`${borde === "inicio" ? "Inicio" : "Final"} de la capa ${nombre}`}
                  aria-valuetext={formatearTiempoPreciso(capa[borde])}
                  aria-valuenow={Math.round(capa[borde])}
                  tabIndex={indiceTab}
                  title={borde === "inicio" ? "Arrastra para cambiar cuándo aparece" : "Arrastra para cambiar cuándo desaparece"}
                  onPointerDown={(evento: ReactPointerEvent<HTMLElement>): void => empezar(borde, capa, evento)}
                  onKeyDown={(evento: ReactKeyboardEvent<HTMLElement>): void => teclear(borde, capa, evento)}
                  className={`${CLASE_BORDE} ${borde === "inicio" ? "left-0" : "right-0"}`}
                />
              ))}
            </div>
          </div>
        );
      })}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 z-20 w-0.5 -translate-x-1/2 bg-red-500/70"
        style={{ left: `${porcentaje(tiempo)}%` }}
      />
    </div>
  );
}
