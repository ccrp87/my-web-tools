"use client";

import { useState } from "react";
import type { ReactNode } from "react";
import { formatFileSize } from "../lib/archivos";
import type { ArchivoEmparejado, MedioProyecto } from "../lib/paquete";

const CLASE_FONDO: string = "fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4";
const CLASE_CAJA: string =
  "flex max-h-[90vh] w-full max-w-md flex-col gap-4 overflow-y-auto rounded-xl border border-black/[.08] bg-white p-4 shadow-xl dark:border-white/[.145] dark:bg-zinc-900";
const CLASE_OPCION: string =
  "flex flex-col items-start gap-0.5 rounded-lg border border-black/[.12] px-3 py-2.5 text-left transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.15] dark:hover:bg-white/[.08]";
const CLASE_SECUNDARIO: string =
  "flex items-center justify-center rounded-lg border border-black/[.12] px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.08]";
const CLASE_PRINCIPAL: string =
  "flex items-center justify-center rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white";

interface MarcoDialogoProps {
  titulo: string;
  descripcion: string;
  ocupado: boolean;
  onCerrar: () => void;
  children: ReactNode;
}

function MarcoDialogo({ titulo, descripcion, ocupado, onCerrar, children }: MarcoDialogoProps): React.JSX.Element {
  return (
    <div className={CLASE_FONDO} onClick={(): void => (ocupado ? undefined : onCerrar())}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        onClick={(evento: React.MouseEvent): void => evento.stopPropagation()}
        className={CLASE_CAJA}
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{titulo}</h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">{descripcion}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

export type DestinoProyecto = "drive" | "disco";

interface DialogoGuardarProps {
  destino: DestinoProyecto;
  /** Tamaño de los archivos del proyecto (video, clips, pistas y capas). */
  tamanoMedios: number;
  cantidadMedios: number;
  /** Archivo de Drive vinculado, que se sobrescribe salvo que se pida uno nuevo. */
  vinculo: string | null;
  ocupado: boolean;
  error: string | null;
  onGuardar: (conMedios: boolean, nuevo: boolean) => void;
  onCerrar: () => void;
}

/** Elegir qué guardar: solo los ajustes (ligero) o también el video y los demás archivos. */
export function DialogoGuardar({
  destino,
  tamanoMedios,
  cantidadMedios,
  vinculo,
  ocupado,
  error,
  onGuardar,
  onCerrar,
}: DialogoGuardarProps): React.JSX.Element {
  const [nuevo, setNuevo] = useState<boolean>(false);
  const enDrive: boolean = destino === "drive";
  const archivos: string = cantidadMedios === 1 ? "el video" : `el video y ${cantidadMedios - 1} archivo${cantidadMedios === 2 ? "" : "s"} más`;
  return (
    <MarcoDialogo
      titulo={enDrive ? "Guardar proyecto en Google Drive" : "Descargar proyecto"}
      descripcion="Un archivo .vproy con la edición, el tramo y las capas. Se abre desde Archivo › Abrir proyecto."
      ocupado={ocupado}
      onCerrar={onCerrar}
    >
      <button type="button" disabled={ocupado} onClick={(): void => onGuardar(false, nuevo)} className={CLASE_OPCION}>
        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">Solo los ajustes</span>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
          Archivo ligero. Al abrirlo se usan {archivos} de este equipo (o los eliges si no los encuentra).
        </span>
      </button>
      <button type="button" disabled={ocupado} onClick={(): void => onGuardar(true, nuevo)} className={CLASE_OPCION}>
        <span className="text-sm font-medium text-zinc-900 dark:text-zinc-50">Ajustes, video y archivos ({formatFileSize(tamanoMedios)})</span>
        <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Todo en un archivo, sin recomprimir: se abre en cualquier equipo.</span>
      </button>
      {enDrive && vinculo && (
        <label className="flex items-center gap-2 text-xs text-zinc-600 dark:text-zinc-300">
          <input type="checkbox" checked={nuevo} disabled={ocupado} onChange={(evento): void => setNuevo(evento.target.checked)} />
          Guardar como archivo nuevo (si no, se sobrescribe «{vinculo}»)
        </label>
      )}
      {ocupado && <p className="text-xs text-zinc-600 dark:text-zinc-300">Preparando el proyecto…</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      <button type="button" disabled={ocupado} onClick={onCerrar} className="self-end rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-black/[.04] disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[.08]">
        Cancelar
      </button>
    </MarcoDialogo>
  );
}

interface DialogoReenlazarProps {
  /** Archivos que el proyecto no trae dentro. */
  faltan: readonly MedioProyecto[];
  encontrados: ReadonlyMap<string, ArchivoEmparejado>;
  /** Referencia del video principal (sin él no se puede abrir). */
  refVideo: string;
  /** Cuántos de los que faltan hay recordados en este navegador. */
  recordados: number;
  puedeCarpeta: boolean;
  ocupado: boolean;
  error: string | null;
  onRecordados: () => void;
  onElegirArchivos: () => void;
  onElegirCarpeta: () => void;
  onAbrir: () => void;
  onCerrar: () => void;
}

function EstadoMedio({ emparejado }: { emparejado: ArchivoEmparejado | undefined }): React.JSX.Element {
  if (!emparejado) {
    return <span className="text-zinc-400">Falta</span>;
  }
  if (emparejado.exacto) {
    return <span className="text-emerald-600 dark:text-emerald-400">✓ Encontrado</span>;
  }
  return (
    <span className="text-amber-600 dark:text-amber-400" title={`Se usará «${emparejado.archivo.name}», pero su contenido no coincide con el guardado.`}>
      ⚠ No coincide
    </span>
  );
}

/** Buscar en este equipo los archivos de un proyecto guardado «solo ajustes». */
export function DialogoReenlazar({
  faltan,
  encontrados,
  refVideo,
  recordados,
  puedeCarpeta,
  ocupado,
  error,
  onRecordados,
  onElegirArchivos,
  onElegirCarpeta,
  onAbrir,
  onCerrar,
}: DialogoReenlazarProps): React.JSX.Element {
  const sinEncontrar: number = faltan.filter((medio: MedioProyecto): boolean => !encontrados.has(medio.ref)).length;
  const hayVideo: boolean = encontrados.has(refVideo) || !faltan.some((medio: MedioProyecto): boolean => medio.ref === refVideo);
  const inexactos: boolean = [...encontrados.values()].some((emparejado: ArchivoEmparejado): boolean => !emparejado.exacto);
  return (
    <MarcoDialogo
      titulo="Busca los archivos del proyecto"
      descripcion="El proyecto se guardó sin el video ni los archivos. Elígelos en este equipo: se reconocen por su contenido aunque cambie el nombre."
      ocupado={ocupado}
      onCerrar={onCerrar}
    >
      <ul className="flex flex-col divide-y divide-black/[.06] rounded-lg border border-black/[.08] text-xs dark:divide-white/[.08] dark:border-white/[.1]">
        {faltan.map((medio: MedioProyecto) => (
          <li key={medio.ref} className="flex items-center gap-2 px-3 py-1.5">
            <span className="min-w-0 flex-1 truncate text-zinc-800 dark:text-zinc-100" title={medio.nombre}>
              {medio.nombre}
              {medio.ref === refVideo && <span className="ml-1 text-zinc-500">(video)</span>}
            </span>
            <span className="shrink-0 text-zinc-500 dark:text-zinc-400">{formatFileSize(medio.tamano)}</span>
            <span className="w-24 shrink-0 text-right">
              <EstadoMedio emparejado={encontrados.get(medio.ref)} />
            </span>
          </li>
        ))}
      </ul>
      {recordados > 0 && sinEncontrar > 0 && (
        <button type="button" disabled={ocupado} onClick={onRecordados} className={CLASE_PRINCIPAL}>
          Cargar los de este equipo ({recordados})
        </button>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" disabled={ocupado || sinEncontrar === 0} onClick={onElegirArchivos} className={CLASE_SECUNDARIO}>
          Elegir archivos…
        </button>
        <button type="button" disabled={ocupado || sinEncontrar === 0} onClick={onElegirCarpeta} className={CLASE_SECUNDARIO}>
          {puedeCarpeta ? "Buscar en carpeta…" : "Elegir carpeta…"}
        </button>
      </div>
      {inexactos && (
        <p className="text-xs text-amber-700 dark:text-amber-400">
          Algún archivo tiene el mismo nombre pero otro contenido: se usará igual, aunque la edición puede no cuadrar.
        </p>
      )}
      {ocupado && <p className="text-xs text-zinc-600 dark:text-zinc-300">Buscando…</p>}
      {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      <div className="flex items-center justify-end gap-2">
        <button type="button" disabled={ocupado} onClick={onCerrar} className="rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-black/[.04] disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[.08]">
          Cancelar
        </button>
        <button type="button" disabled={ocupado || !hayVideo} onClick={onAbrir} className={CLASE_PRINCIPAL}>
          {sinEncontrar > 0 && hayVideo ? `Abrir sin ${sinEncontrar} archivo${sinEncontrar === 1 ? "" : "s"}` : "Abrir proyecto"}
        </button>
      </div>
    </MarcoDialogo>
  );
}

interface AvisoProyectoProps {
  texto: string;
  onCerrar: () => void;
}

/** Aviso flotante tras guardar o abrir un proyecto. */
export function AvisoProyecto({ texto, onCerrar }: AvisoProyectoProps): React.JSX.Element {
  return (
    <div role="status" className="fixed bottom-4 left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-3 rounded-lg bg-zinc-900 px-3 py-2 text-sm text-white shadow-xl dark:bg-zinc-100 dark:text-zinc-900">
      <span>{texto}</span>
      <button type="button" aria-label="Cerrar aviso" onClick={onCerrar} className="rounded px-1 opacity-70 hover:opacity-100">
        ✕
      </button>
    </div>
  );
}
