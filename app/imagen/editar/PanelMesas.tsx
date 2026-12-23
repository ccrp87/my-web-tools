"use client";

import { Icono } from "../components/Iconos";
import { normalizarMesa } from "../lib/svgMesas";
import type { Mesa } from "../lib/svgMesas";

/** De dónde sale la caja de una mesa nueva. */
export type OrigenMesa = "dibujo" | "seleccion";

interface PanelMesasProps {
  mesas: readonly Mesa[];
  haySeleccion: boolean;
  onCambiar: (mesas: Mesa[]) => void;
  onAnadir: (origen: OrigenMesa) => void;
}

type CampoMesa = "x" | "y" | "ancho" | "alto";

const CAMPOS: readonly { campo: CampoMesa; etiqueta: string }[] = [
  { campo: "x", etiqueta: "X" },
  { campo: "y", etiqueta: "Y" },
  { campo: "ancho", etiqueta: "An" },
  { campo: "alto", etiqueta: "Al" },
];

const CLASE_CAMPO: string =
  "h-7 w-full min-w-0 rounded-md border border-black/[.1] bg-background px-1.5 text-[12px] font-medium text-black dark:border-white/[.15] dark:text-zinc-50";

const CLASE_BOTON: string =
  "flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md border border-black/[.1] text-[12px] font-medium text-zinc-700 transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.06]";

/** Confirma el valor al salir del campo o con Intro. */
function alConfirmar(evento: React.KeyboardEvent<HTMLInputElement>): void {
  if (evento.key === "Enter") {
    evento.currentTarget.blur();
  }
}

/** Lista de mesas de trabajo: nombre, posición y tamaño en unidades del dibujo. */
export function PanelMesas({ mesas, haySeleccion, onCambiar, onAnadir }: PanelMesasProps): React.JSX.Element {
  const cambiarMesa = (indice: number, cambio: Partial<Mesa>): void => {
    const actual: Mesa = mesas[indice];
    const nueva: Mesa = normalizarMesa({ ...actual, ...cambio }, actual.nombre);
    if (JSON.stringify(nueva) !== JSON.stringify(actual)) {
      onCambiar(mesas.map((mesa: Mesa, otro: number): Mesa => (otro === indice ? nueva : mesa)));
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {mesas.length === 0 && (
        <p className="text-[12px] text-zinc-500 dark:text-zinc-400">
          Sin mesas. Una mesa es una zona del dibujo que se exporta por separado.
        </p>
      )}
      {mesas.map((mesa: Mesa, indice: number) => (
        <div
          key={`${indice}-${mesa.nombre}-${mesa.x}-${mesa.y}-${mesa.ancho}-${mesa.alto}`}
          className="flex flex-col gap-1.5 rounded-md border border-black/[.06] p-2 dark:border-white/[.08]"
        >
          <div className="flex items-center gap-1.5">
            <input
              type="text"
              aria-label="Nombre de la mesa"
              defaultValue={mesa.nombre}
              onBlur={(evento): void => cambiarMesa(indice, { nombre: evento.target.value })}
              onKeyDown={alConfirmar}
              className={CLASE_CAMPO}
            />
            <button
              type="button"
              aria-label={`Eliminar ${mesa.nombre}`}
              title="Eliminar mesa"
              onClick={(): void => onCambiar(mesas.filter((_: Mesa, otro: number) => otro !== indice))}
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-700 dark:hover:bg-red-950 dark:hover:text-red-300"
            >
              <Icono nombre="papelera" tamano={16} />
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            {CAMPOS.map(({ campo, etiqueta }) => (
              <label key={campo} className="flex flex-col gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                {etiqueta}
                <input
                  type="number"
                  inputMode="decimal"
                  defaultValue={mesa[campo]}
                  onBlur={(evento): void => {
                    const valor: number = Number.parseFloat(evento.target.value);
                    if (Number.isFinite(valor)) {
                      cambiarMesa(indice, { [campo]: valor });
                    }
                  }}
                  onKeyDown={alConfirmar}
                  className={CLASE_CAMPO}
                />
              </label>
            ))}
          </div>
        </div>
      ))}
      <div className="flex gap-1.5">
        <button type="button" onClick={(): void => onAnadir("dibujo")} className={CLASE_BOTON}>
          <Icono nombre="mas" tamano={16} />
          Todo el dibujo
        </button>
        <button type="button" disabled={!haySeleccion} onClick={(): void => onAnadir("seleccion")} className={CLASE_BOTON}>
          <Icono nombre="mas" tamano={16} />
          De la selección
        </button>
      </div>
    </div>
  );
}
