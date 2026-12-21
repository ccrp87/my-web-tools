"use client";

import { useState } from "react";
import type { MouseEvent as EventoRaton } from "react";
import { Icono } from "../components/Iconos";
import { LONGITUD_MAXIMA_ALIAS } from "../lib/svgEdicion";
import type { Capa, DireccionCapa } from "../lib/svgEdicion";

interface PanelCapasProps {
  capas: readonly Capa[];
  seleccion: readonly string[];
  /** `alternar`: Mayús o Ctrl pulsados (añade o quita de la selección). */
  onSeleccionar: (ruta: string, alternar: boolean) => void;
  onVisible: (ruta: string) => void;
  onBloqueo: (ruta: string) => void;
  onMover: (ruta: string, direccion: DireccionCapa) => void;
  onAlias: (ruta: string, alias: string) => void;
}

const CLASE_ACCION: string =
  "flex h-6 w-6 shrink-0 items-center justify-center rounded text-zinc-500 hover:bg-black/[.06] hover:text-zinc-900 dark:text-zinc-400 dark:hover:bg-white/[.1] dark:hover:text-zinc-50";

/** Acciones que solo se ven al pasar por encima de la fila (o con el foco). */
const CLASE_OCULTA: string = "opacity-0 focus:opacity-100 group-hover:opacity-100";

/** ¿Está la capa dentro de algún grupo plegado? */
function dentroDePlegado(ruta: string, plegadas: ReadonlySet<string>): boolean {
  for (const plegada of plegadas) {
    if (ruta.startsWith(`${plegada}/`)) {
      return true;
    }
  }
  return false;
}

/** Campo para escribir el alias; guarda con Enter o al salir y descarta con Escape. */
function CampoAlias({
  inicial,
  onGuardar,
  onCancelar,
}: {
  inicial: string;
  onGuardar: (alias: string) => void;
  onCancelar: () => void;
}): React.JSX.Element {
  const [valor, setValor] = useState<string>(inicial);
  return (
    <div className="flex min-w-0 flex-1 py-0.5">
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
        className="h-6 w-full min-w-0 rounded border border-indigo-500 bg-background px-1.5 text-[12px] text-black focus:outline-none dark:text-zinc-50"
      />
    </div>
  );
}

/** Lista de elementos del dibujo, de arriba abajo, con alias, visibilidad, bloqueo, orden y grupos plegables. */
export function PanelCapas({ capas, seleccion, onSeleccionar, onVisible, onBloqueo, onMover, onAlias }: PanelCapasProps): React.JSX.Element {
  const [editando, setEditando] = useState<string | null>(null);
  const [plegadas, setPlegadas] = useState<ReadonlySet<string>>(new Set<string>());

  if (capas.length === 0) {
    return <p className="px-3 py-2 text-[12px] text-zinc-500 dark:text-zinc-400">El dibujo está vacío.</p>;
  }
  const plegar = (ruta: string): void => {
    const nuevas: Set<string> = new Set<string>(plegadas);
    if (!nuevas.delete(ruta)) {
      nuevas.add(ruta);
    }
    setPlegadas(nuevas);
  };
  return (
    <ul className="flex flex-col py-1" aria-label="Capas">
      {capas
        .filter((capa: Capa) => !dentroDePlegado(capa.ruta, plegadas))
        .map((capa: Capa) => {
          const elegida: boolean = seleccion.includes(capa.ruta);
          const plegada: boolean = plegadas.has(capa.ruta);
          const nombreVisible: string = capa.alias || capa.nombre;
          return (
            <li
              key={capa.ruta}
              className={`group flex h-7 items-center gap-0.5 pr-1 ${
                elegida ? "bg-indigo-600/10 dark:bg-indigo-400/15" : "hover:bg-black/[.03] dark:hover:bg-white/[.04]"
              }`}
            >
              <span className="flex shrink-0 items-center" style={{ paddingLeft: 4 + capa.profundidad * 12 }}>
                {capa.contenedor ? (
                  <button
                    type="button"
                    aria-label={plegada ? "Desplegar" : "Plegar"}
                    aria-expanded={!plegada}
                    onClick={(): void => plegar(capa.ruta)}
                    className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 hover:bg-black/[.06] dark:hover:bg-white/[.1]"
                  >
                    <Icono nombre="flechaDerecha" tamano={12} className={`transition-transform ${plegada ? "" : "rotate-90"}`} />
                  </button>
                ) : (
                  <span className="w-5" />
                )}
              </span>
              {editando === capa.ruta ? (
                <CampoAlias
                  inicial={capa.alias}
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
                    aria-pressed={elegida}
                    title="Mayús o Ctrl+clic: añadir a la selección · Doble clic: poner alias"
                    onClick={(evento: EventoRaton<HTMLButtonElement>): void =>
                      onSeleccionar(capa.ruta, evento.shiftKey || evento.ctrlKey || evento.metaKey)
                    }
                    onDoubleClick={(): void => setEditando(capa.ruta)}
                    className={`flex h-full min-w-0 flex-1 items-center gap-1.5 text-left text-[12px] ${capa.oculta ? "opacity-50" : ""}`}
                  >
                    <span className="shrink-0 font-mono text-[11px] text-zinc-500 dark:text-zinc-400">{capa.etiqueta}</span>
                    {nombreVisible && (
                      <span className={`truncate text-zinc-900 dark:text-zinc-100 ${capa.alias ? "font-medium" : ""}`}>{nombreVisible}</span>
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label="Poner alias"
                    title="Poner alias"
                    onClick={(): void => setEditando(capa.ruta)}
                    className={`${CLASE_ACCION} ${CLASE_OCULTA}`}
                  >
                    <Icono nombre="lapiz" tamano={12} />
                  </button>
                </>
              )}
              <button
                type="button"
                aria-label="Subir"
                title="Subir (dibujar encima)"
                onClick={(): void => onMover(capa.ruta, "subir")}
                className={`${CLASE_ACCION} ${CLASE_OCULTA}`}
              >
                <Icono nombre="flechaArriba" tamano={13} />
              </button>
              <button
                type="button"
                aria-label="Bajar"
                title="Bajar (dibujar debajo)"
                onClick={(): void => onMover(capa.ruta, "bajar")}
                className={`${CLASE_ACCION} ${CLASE_OCULTA}`}
              >
                <Icono nombre="flechaAbajo" tamano={13} />
              </button>
              <button
                type="button"
                aria-label={capa.bloqueada ? "Desbloquear" : "Bloquear"}
                title={capa.bloqueada ? "Desbloquear" : "Bloquear (no se puede elegir en el lienzo)"}
                onClick={(): void => onBloqueo(capa.ruta)}
                className={`${CLASE_ACCION} ${capa.bloqueada ? "" : CLASE_OCULTA}`}
              >
                <Icono nombre={capa.bloqueada ? "candado" : "candadoAbierto"} tamano={13} />
              </button>
              <button
                type="button"
                aria-label={capa.oculta ? "Mostrar" : "Ocultar"}
                title={capa.oculta ? "Mostrar" : "Ocultar"}
                onClick={(): void => onVisible(capa.ruta)}
                className={CLASE_ACCION}
              >
                <Icono nombre={capa.oculta ? "ojoTachado" : "ojo"} tamano={13} />
              </button>
            </li>
          );
        })}
    </ul>
  );
}
