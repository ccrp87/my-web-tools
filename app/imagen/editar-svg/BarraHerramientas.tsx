"use client";

import { Icono } from "../components/Iconos";
import type { NombreIcono } from "../components/Iconos";
import type { EstiloNuevo } from "../lib/svgFormas";
import type { Herramienta } from "./tipos";

interface DefinicionHerramienta {
  id: Herramienta;
  icono: NombreIcono;
  nombre: string;
  tecla: string;
}

/** Herramientas en el orden de la barra, con su atajo de teclado. */
export const HERRAMIENTAS: readonly DefinicionHerramienta[] = [
  { id: "seleccionar", icono: "puntero", nombre: "Seleccionar y mover", tecla: "V" },
  { id: "nodos", icono: "nodos", nombre: "Editar nodos", tecla: "A" },
  { id: "rectangulo", icono: "rectangulo", nombre: "Rectángulo", tecla: "R" },
  { id: "elipse", icono: "elipse", nombre: "Elipse", tecla: "E" },
  { id: "linea", icono: "linea", nombre: "Línea", tecla: "L" },
  { id: "texto", icono: "texto", nombre: "Texto", tecla: "T" },
  { id: "pluma", icono: "pluma", nombre: "Pluma (clic: recta, arrastrar: curva, Intro: terminar)", tecla: "P" },
];

const COLOR_INICIAL_RELLENO: string = "#4f46e5";
const COLOR_INICIAL_TRAZO: string = "#111827";

interface BarraHerramientasProps {
  herramienta: Herramienta;
  estilo: EstiloNuevo;
  onHerramienta: (herramienta: Herramienta) => void;
  onEstilo: (estilo: EstiloNuevo) => void;
}

interface SelectorColorProps {
  etiqueta: string;
  valor: string | null;
  porDefecto: string;
  onCambiar: (valor: string | null) => void;
}

/** Selector de color con casilla para dejarlo «sin» color. */
function SelectorColor({ etiqueta, valor, porDefecto, onCambiar }: SelectorColorProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-1.5 text-[13px] text-zinc-700 dark:text-zinc-300">
      <span>{etiqueta}</span>
      <input
        type="color"
        aria-label={etiqueta}
        value={valor ?? porDefecto}
        disabled={valor === null}
        onChange={(evento): void => onCambiar(evento.target.value)}
        className="h-8 w-8 cursor-pointer rounded border border-black/[.1] bg-transparent disabled:cursor-not-allowed disabled:opacity-30 dark:border-white/[.15]"
      />
      <label className="flex items-center gap-1">
        <input
          type="checkbox"
          checked={valor === null}
          onChange={(evento): void => onCambiar(evento.target.checked ? null : porDefecto)}
        />
        sin
      </label>
    </div>
  );
}

/** Herramientas del lienzo y estilo con el que se crean las formas nuevas. */
export function BarraHerramientas({ herramienta, estilo, onHerramienta, onEstilo }: BarraHerramientasProps): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border border-black/[.08] bg-background p-2 dark:border-white/[.145]">
      <div className="flex flex-wrap gap-1" role="toolbar" aria-label="Herramientas">
        {HERRAMIENTAS.map((definicion: DefinicionHerramienta) => {
          const activa: boolean = definicion.id === herramienta;
          return (
            <button
              key={definicion.id}
              type="button"
              aria-pressed={activa}
              aria-label={definicion.nombre}
              title={`${definicion.nombre} (${definicion.tecla})`}
              onClick={(): void => onHerramienta(definicion.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                activa
                  ? "bg-indigo-600 text-white"
                  : "text-zinc-700 hover:bg-black/[.05] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              }`}
            >
              <Icono nombre={definicion.icono} tamano={18} />
            </button>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <SelectorColor
          etiqueta="Relleno"
          valor={estilo.relleno}
          porDefecto={COLOR_INICIAL_RELLENO}
          onCambiar={(relleno: string | null): void => onEstilo({ ...estilo, relleno })}
        />
        <SelectorColor
          etiqueta="Trazo"
          valor={estilo.trazo}
          porDefecto={COLOR_INICIAL_TRAZO}
          onCambiar={(trazo: string | null): void => onEstilo({ ...estilo, trazo })}
        />
        <label className="flex items-center gap-1.5 text-[13px] text-zinc-700 dark:text-zinc-300">
          Grosor
          <input
            type="number"
            min={0}
            step="any"
            value={estilo.grosor}
            onChange={(evento): void => {
              const grosor: number = Number(evento.target.value);
              if (Number.isFinite(grosor) && grosor >= 0) {
                onEstilo({ ...estilo, grosor });
              }
            }}
            className="h-8 w-16 rounded-md border border-black/[.1] bg-background px-2 tabular-nums dark:border-white/[.15]"
          />
        </label>
      </div>
    </div>
  );
}

export { COLOR_INICIAL_RELLENO, COLOR_INICIAL_TRAZO };
