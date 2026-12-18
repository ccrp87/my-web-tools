"use client";

import { useState } from "react";
import type { Tamano } from "../lib/recorte";

interface PanelTamanoProps {
  /** Tamaño actual; el padre remonta el panel (con `key`) cuando cambia. */
  actual: Tamano;
  onAplicar: (tamano: Tamano) => void;
}

const CLASE_CAMPO: string =
  "h-11 w-full rounded-lg border border-black/[.1] bg-background px-3 text-[15px] font-medium text-black dark:border-white/[.15] dark:text-zinc-50";

function aMedida(texto: string): number | null {
  const numero: number = Number.parseInt(texto, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

/** Ancho y alto del SVG completo, con la proporción bloqueada por defecto. */
export function PanelTamano({ actual, onAplicar }: PanelTamanoProps): React.JSX.Element {
  const [ancho, setAncho] = useState<string>(String(actual.ancho));
  const [alto, setAlto] = useState<string>(String(actual.alto));
  const [bloquear, setBloquear] = useState<boolean>(true);

  const cambiarLado = (lado: "ancho" | "alto", texto: string): void => {
    const valor: number | null = aMedida(texto);
    if (lado === "ancho") {
      setAncho(texto);
      if (bloquear && valor !== null) {
        setAlto(String(Math.max(1, Math.round((valor * actual.alto) / actual.ancho))));
      }
    } else {
      setAlto(texto);
      if (bloquear && valor !== null) {
        setAncho(String(Math.max(1, Math.round((valor * actual.ancho) / actual.alto))));
      }
    }
  };

  const medidaAncho: number | null = aMedida(ancho);
  const medidaAlto: number | null = aMedida(alto);
  const sinCambios: boolean = medidaAncho === actual.ancho && medidaAlto === actual.alto;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2.5">
        <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          Ancho (px)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={ancho}
            onChange={(evento): void => cambiarLado("ancho", evento.target.value)}
            className={CLASE_CAMPO}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          Alto (px)
          <input
            type="number"
            inputMode="numeric"
            min={1}
            value={alto}
            onChange={(evento): void => cambiarLado("alto", evento.target.value)}
            className={CLASE_CAMPO}
          />
        </label>
      </div>
      <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={bloquear}
          onChange={(evento): void => setBloquear(evento.target.checked)}
          className="h-[18px] w-[18px] accent-indigo-700"
        />
        Mantener proporción
      </label>
      <button
        type="button"
        disabled={medidaAncho === null || medidaAlto === null || sinCambios}
        onClick={(): void => {
          if (medidaAncho !== null && medidaAlto !== null) {
            onAplicar({ ancho: medidaAncho, alto: medidaAlto });
          }
        }}
        className="h-10 rounded-lg border border-black/[.1] text-sm font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]"
      >
        Aplicar tamaño
      </button>
    </div>
  );
}
