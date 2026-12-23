"use client";

import { OPERACIONES } from "../operaciones/registro";
import type { DatosOperacion, IdOperacion } from "../operaciones/tipos";
import { IconoVideo } from "./IconoVideo";

interface BarraOperacionesProps {
  activa: IdOperacion;
  deshabilitada: boolean;
  onElegir: (id: IdOperacion) => void;
}

/** Barra vertical de operaciones (en pantallas estrechas, horizontal), como la del editor SVG. */
export function BarraOperaciones({ activa, deshabilitada, onElegir }: BarraOperacionesProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-black/[.08] bg-background px-1.5 py-1 lg:w-12 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:px-0 lg:py-2 dark:border-white/[.1]">
      <div className="flex gap-0.5 lg:flex-col" role="toolbar" aria-label="Operaciones" aria-orientation="vertical">
        {OPERACIONES.map((operacion: DatosOperacion) => {
          const esActiva: boolean = operacion.id === activa;
          return (
            <button
              key={operacion.id}
              type="button"
              aria-pressed={esActiva}
              aria-label={operacion.etiqueta}
              title={`${operacion.etiqueta} (${operacion.tecla})`}
              disabled={deshabilitada}
              onClick={(): void => onElegir(operacion.id)}
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-50 ${
                esActiva
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-700 hover:bg-black/[.06] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              }`}
            >
              <IconoVideo nombre={operacion.icono} tamano={17} />
            </button>
          );
        })}
      </div>
    </div>
  );
}
