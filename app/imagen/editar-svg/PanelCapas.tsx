"use client";

import { useState } from "react";
import { Icono } from "../components/Iconos";
import { LONGITUD_MAXIMA_ALIAS } from "../lib/svgEdicion";
import type { Capa, DireccionCapa } from "../lib/svgEdicion";

interface PanelCapasProps {
  capas: readonly Capa[];
  seleccion: string | null;
  onSeleccionar: (ruta: string) => void;
  onVisible: (ruta: string) => void;
  onBloqueo: (ruta: string) => void;
  onMover: (ruta: string, direccion: DireccionCapa) => void;
  onAlias: (ruta: string, alias: string) => void;
}

const CLASE_ACCION: string =
  "flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.06] dark:text-zinc-400 dark:hover:bg-white/[.1]";

/** Campo para escribir el alias; guarda con Enter o al salir y descarta con Escape. */
function CampoAlias({
  inicial,
  sangria,
  onGuardar,
  onCancelar,
}: {
  inicial: string;
  sangria: number;
  onGuardar: (alias: string) => void;
  onCancelar: () => void;
}): React.JSX.Element {
  const [valor, setValor] = useState<string>(inicial);
  return (
    <div className="flex min-w-0 flex-1 py-1" style={{ paddingLeft: sangria }}>
      <input
        autoFocus
        aria-label="Alias de la capa"
        value={valor}
        maxLength={LONGITUD_MAXIMA_ALIAS}
        placeholder="Alias"
        onChange={(evento): void => setValor(evento.target.value)}
        onFocus={(evento): void => evento.target.select()}
        onBlur={(): void => onGuardar(valor)}
        onKeyDown={(evento): void => {
          if (evento.key === "Enter") {
            evento.currentTarget.blur();
          } else if (evento.key === "Escape") {
            evento.stopPropagation();
            onCancelar();
          }
        }}
        className="h-7 w-full min-w-0 rounded-md border border-indigo-500 bg-background px-1.5 text-[13px] text-black focus:outline-none dark:text-zinc-50"
      />
    </div>
  );
}

/** Lista de elementos del dibujo, de arriba abajo, con alias, visibilidad, bloqueo y orden. */
export function PanelCapas({ capas, seleccion, onSeleccionar, onVisible, onBloqueo, onMover, onAlias }: PanelCapasProps): React.JSX.Element {
  const [editando, setEditando] = useState<string | null>(null);

  if (capas.length === 0) {
    return <p className="text-[13px] text-zinc-600 dark:text-zinc-400">El dibujo está vacío.</p>;
  }
  return (
    <ul className="flex max-h-72 flex-col overflow-y-auto rounded-lg border border-black/[.08] dark:border-white/[.145]">
      {capas.map((capa: Capa) => {
        const elegida: boolean = capa.ruta === seleccion;
        const sangria: number = 8 + capa.profundidad * 14;
        const nombreVisible: string = capa.alias || capa.nombre;
        return (
          <li
            key={capa.ruta}
            className={`group flex items-center gap-0.5 border-b border-black/[.05] pr-1 last:border-b-0 dark:border-white/[.08] ${
              elegida ? "bg-indigo-50 dark:bg-indigo-950" : ""
            }`}
          >
            {editando === capa.ruta ? (
              <CampoAlias
                inicial={capa.alias}
                sangria={sangria}
                onGuardar={(alias: string): void => {
                  setEditando(null);
                  if (alias.trim() !== capa.alias) {
                    onAlias(capa.ruta, alias);
                  }
                }}
                onCancelar={(): void => setEditando(null)}
              />
            ) : (
              <>
                <button
                  type="button"
                  title="Doble clic para poner un alias"
                  onClick={(): void => onSeleccionar(capa.ruta)}
                  onDoubleClick={(): void => setEditando(capa.ruta)}
                  className={`flex min-w-0 flex-1 items-baseline gap-1.5 py-1.5 text-left text-[13px] ${
                    capa.oculta ? "opacity-50" : ""
                  }`}
                  style={{ paddingLeft: sangria }}
                >
                  <span className="shrink-0 font-mono text-zinc-500 dark:text-zinc-400">{capa.etiqueta}</span>
                  {nombreVisible && (
                    <span className={`truncate text-black dark:text-zinc-50 ${capa.alias ? "font-medium" : ""}`}>{nombreVisible}</span>
                  )}
                </button>
                <button
                  type="button"
                  aria-label="Poner alias"
                  title="Poner alias"
                  onClick={(): void => setEditando(capa.ruta)}
                  className={`${CLASE_ACCION} opacity-0 focus:opacity-100 group-hover:opacity-100`}
                >
                  <Icono nombre="lapiz" tamano={14} />
                </button>
              </>
            )}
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
