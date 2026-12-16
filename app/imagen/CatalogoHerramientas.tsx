"use client";

import Link from "next/link";
import { useState } from "react";
import { Icono } from "./components/Iconos";
import { CATEGORIAS, filtrarPorCategoria } from "./herramientas";
import type { Categoria, HerramientaImagen } from "./herramientas";

const CLASE_ETIQUETA: string =
  "rounded-md bg-zinc-100 px-2 py-0.5 text-xs font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300";

function ContenidoTarjeta({ herramienta }: { herramienta: HerramientaImagen }): React.JSX.Element {
  const disponible: boolean = herramienta.ruta !== null;
  return (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
          <Icono nombre={herramienta.icono} tamano={22} />
        </span>
        <span className="flex flex-wrap justify-end gap-1.5">
          {!disponible && <span className={CLASE_ETIQUETA}>Próximamente</span>}
          {herramienta.usaIa && <span className={CLASE_ETIQUETA}>IA</span>}
        </span>
      </div>
      <div className="flex flex-col gap-1">
        <span className="text-base font-semibold text-black dark:text-zinc-50">{herramienta.nombre}</span>
        <span className="text-sm leading-5 text-zinc-600 dark:text-zinc-400">{herramienta.descripcion}</span>
      </div>
    </>
  );
}

/** Pestañas por categoría y cuadrícula de herramientas de imagen. */
interface CatalogoHerramientasProps {
  /** Herramientas con la ruta ya adaptada al host (con o sin prefijo `/imagen`). */
  herramientas: readonly HerramientaImagen[];
}

export function CatalogoHerramientas({ herramientas }: CatalogoHerramientasProps): React.JSX.Element {
  const [categoria, setCategoria] = useState<Categoria | "todas">("todas");
  const visibles: HerramientaImagen[] = filtrarPorCategoria(herramientas, categoria);

  return (
    <section className="flex w-full flex-col gap-5">
      <div role="group" aria-label="Filtrar por categoría" className="flex flex-wrap justify-center gap-2">
        {CATEGORIAS.map((opcion) => {
          const activa: boolean = opcion.id === categoria;
          return (
            <button
              key={opcion.id}
              type="button"
              aria-pressed={activa}
              onClick={(): void => setCategoria(opcion.id)}
              className={`h-10 rounded-full border px-4 text-sm font-medium transition-colors ${
                activa
                  ? "border-foreground bg-foreground text-background"
                  : "border-black/[.1] bg-background text-zinc-700 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
              }`}
            >
              {opcion.etiqueta}
            </button>
          );
        })}
      </div>

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-4">
        {visibles.map((herramienta: HerramientaImagen) => (
          <li key={herramienta.id} className="flex">
            {herramienta.ruta ? (
              <Link
                href={herramienta.ruta}
                className="flex w-full flex-col gap-3.5 rounded-2xl border border-black/[.08] bg-background p-5 transition-colors hover:border-indigo-300 hover:bg-indigo-50/40 dark:border-white/[.145] dark:hover:border-indigo-700 dark:hover:bg-indigo-950/30"
              >
                <ContenidoTarjeta herramienta={herramienta} />
              </Link>
            ) : (
              <div
                aria-disabled="true"
                className="flex w-full flex-col gap-3.5 rounded-2xl border border-dashed border-black/[.1] p-5 opacity-70 dark:border-white/[.15]"
              >
                <ContenidoTarjeta herramienta={herramienta} />
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
