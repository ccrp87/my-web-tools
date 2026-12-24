"use client";

import { useMemo } from "react";

/** Polígono simétrico (arriba y abajo del centro) con los picos, en un lienzo de `picos.length`×100. */
function contornoOnda(picos: readonly number[]): string {
  const alto = (pico: number): number => Math.max(1.5, pico * 48);
  const arriba: string[] = picos.map((pico: number, indice: number): string => `${indice},${(50 - alto(pico)).toFixed(1)} ${indice + 1},${(50 - alto(pico)).toFixed(1)}`);
  const abajo: string[] = picos
    .map((pico: number, indice: number): string => `${indice + 1},${(50 + alto(pico)).toFixed(1)} ${indice},${(50 + alto(pico)).toFixed(1)}`)
    .reverse();
  return [...arriba, ...abajo].join(" ");
}

/** Forma de onda de un audio que ocupa todo su contenedor. */
export function FormaOnda({ picos, className = "" }: { picos: readonly number[]; className?: string }): React.JSX.Element | null {
  const puntos: string = useMemo((): string => contornoOnda(picos), [picos]);
  if (picos.length === 0) {
    return null;
  }
  return (
    <svg
      aria-hidden="true"
      viewBox={`0 0 ${picos.length} 100`}
      preserveAspectRatio="none"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    >
      <polygon points={puntos} fill="currentColor" />
    </svg>
  );
}
