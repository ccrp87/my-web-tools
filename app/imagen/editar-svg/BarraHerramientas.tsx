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
  { id: "pluma", icono: "pluma", nombre: "Pluma (clic: recta, arrastrar: curva, Intro: terminar)", tecla: "P" },
  { id: "rectangulo", icono: "rectangulo", nombre: "Rectángulo", tecla: "R" },
  { id: "elipse", icono: "elipse", nombre: "Elipse", tecla: "E" },
  { id: "linea", icono: "linea", nombre: "Línea", tecla: "L" },
  { id: "texto", icono: "texto", nombre: "Texto", tecla: "T" },
];

const COLOR_INICIAL_RELLENO: string = "#4f46e5";
const COLOR_INICIAL_TRAZO: string = "#111827";

interface BarraHerramientasProps {
  herramienta: Herramienta;
  estilo: EstiloNuevo;
  onHerramienta: (herramienta: Herramienta) => void;
  onEstilo: (estilo: EstiloNuevo) => void;
}

interface MuestraColorProps {
  etiqueta: string;
  valor: string | null;
  porDefecto: string;
  /** El trazo se dibuja como un marco hueco, como en las apps de diseño. */
  hueco: boolean;
  onCambiar: (valor: string | null) => void;
}

/** Fondo que indica «sin color»: una raya roja en diagonal. */
const FONDO_SIN_COLOR: string =
  "linear-gradient(to top right, transparent calc(50% - 1px), #ef4444 calc(50% - 1px), #ef4444 calc(50% + 1px), transparent calc(50% + 1px))";

/** Muestra de color: clic para elegir el color y botón pequeño para dejarla «sin» color. */
function MuestraColor({ etiqueta, valor, porDefecto, hueco, onCambiar }: MuestraColorProps): React.JSX.Element {
  return (
    <div className="flex flex-col items-center gap-0.5">
      <label
        title={`${etiqueta} de las formas nuevas`}
        className="relative block h-7 w-7 cursor-pointer overflow-hidden rounded-md border border-black/[.15] dark:border-white/[.2]"
        style={
          valor === null
            ? { backgroundImage: FONDO_SIN_COLOR, backgroundColor: "white" }
            : hueco
              ? { boxShadow: `inset 0 0 0 6px ${valor}`, backgroundColor: "white" }
              : { backgroundColor: valor }
        }
      >
        <input
          type="color"
          aria-label={etiqueta}
          value={valor ?? porDefecto}
          onChange={(evento): void => onCambiar(evento.target.value)}
          className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
        />
      </label>
      <button
        type="button"
        aria-pressed={valor === null}
        title={valor === null ? `Poner ${etiqueta.toLowerCase()}` : `Sin ${etiqueta.toLowerCase()}`}
        onClick={(): void => onCambiar(valor === null ? porDefecto : null)}
        className="text-[10px] leading-3 text-zinc-500 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-50"
      >
        {valor === null ? "sin" : etiqueta.slice(0, 3).toLowerCase()}
      </button>
    </div>
  );
}

/**
 * Barra vertical de herramientas (en pantallas estrechas, horizontal) con el estilo
 * de las formas nuevas: relleno, trazo y grosor.
 */
export function BarraHerramientas({ herramienta, estilo, onHerramienta, onEstilo }: BarraHerramientasProps): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-black/[.08] bg-background px-1.5 py-1 lg:w-12 lg:flex-col lg:overflow-visible lg:border-r lg:border-b-0 lg:px-0 lg:py-2 dark:border-white/[.1]">
      <div className="flex gap-0.5 lg:flex-col" role="toolbar" aria-label="Herramientas" aria-orientation="vertical">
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
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md ${
                activa
                  ? "bg-indigo-600 text-white shadow-sm"
                  : "text-zinc-700 hover:bg-black/[.06] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              }`}
            >
              <Icono nombre={definicion.icono} tamano={17} />
            </button>
          );
        })}
      </div>
      <span className="mx-1 h-6 w-px shrink-0 bg-black/[.1] lg:mx-0 lg:my-1.5 lg:h-px lg:w-6 dark:bg-white/[.12]" />
      <div className="flex items-start gap-1.5 lg:flex-col lg:items-center">
        <MuestraColor
          etiqueta="Relleno"
          valor={estilo.relleno}
          porDefecto={COLOR_INICIAL_RELLENO}
          hueco={false}
          onCambiar={(relleno: string | null): void => onEstilo({ ...estilo, relleno })}
        />
        <MuestraColor
          etiqueta="Trazo"
          valor={estilo.trazo}
          porDefecto={COLOR_INICIAL_TRAZO}
          hueco
          onCambiar={(trazo: string | null): void => onEstilo({ ...estilo, trazo })}
        />
        <input
          type="number"
          min={0}
          step="any"
          aria-label="Grosor del trazo de las formas nuevas"
          title="Grosor del trazo de las formas nuevas"
          value={estilo.grosor}
          onChange={(evento): void => {
            const grosor: number = Number(evento.target.value);
            if (Number.isFinite(grosor) && grosor >= 0) {
              onEstilo({ ...estilo, grosor });
            }
          }}
          className="h-6 w-9 rounded border border-black/[.1] bg-background px-0.5 text-center text-[11px] tabular-nums [appearance:textfield] dark:border-white/[.15] [&::-webkit-inner-spin-button]:appearance-none"
        />
      </div>
    </div>
  );
}

export { COLOR_INICIAL_RELLENO, COLOR_INICIAL_TRAZO };
