"use client";

import { Icono } from "../components/Iconos";
import type { Capa, DireccionCapa } from "../lib/svgEdicion";

interface PanelCapasProps {
  capas: readonly Capa[];
  seleccion: string | null;
  onSeleccionar: (ruta: string) => void;
  onVisible: (ruta: string) => void;
  onBloqueo: (ruta: string) => void;
  onMover: (ruta: string, direccion: DireccionCapa) => void;
}

const CLASE_ACCION: string =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.06] dark:text-zinc-400 dark:hover:bg-white/[.1]";

/** Lista de elementos del dibujo, de arriba abajo, con visibilidad, bloqueo y orden. */
export function PanelCapas({ capas, seleccion, onSeleccionar, onVisible, onBloqueo, onMover }: PanelCapasProps): React.JSX.Element {
  if (capas.length === 0) {
    return <p className="text-[13px] text-zinc-600 dark:text-zinc-400">El dibujo está vacío.</p>;
  }
  return (
    <ul className="flex max-h-72 flex-col overflow-y-auto rounded-lg border border-black/[.08] dark:border-white/[.145]">
      {capas.map((capa: Capa) => {
        const elegida: boolean = capa.ruta === seleccion;
        return (
          <li
            key={capa.ruta}
            className={`flex items-center gap-0.5 border-b border-black/[.05] pr-1 last:border-b-0 dark:border-white/[.08] ${
              elegida ? "bg-indigo-50 dark:bg-indigo-950" : ""
            }`}
          >
            <button
              type="button"
              onClick={(): void => onSeleccionar(capa.ruta)}
              className={`flex min-w-0 flex-1 items-baseline gap-1.5 py-1.5 text-left text-[13px] ${
                capa.oculta ? "opacity-50" : ""
              }`}
              style={{ paddingLeft: 8 + capa.profundidad * 14 }}
            >
              <span className="shrink-0 font-mono text-zinc-500 dark:text-zinc-400">{capa.etiqueta}</span>
              {capa.nombre && <span className="truncate text-black dark:text-zinc-50">{capa.nombre}</span>}
            </button>
            <button
              type="button"
              aria-label={capa.oculta ? "Mostrar" : "Ocultar"}
              title={capa.oculta ? "Mostrar" : "Ocultar"}
              onClick={(): void => onVisible(capa.ruta)}
              className={CLASE_ACCION}
            >
              <Icono nombre={capa.oculta ? "ojoTachado" : "ojo"} tamano={15} />
            </button>
            <button
              type="button"
              aria-label={capa.bloqueada ? "Desbloquear" : "Bloquear"}
              title={capa.bloqueada ? "Desbloquear" : "Bloquear (no se puede elegir en el lienzo)"}
              onClick={(): void => onBloqueo(capa.ruta)}
              className={CLASE_ACCION}
            >
              <Icono nombre={capa.bloqueada ? "candado" : "candadoAbierto"} tamano={15} />
            </button>
            <button
              type="button"
              aria-label="Subir"
              title="Subir (dibujar encima)"
              onClick={(): void => onMover(capa.ruta, "subir")}
              className={CLASE_ACCION}
            >
              <Icono nombre="flechaArriba" tamano={15} />
            </button>
            <button
              type="button"
              aria-label="Bajar"
              title="Bajar (dibujar debajo)"
              onClick={(): void => onMover(capa.ruta, "bajar")}
              className={CLASE_ACCION}
            >
              <Icono nombre="flechaAbajo" tamano={15} />
            </button>
          </li>
        );
      })}
    </ul>
  );
}
