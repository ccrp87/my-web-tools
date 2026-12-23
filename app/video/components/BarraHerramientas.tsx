"use client";

import { HERRAMIENTAS } from "../herramientas/registro";
import type { DatosHerramienta, IdHerramienta } from "../herramientas/tipos";
import type { IdCambio } from "../lib/edicion";
import { IconoVideo } from "./IconoVideo";

interface BarraHerramientasProps {
  activa: IdHerramienta;
  /** Cambios con efecto: su herramienta lleva un punto. */
  cambiosActivos: ReadonlySet<IdCambio>;
  deshabilitada: boolean;
  onElegir: (id: IdHerramienta) => void;
}

/** Barra vertical de herramientas (en pantallas estrechas, horizontal), como la del editor SVG. */
export function BarraHerramientas({ activa, cambiosActivos, deshabilitada, onElegir }: BarraHerramientasProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-black/[.08] bg-background px-1.5 py-1 lg:w-12 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:px-0 lg:py-2 dark:border-white/[.1]">
      <div className="flex gap-0.5 lg:flex-col" role="toolbar" aria-label="Herramientas" aria-orientation="vertical">
        {HERRAMIENTAS.map((herramienta: DatosHerramienta) => {
          const esActiva: boolean = herramienta.id === activa;
          const conCambio: boolean = cambiosActivos.has(herramienta.cambio);
          return (
            <button
              key={herramienta.id}
              type="button"
              aria-pressed={esActiva}
              aria-label={conCambio ? `${herramienta.etiqueta} (con cambios)` : herramienta.etiqueta}
              title={`${herramienta.etiqueta} (${herramienta.tecla})`}
              disabled={deshabilitada}
              onClick={(): void => onElegir(herramienta.id)}
              className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-md disabled:cursor-not-allowed disabled:opacity-50 ${
                esActiva
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-700 hover:bg-black/[.06] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              }`}
            >
              <IconoVideo nombre={herramienta.icono} tamano={17} />
              {conCambio && (
                <span
                  aria-hidden="true"
                  className={`absolute top-1 right-1 h-1.5 w-1.5 rounded-full ${esActiva ? "bg-white" : "bg-amber-500"}`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
