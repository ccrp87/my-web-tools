"use client";

import { useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { Rango } from "./useRango";

type Arrastre = "cabezal" | "inicio" | "fin";

const PASO_TECLADO_SEGUNDOS: number = 0.5;

interface LineaTiempoProps {
  duracion: number;
  tiempo: number;
  onBuscar: (segundos: number) => void;
  /** Si se pasa, se muestran las asas del tramo y la zona fuera del tramo se atenúa. */
  rango?: Rango;
  deshabilitado?: boolean;
}

const CLASE_ASA: string =
  "absolute inset-y-0 z-10 w-3 -translate-x-1/2 cursor-ew-resize rounded-sm bg-amber-400 shadow focus:outline-2 focus:outline-offset-1 focus:outline-indigo-500 before:absolute before:inset-y-2 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-amber-900/50";

/**
 * Pista de la línea de tiempo: clic o arrastre para mover el cabezal y, con
 * `rango`, dos asas para marcar la entrada y la salida del tramo.
 */
export function LineaTiempo({ duracion, tiempo, onBuscar, rango, deshabilitado = false }: LineaTiempoProps): React.JSX.Element {
  const refPista = useRef<HTMLDivElement | null>(null);
  const refArrastre = useRef<Arrastre | null>(null);

  const porcentaje = (segundos: number): number => (duracion > 0 ? Math.min(100, Math.max(0, (segundos / duracion) * 100)) : 0);

  const tiempoEn = (clientX: number): number => {
    const pista: HTMLDivElement | null = refPista.current;
    if (!pista || duracion <= 0) {
      return 0;
    }
    const caja: DOMRect = pista.getBoundingClientRect();
    return Math.min(duracion, Math.max(0, ((clientX - caja.left) / caja.width) * duracion));
  };

  const aplicar = (arrastre: Arrastre, segundos: number): void => {
    const acotado: number = Math.min(duracion, Math.max(0, segundos));
    if (arrastre === "cabezal") {
      onBuscar(acotado);
    } else if (rango) {
      if (arrastre === "inicio") {
        rango.fijar(acotado, rango.fin);
      } else {
        rango.fijar(rango.inicio, acotado);
      }
      onBuscar(acotado);
    }
  };

  const empezar = (arrastre: Arrastre, evento: ReactPointerEvent<HTMLDivElement>): void => {
    if (deshabilitado || duracion <= 0) {
      return;
    }
    evento.stopPropagation();
    refPista.current?.setPointerCapture(evento.pointerId);
    refArrastre.current = arrastre;
    if (arrastre === "cabezal") {
      aplicar("cabezal", tiempoEn(evento.clientX));
    }
  };

  const mover = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    if (refArrastre.current) {
      aplicar(refArrastre.current, tiempoEn(evento.clientX));
    }
  };

  const soltar = (): void => {
    refArrastre.current = null;
  };

  const teclear = (asa: "inicio" | "fin", evento: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (deshabilitado || !rango) {
      return;
    }
    const actual: number = asa === "inicio" ? rango.inicio : rango.fin;
    const delta: number = evento.key === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : evento.key === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      aplicar(asa, actual + delta);
    }
  };

  const asa = (cual: "inicio" | "fin", valor: number, etiqueta: string): React.JSX.Element => (
    <div
      role="slider"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={Math.round(duracion)}
      aria-valuenow={Math.round(valor)}
      aria-valuetext={formatearTiempoPreciso(valor)}
      aria-disabled={deshabilitado}
      tabIndex={deshabilitado ? -1 : 0}
      title={`${etiqueta}: ${formatearTiempoPreciso(valor)}`}
      onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar(cual, evento)}
      onKeyDown={(evento: ReactKeyboardEvent<HTMLDivElement>): void => teclear(cual, evento)}
      style={{ left: `${porcentaje(valor)}%` }}
      className={CLASE_ASA}
    />
  );

  const pInicio: number = rango ? porcentaje(rango.inicio) : 0;
  const pFin: number = rango ? porcentaje(rango.fin) : 100;
  const marcas: number[] = duracion > 0 ? Array.from({ length: 11 }, (_: unknown, indice: number): number => indice * 10) : [];

  return (
    <div className={`flex flex-col gap-1 ${deshabilitado ? "opacity-60" : ""}`}>
      <div
        ref={refPista}
        onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("cabezal", evento)}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        aria-label="Línea de tiempo"
        className="relative mx-1.5 h-11 cursor-pointer touch-none select-none overflow-visible rounded-md bg-[repeating-linear-gradient(90deg,#c7d2fe_0_14px,#a5b4fc_14px_15px)] dark:bg-[repeating-linear-gradient(90deg,#312e81_0_14px,#3730a3_14px_15px)]"
      >
        {rango && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 rounded-l-md bg-zinc-900/45" style={{ width: `${pInicio}%` }} />
            <div className="pointer-events-none absolute inset-y-0 right-0 rounded-r-md bg-zinc-900/45" style={{ width: `${100 - pFin}%` }} />
            <div
              className="pointer-events-none absolute inset-y-0 border-y-2 border-amber-400 bg-amber-300/20"
              style={{ left: `${pInicio}%`, width: `${Math.max(0, pFin - pInicio)}%` }}
            />
            {asa("inicio", rango.inicio, "Entrada del tramo")}
            {asa("fin", rango.fin, "Salida del tramo")}
          </>
        )}
        <div
          aria-hidden="true"
          title="Arrastra para mover el cabezal"
          onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("cabezal", evento)}
          // Zona de agarre de 16 px (incluye el rombo superior); la línea roja va centrada dentro.
          className="absolute -inset-y-2.5 z-20 w-4 -translate-x-1/2 cursor-ew-resize touch-none"
          style={{ left: `${porcentaje(tiempo)}%` }}
        >
          <span className="pointer-events-none absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-red-500" />
          <span className="pointer-events-none absolute top-0 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-red-500 shadow" />
        </div>
      </div>
      <div className="relative mx-1.5 h-3.5 text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
        {marcas.map((marca: number) => (
          <span
            key={marca}
            className={`absolute ${marca === 0 ? "" : marca === 100 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${marca}%` }}
          >
            {marca % 20 === 0 ? formatearTiempoPreciso((marca / 100) * duracion).replace(/\.\d$/, "") : "·"}
          </span>
        ))}
      </div>
    </div>
  );
}
