"use client";

import { useRef } from "react";
import type { ChangeEvent, ReactNode } from "react";

/** Controles compactos del editor de video (mismo estilo que los paneles del editor SVG). */

export const CLASE_BOTON: string =
  "flex h-7 items-center justify-center gap-1.5 rounded-md border border-black/[.1] px-2.5 text-[12px] font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

export const CLASE_BOTON_ICONO: string =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-700 hover:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/[.08]";

/** Sección de panel con título en versalitas. */
export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2.5 border-b border-black/[.06] px-3 py-3 dark:border-white/[.08]">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{titulo}</h3>
      {children}
    </section>
  );
}

/** Ajuste con etiqueta y nota opcional. */
export function Ajuste({ titulo, nota, children }: { titulo: string; nota?: ReactNode; children: ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-[12px] text-zinc-700 dark:text-zinc-300">{titulo}</span>
      {children}
      {nota && <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">{nota}</p>}
    </div>
  );
}

export interface OpcionSegmento<T extends string> {
  id: T;
  etiqueta: string;
}

/** Botones excluyentes compactos. */
export function Segmentos<T extends string>({
  etiqueta,
  opciones,
  valor,
  onCambio,
}: {
  etiqueta: string;
  opciones: readonly OpcionSegmento<T>[];
  valor: T;
  onCambio: (valor: T) => void;
}): React.JSX.Element {
  return (
    <div
      role="group"
      aria-label={etiqueta}
      className="grid gap-0.5 rounded-md bg-black/[.05] p-0.5 dark:bg-white/[.07]"
      style={{ gridTemplateColumns: `repeat(${opciones.length}, minmax(0, 1fr))` }}
    >
      {opciones.map((opcion: OpcionSegmento<T>) => {
        const activo: boolean = opcion.id === valor;
        return (
          <button
            key={opcion.id}
            type="button"
            aria-pressed={activo}
            onClick={(): void => onCambio(opcion.id)}
            className={`h-6 truncate rounded px-1 text-[12px] font-medium ${
              activo
                ? "bg-background text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-50"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {opcion.etiqueta}
          </button>
        );
      })}
    </div>
  );
}

/** Botón que se queda pulsado (activo/inactivo). */
export function Interruptor({
  etiqueta,
  activo,
  onCambio,
  children,
}: {
  etiqueta: string;
  activo: boolean;
  onCambio: (activo: boolean) => void;
  children: ReactNode;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-pressed={activo}
      aria-label={etiqueta}
      title={etiqueta}
      onClick={(): void => onCambio(!activo)}
      className={`${CLASE_BOTON} ${activo ? "border-indigo-500 bg-indigo-50 text-indigo-700 dark:border-indigo-400 dark:bg-indigo-500/15 dark:text-indigo-200" : ""}`}
    >
      {children}
    </button>
  );
}

/** Botón que abre el selector de archivos del sistema. */
export function BotonArchivo({
  accept,
  multiple = false,
  onArchivos,
  children,
}: {
  accept: string;
  multiple?: boolean;
  onArchivos: (archivos: File[]) => void;
  children: ReactNode;
}): React.JSX.Element {
  const entradaRef = useRef<HTMLInputElement>(null);
  const alElegir = (evento: ChangeEvent<HTMLInputElement>): void => {
    const archivos: File[] = Array.from(evento.target.files ?? []);
    evento.target.value = "";
    if (archivos.length > 0) {
      onArchivos(archivos);
    }
  };
  return (
    <>
      <button type="button" onClick={(): void => entradaRef.current?.click()} className={CLASE_BOTON}>
        {children}
      </button>
      <input
        ref={entradaRef}
        type="file"
        accept={accept}
        multiple={multiple}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        onChange={alElegir}
      />
    </>
  );
}
