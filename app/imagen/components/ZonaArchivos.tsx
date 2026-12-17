"use client";

import { useCallback, useEffect, useState } from "react";
import type { ChangeEvent, DragEvent } from "react";
import { ACCEPTED_IMAGE_TYPES, isAcceptedImageType } from "../lib/archivos";
import { Icono } from "./Iconos";

interface ZonaArchivosProps {
  /** Recibe las imágenes válidas y cuántos archivos se descartaron. */
  onArchivos: (aceptados: File[], rechazados: number) => void;
  titulo: string;
  compacta?: boolean;
  /** Valor del atributo `accept` del selector (por defecto JPG, PNG y WEBP). */
  accept?: string;
  /** Decide si un archivo es válido (por defecto JPG, PNG y WEBP). */
  esAceptado?: (archivo: File) => boolean;
  /** Texto bajo el título con los formatos admitidos. */
  descripcionFormatos?: string;
  /** Permite elegir varias imágenes (por defecto sí). */
  multiple?: boolean;
}

function separar(
  archivos: readonly File[],
  esAceptado: (archivo: File) => boolean,
): { aceptados: File[]; rechazados: number } {
  const aceptados: File[] = archivos.filter(esAceptado);
  return { aceptados, rechazados: archivos.length - aceptados.length };
}

/** Zona para arrastrar, elegir o pegar (Ctrl+V) varias imágenes. */
export function ZonaArchivos({
  onArchivos,
  titulo,
  compacta = false,
  accept = ACCEPTED_IMAGE_TYPES.join(","),
  esAceptado = isAcceptedImageType,
  descripcionFormatos = "JPG, PNG o WEBP",
  multiple = true,
}: ZonaArchivosProps): React.JSX.Element {
  const [arrastrando, setArrastrando] = useState<boolean>(false);

  const entregar = useCallback(
    (archivos: readonly File[]): void => {
      if (archivos.length === 0) {
        return;
      }
      const { aceptados, rechazados } = separar(archivos, esAceptado);
      onArchivos(aceptados, rechazados);
    },
    [onArchivos, esAceptado],
  );

  useEffect(() => {
    const alPegar = (evento: ClipboardEvent): void => {
      const archivos: File[] = Array.from(evento.clipboardData?.files ?? []);
      if (archivos.length > 0) {
        evento.preventDefault();
        entregar(archivos);
      }
    };
    window.addEventListener("paste", alPegar);
    return (): void => window.removeEventListener("paste", alPegar);
  }, [entregar]);

  const alSeleccionar = (evento: ChangeEvent<HTMLInputElement>): void => {
    entregar(Array.from(evento.target.files ?? []));
    evento.target.value = "";
  };

  const alSoltar = (evento: DragEvent<HTMLLabelElement>): void => {
    evento.preventDefault();
    setArrastrando(false);
    entregar(Array.from(evento.dataTransfer.files));
  };

  return (
    <label
      onDrop={alSoltar}
      onDragOver={(evento: DragEvent<HTMLLabelElement>): void => {
        evento.preventDefault();
        setArrastrando(true);
      }}
      onDragLeave={(): void => setArrastrando(false)}
      className={`flex w-full cursor-pointer items-center justify-center gap-4 rounded-2xl border-2 border-dashed px-6 text-center transition-colors focus-within:ring-2 focus-within:ring-indigo-500 ${
        compacta ? "py-6 sm:text-left" : "flex-col py-14"
      } ${
        arrastrando
          ? "border-indigo-500 bg-indigo-100 dark:bg-indigo-950"
          : "border-indigo-300 bg-indigo-50 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950/40 dark:hover:bg-indigo-950"
      }`}
    >
      <Icono nombre="subir" tamano={compacta ? 26 : 32} className="shrink-0 text-indigo-700 dark:text-indigo-300" />
      <span className="flex flex-col gap-1">
        <span className="text-base font-semibold text-indigo-900 dark:text-indigo-100">{titulo}</span>
        <span className="text-[13px] text-indigo-700 dark:text-indigo-300">
          {descripcionFormatos} · también puedes pegar con Ctrl+V
        </span>
      </span>
      <input
        type="file"
        multiple={multiple}
        accept={accept}
        onChange={alSeleccionar}
        className="sr-only"
      />
    </label>
  );
}
