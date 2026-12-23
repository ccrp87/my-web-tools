"use client";

import type { FocusEvent, KeyboardEvent } from "react";
import { formatearTiempoPreciso, leerTiempo } from "../lib/archivos";
import { CLASE_BOTON } from "./Controles";
import type { Rango } from "./useRango";

/** Margen para considerar que el tramo cubre el video entero. */
const MARGEN_COMPLETO_SEGUNDOS: number = 0.05;

/** Indica si el tramo abarca todo el video (no se ha marcado nada). */
export function tramoEsCompleto(rango: Rango, duracion: number): boolean {
  return rango.inicio <= MARGEN_COMPLETO_SEGUNDOS && rango.fin >= duracion - MARGEN_COMPLETO_SEGUNDOS;
}

interface CampoTiempoProps {
  etiqueta: string;
  tecla: string;
  valor: number;
  duracion: number;
  onFijar: (segundos: number) => void;
  onCabezal: () => void;
}

/** Tiempo editable (se aplica al salir del campo o con Enter) y botón para tomarlo del cabezal. */
function CampoTiempo({ etiqueta, tecla, valor, duracion, onFijar, onCabezal }: CampoTiempoProps): React.JSX.Element {
  const texto: string = formatearTiempoPreciso(valor);

  const aplicar = (evento: FocusEvent<HTMLInputElement>): void => {
    const leido: number | null = leerTiempo(evento.target.value);
    if (leido === null) {
      evento.target.value = texto;
      return;
    }
    onFijar(Math.min(duracion, leido));
  };

  const teclear = (evento: KeyboardEvent<HTMLInputElement>): void => {
    if (evento.key === "Enter") {
      evento.currentTarget.blur();
    } else if (evento.key === "Escape") {
      evento.currentTarget.value = texto;
      evento.currentTarget.blur();
    }
  };

  return (
    <div className="flex items-center gap-1.5">
      <label className="flex flex-1 items-center gap-2 text-[12px] text-zinc-700 dark:text-zinc-300">
        <span className="w-9">{etiqueta}</span>
        <input
          // La clave reinicia el campo cuando el valor cambia desde fuera (asas, cabezal).
          key={texto}
          type="text"
          inputMode="decimal"
          defaultValue={texto}
          onBlur={aplicar}
          onKeyDown={teclear}
          aria-label={`${etiqueta} del tramo (m:ss.d)`}
          className="h-7 w-full min-w-0 rounded-md border border-black/[.1] bg-background px-2 text-[12px] tabular-nums focus:outline-2 focus:outline-indigo-500 dark:border-white/[.15]"
        />
      </label>
      <button type="button" onClick={onCabezal} title={`Usa la posición del cabezal (${tecla})`} className={CLASE_BOTON}>
        Cabezal <kbd className="text-[10px] text-zinc-500">{tecla}</kbd>
      </button>
    </div>
  );
}

interface AjusteTramoProps {
  rango: Rango;
  duracion: number;
  leerCabezal: () => number;
  /** Texto de lo que pasa con el tramo (p. ej. «Se conserva solo esta parte»). */
  explicacion: string;
}

/** Sección del panel para fijar el tramo con precisión: inicio, fin y duración resultante. */
export function AjusteTramo({ rango, duracion, leerCabezal, explicacion }: AjusteTramoProps): React.JSX.Element {
  const longitud: number = Math.max(0, rango.fin - rango.inicio);
  const completo: boolean = tramoEsCompleto(rango, duracion);

  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] text-zinc-700 dark:text-zinc-300">Tramo</span>
      <CampoTiempo
        etiqueta="Inicio"
        tecla="I"
        valor={rango.inicio}
        duracion={duracion}
        onFijar={(segundos: number): void => rango.fijar(segundos, rango.fin)}
        onCabezal={(): void => rango.fijar(leerCabezal(), rango.fin)}
      />
      <CampoTiempo
        etiqueta="Fin"
        tecla="O"
        valor={rango.fin}
        duracion={duracion}
        onFijar={(segundos: number): void => rango.fijar(rango.inicio, segundos)}
        onCabezal={(): void => rango.fijar(rango.inicio, leerCabezal())}
      />
      <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
        {rango.valido ? (
          <>
            Duración: <strong className="font-semibold text-amber-700 tabular-nums dark:text-amber-300">{formatearTiempoPreciso(longitud)}</strong>{" "}
            de {formatearTiempoPreciso(duracion)}.{" "}
          </>
        ) : null}
        {explicacion}
      </p>
      {!completo && (
        <button type="button" onClick={(): void => rango.fijar(0, duracion)} className={`${CLASE_BOTON} self-start`}>
          Volver al video entero
        </button>
      )}
    </div>
  );
}
