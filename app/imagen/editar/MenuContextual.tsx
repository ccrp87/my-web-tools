"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

export interface OpcionMenu<Id extends string = string> {
  id: Id;
  etiqueta: string;
  atajo?: string;
  deshabilitada?: boolean;
  /** Pinta la opción en rojo (acciones que borran). */
  peligrosa?: boolean;
}

/** Grupos de opciones; entre grupo y grupo va una línea. */
export type GruposMenu<Id extends string = string> = readonly (readonly OpcionMenu<Id>[])[];

interface MenuContextualProps<Id extends string> {
  x: number;
  y: number;
  grupos: GruposMenu<Id>;
  onElegir: (id: Id) => void;
  onCerrar: () => void;
}

const MARGEN: number = 8;

/** Menú flotante del clic derecho. Se cierra al elegir, con Escape, al pulsar fuera o al desplazar. */
export function MenuContextual<Id extends string>({ x, y, grupos, onElegir, onCerrar }: MenuContextualProps<Id>): React.JSX.Element {
  const menuRef = useRef<HTMLDivElement>(null);

  // Que no se salga de la ventana: si no cabe, se abre hacia la izquierda o hacia arriba.
  useLayoutEffect(() => {
    const menu: HTMLDivElement | null = menuRef.current;
    if (!menu) {
      return;
    }
    const { width, height } = menu.getBoundingClientRect();
    menu.style.left = `${x + width + MARGEN > window.innerWidth ? Math.max(MARGEN, x - width) : x}px`;
    menu.style.top = `${y + height + MARGEN > window.innerHeight ? Math.max(MARGEN, window.innerHeight - height - MARGEN) : y}px`;
  }, [x, y]);

  useEffect(() => {
    menuRef.current?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
    const alPulsar = (evento: PointerEvent): void => {
      if (!menuRef.current?.contains(evento.target as Node)) {
        onCerrar();
      }
    };
    const alTeclear = (evento: KeyboardEvent): void => {
      if (evento.key === "Escape") {
        evento.stopPropagation();
        onCerrar();
      }
    };
    window.addEventListener("pointerdown", alPulsar, true);
    window.addEventListener("keydown", alTeclear, true);
    window.addEventListener("resize", onCerrar);
    window.addEventListener("blur", onCerrar);
    window.addEventListener("wheel", onCerrar, { passive: true });
    return (): void => {
      window.removeEventListener("pointerdown", alPulsar, true);
      window.removeEventListener("keydown", alTeclear, true);
      window.removeEventListener("resize", onCerrar);
      window.removeEventListener("blur", onCerrar);
      window.removeEventListener("wheel", onCerrar);
    };
  }, [onCerrar]);

  const visibles: (readonly OpcionMenu<Id>[])[] = grupos.filter((grupo: readonly OpcionMenu<Id>[]) => grupo.length > 0);

  return (
    <div
      ref={menuRef}
      role="menu"
      onContextMenu={(evento): void => evento.preventDefault()}
      onKeyDown={(evento): void => {
        if (evento.key !== "ArrowDown" && evento.key !== "ArrowUp") {
          return;
        }
        evento.preventDefault();
        const botones: HTMLButtonElement[] = Array.from(menuRef.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
        const actual: number = botones.indexOf(document.activeElement as HTMLButtonElement);
        const siguiente: number = (actual + (evento.key === "ArrowDown" ? 1 : -1) + botones.length) % botones.length;
        botones[siguiente]?.focus();
      }}
      style={{ left: x, top: y }}
      className="fixed z-50 min-w-52 rounded-lg border border-black/[.1] bg-background py-1 text-[12px] shadow-lg dark:border-white/[.15]"
    >
      {visibles.map((grupo: readonly OpcionMenu<Id>[], indice: number) => (
        <div key={indice} className={indice > 0 ? "mt-1 border-t border-black/[.08] pt-1 dark:border-white/[.1]" : ""}>
          {grupo.map((opcion: OpcionMenu<Id>) => (
            <button
              key={opcion.id}
              type="button"
              role="menuitem"
              disabled={opcion.deshabilitada}
              onClick={(): void => {
                onCerrar();
                onElegir(opcion.id);
              }}
              className={`flex w-full items-center justify-between gap-6 px-3 py-1.5 text-left outline-none hover:bg-black/[.05] focus:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-40 dark:hover:bg-white/[.08] dark:focus:bg-white/[.08] ${
                opcion.peligrosa ? "text-red-600 dark:text-red-400" : "text-zinc-800 dark:text-zinc-100"
              }`}
            >
              <span>{opcion.etiqueta}</span>
              {opcion.atajo && <span className="text-[11px] text-zinc-400">{opcion.atajo}</span>}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
