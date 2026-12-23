"use client";

import { useState } from "react";

/** Controles compactos que comparten los paneles de la selección. */

export const CLASE_BOTON: string =
  "flex h-7 items-center justify-center gap-1.5 rounded-md border border-black/[.1] px-2.5 text-[12px] font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

export const CLASE_CAMPO: string =
  "h-7 w-full rounded-md border border-black/[.1] bg-background px-2 text-[12px] tabular-nums text-black dark:border-white/[.15] dark:text-zinc-50";

export const CLASE_ETIQUETA: string = "flex flex-col gap-1 text-[12px] text-zinc-700 dark:text-zinc-300";

/** Campo numérico que confirma al salir o con Intro (así no se crea un paso de historial por tecla). */
export function CampoNumero({
  etiqueta,
  valor,
  min,
  max,
  paso,
  onCambiar,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max?: number;
  paso: number;
  onCambiar: (valor: number) => void;
}): React.JSX.Element {
  const redondeado: string = String(Math.round(valor * 1000) / 1000);
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = (): void => {
    const numero: number = Number(borrador);
    if (borrador !== null && borrador.trim() !== "" && Number.isFinite(numero) && numero >= min && (max === undefined || numero <= max)) {
      onCambiar(numero);
    }
    setBorrador(null);
  };
  return (
    <label className={CLASE_ETIQUETA}>
      {etiqueta}
      <input
        type="number"
        min={min}
        max={max}
        step={paso}
        value={borrador ?? redondeado}
        onChange={(evento): void => setBorrador(evento.target.value)}
        onBlur={confirmar}
        onKeyDown={(evento): void => {
          if (evento.key === "Enter") {
            confirmar();
          }
        }}
        className={CLASE_CAMPO}
      />
    </label>
  );
}

export interface OpcionSegmentos<T extends string> {
  id: T;
  etiqueta: string;
  contenido?: React.ReactNode;
}

/** Botones excluyentes pequeños (tipo de pintura, extremos del trazo...). */
export function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambiar,
}: {
  etiqueta: string;
  opciones: readonly OpcionSegmentos<T>[];
  valor: T | null;
  onCambiar: (valor: T) => void;
}): React.JSX.Element {
  return (
    <div role="group" aria-label={etiqueta} className="flex rounded-md border border-black/[.1] p-0.5 dark:border-white/[.15]">
      {opciones.map((opcion: OpcionSegmentos<T>) => {
        const activo: boolean = opcion.id === valor;
        return (
          <button
            key={opcion.id}
            type="button"
            aria-pressed={activo}
            title={opcion.etiqueta}
            aria-label={opcion.etiqueta}
            onClick={(): void => onCambiar(opcion.id)}
            className={`flex h-6 flex-1 items-center justify-center rounded px-1.5 text-[11px] font-medium ${
              activo
                ? "bg-foreground text-background"
                : "text-zinc-700 hover:bg-black/[.05] dark:text-zinc-300 dark:hover:bg-white/[.08]"
            }`}
          >
            {opcion.contenido ?? opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}
