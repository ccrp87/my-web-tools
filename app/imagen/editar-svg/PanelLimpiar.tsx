"use client";

import { useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import type { OpcionSegmento } from "../components/GrupoSegmentado";
import { OPCIONES_DECIMALES } from "../lib/svgLimpieza";
import type { OpcionesLimpieza } from "../lib/svgEditor";

type IdDecimales = "no" | `${number}`;

const OPCIONES: readonly OpcionSegmento<IdDecimales>[] = [
  { id: "no", etiqueta: "No" },
  ...OPCIONES_DECIMALES.map((decimales: number): OpcionSegmento<IdDecimales> => ({
    id: `${decimales}`,
    etiqueta: `${decimales}`,
  })),
];

const CLASE_BOTON: string =
  "h-7 rounded-md border border-black/[.1] text-[12px] font-medium text-black hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

interface PanelLimpiarProps {
  onLimpiar: (opciones: OpcionesLimpieza) => void;
  onFormatear: () => void;
}

/** Limpieza del código: metadatos, scripts, decimales y espacios. */
export function PanelLimpiar({ onLimpiar, onFormatear }: PanelLimpiarProps): React.JSX.Element {
  const [decimales, setDecimales] = useState<IdDecimales>("2");
  const [compactar, setCompactar] = useState<boolean>(false);

  return (
    <div className="flex flex-col gap-3">
      <p className="text-[12px] leading-5 text-zinc-600 dark:text-zinc-400">
        Quita comentarios, metadatos, datos de Inkscape o Illustrator, scripts y grupos vacíos.
      </p>
      <div className="flex flex-col gap-2">
        <span className="text-[13px] text-zinc-600 dark:text-zinc-400">Redondear decimales</span>
        <GrupoSegmentado etiqueta="Redondear decimales" opciones={OPCIONES} valor={decimales} onCambio={setDecimales} columnas={4} />
      </div>
      <label className="flex items-center gap-2.5 text-[12px] text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={compactar}
          onChange={(evento): void => setCompactar(evento.target.checked)}
          className="h-[18px] w-[18px] accent-indigo-700"
        />
        Compactar (quitar saltos de línea)
      </label>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={(): void => onLimpiar({ decimales: decimales === "no" ? null : Number(decimales), compactar })}
          className={CLASE_BOTON}
        >
          Limpiar
        </button>
        <button type="button" onClick={onFormatear} className={CLASE_BOTON}>
          Formatear código
        </button>
      </div>
    </div>
  );
}
