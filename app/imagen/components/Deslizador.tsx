"use client";

import { useId } from "react";

interface DeslizadorProps {
  etiqueta: string;
  valor: number;
  min: number;
  max: number;
  paso?: number;
  /** Texto que se muestra a la derecha de la etiqueta (por defecto el valor). */
  formato?: (valor: number) => string;
  onCambio: (valor: number) => void;
}

/** Control deslizante con etiqueta y valor visible, con el estilo de las herramientas de imagen. */
export function Deslizador({
  etiqueta,
  valor,
  min,
  max,
  paso = 1,
  formato = (actual: number): string => String(actual),
  onCambio,
}: DeslizadorProps): React.JSX.Element {
  const id: string = useId();
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between">
        <label htmlFor={id} className="text-sm font-medium text-black dark:text-zinc-50">
          {etiqueta}
        </label>
        <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{formato(valor)}</span>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={paso}
        value={valor}
        onChange={(evento): void => onCambio(Number(evento.target.value))}
        className="w-full accent-indigo-700 disabled:opacity-50"
      />
    </div>
  );
}
