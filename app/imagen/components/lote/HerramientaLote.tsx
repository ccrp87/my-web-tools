"use client";

import { useCallback, useState } from "react";
import type { ReactNode, SyntheticEvent } from "react";
import { formatFileSize } from "../../lib/archivos";
import { descargarBlob } from "../../lib/lienzo";
import { crearZip } from "../../lib/zip";
import { Icono } from "../Iconos";
import { ZonaArchivos } from "../ZonaArchivos";
import type { ElementoLoteImagen, EstadoElementoLote, LoteImagenes, ProcesadorLote } from "./useLoteImagenes";

const TEXTO_ESTADO: Readonly<Record<EstadoElementoLote, string>> = {
  pendiente: "Pendiente",
  procesando: "Procesando",
  listo: "Listo",
  error: "Error",
};

const CLASE_BOTON_PRINCIPAL: string =
  "h-12 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]";

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-12 items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

/** Formatos que admite la zona de subida de la herramienta. */
export interface FormatosEntrada {
  accept: string;
  esAceptado: (archivo: File) => boolean;
  descripcion: string;
}

interface HerramientaLoteProps {
  lote: LoteImagenes;
  /** Genera el resultado de cada imagen con los ajustes actuales. */
  procesador: ProcesadorLote;
  /** Verbo del botón principal: "Redimensionar" → "Redimensionar 3 imágenes". */
  accion: string;
  /** Texto del botón mientras trabaja: "Redimensionando...". */
  accionEnCurso: string;
  nombreZip: string;
  /** Controles propios de la herramienta (se pintan dentro del panel "Ajustes"). */
  ajustes: ReactNode;
  /** Bloque opcional bajo los ajustes (p. ej. una vista previa). */
  extra?: ReactNode;
  formatos?: FormatosEntrada;
  /** Se deshabilita el botón principal con este motivo (p. ej. falta el logo). */
  motivoBloqueo?: string | null;
}

function FilaLote({
  elemento,
  bloqueado,
  onQuitar,
  onDimensiones,
}: {
  elemento: ElementoLoteImagen;
  bloqueado: boolean;
  onQuitar: (id: string) => void;
  onDimensiones: (id: string, ancho: number, alto: number) => void;
}): React.JSX.Element {
  const [sinMiniatura, setSinMiniatura] = useState<boolean>(false);
  const resultado = elemento.resultado;

  return (
    <li className="flex items-center gap-4 border-b border-black/[.05] px-5 py-3.5 last:border-b-0 dark:border-white/[.08]">
      {sinMiniatura ? (
        <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-500 dark:bg-zinc-800">
          <Icono nombre="imagen" tamano={22} />
        </span>
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:)
        <img
          src={elemento.urlMiniatura}
          alt=""
          onLoad={(evento: SyntheticEvent<HTMLImageElement>): void =>
            onDimensiones(elemento.id, evento.currentTarget.naturalWidth, evento.currentTarget.naturalHeight)
          }
          onError={(): void => setSinMiniatura(true)}
          className="h-14 w-14 shrink-0 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800"
        />
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[15px] font-medium text-black dark:text-zinc-50">{elemento.archivo.name}</span>
        <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
          {elemento.dimensiones ? `${elemento.dimensiones.ancho} × ${elemento.dimensiones.alto} · ` : ""}
          {formatFileSize(elemento.archivo.size)}
          {resultado && (
            <>
              {" → "}
              <strong className="font-semibold text-black dark:text-zinc-50">{formatFileSize(resultado.blob.size)}</strong>
            </>
          )}
        </span>
        {elemento.estado === "procesando" && (
          <span className="h-1.5 max-w-60 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950">
            <span className="block h-full w-1/3 animate-pulse rounded-full bg-indigo-600" />
          </span>
        )}
      </div>
      {resultado?.detalle && (
        <span className="shrink-0 rounded-md bg-green-100 px-2 py-1 text-[13px] font-semibold text-green-800 dark:bg-green-950 dark:text-green-300">
          {resultado.detalle}
        </span>
      )}
      <span
        className={`hidden w-24 shrink-0 text-right text-[13px] sm:block ${
          elemento.estado === "error" ? "text-red-700 dark:text-red-400" : "text-zinc-600 dark:text-zinc-400"
        }`}
      >
        {TEXTO_ESTADO[elemento.estado]}
      </span>
      {resultado && (
        <button
          type="button"
          aria-label={`Descargar ${resultado.nombre}`}
          onClick={(): void => descargarBlob(resultado.blob, resultado.nombre)}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
        >
          <Icono nombre="descargar" tamano={18} />
        </button>
      )}
      <button
        type="button"
        aria-label={`Quitar ${elemento.archivo.name}`}
        disabled={bloqueado}
        onClick={(): void => onQuitar(elemento.id)}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-zinc-500 hover:bg-black/[.05] disabled:opacity-40 dark:hover:bg-white/[.08]"
      >
        <Icono nombre="cerrar" tamano={18} />
      </button>
    </li>
  );
}

/**
 * Plantilla de las herramientas que procesan imágenes en lote: subida, lista con
 * estado por imagen, panel de ajustes, botón de procesar y descarga en ZIP.
 */
export function HerramientaLote({
  lote,
  procesador,
  accion,
  accionEnCurso,
  nombreZip,
  ajustes,
  extra,
  formatos,
  motivoBloqueo = null,
}: HerramientaLoteProps): React.JSX.Element {
  const [aviso, setAviso] = useState<string | null>(null);
  const [empaquetando, setEmpaquetando] = useState<boolean>(false);
  const { elementos, procesando, agregar } = lote;
  const listos: ElementoLoteImagen[] = elementos.filter((elemento: ElementoLoteImagen) => elemento.resultado !== null);
  const pendientes: number = elementos.length - listos.length;
  const descripcionFormatos: string = formatos?.descripcion ?? "JPG, PNG o WEBP";

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      setAviso(rechazados > 0 ? `Se ignoraron ${rechazados} archivo(s) que no son ${descripcionFormatos}.` : null);
      agregar(aceptados);
    },
    [agregar, descripcionFormatos],
  );

  const descargarTodo = async (): Promise<void> => {
    const resultados = listos.flatMap((elemento: ElementoLoteImagen) => (elemento.resultado ? [elemento.resultado] : []));
    if (resultados.length === 1) {
      descargarBlob(resultados[0].blob, resultados[0].nombre);
      return;
    }
    setEmpaquetando(true);
    try {
      descargarBlob(
        await crearZip(resultados.map((resultado) => ({ nombre: resultado.nombre, blob: resultado.blob }))),
        nombreZip,
      );
    } finally {
      setEmpaquetando(false);
    }
  };

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <ZonaArchivos
          onArchivos={alRecibir}
          compacta={elementos.length > 0}
          accept={formatos?.accept}
          esAceptado={formatos?.esAceptado}
          descripcionFormatos={descripcionFormatos}
          titulo={
            elementos.length > 0
              ? "Arrastra más imágenes aquí o haz clic para elegirlas"
              : "Arrastra tus imágenes aquí o haz clic para elegirlas"
          }
        />

        {aviso && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {aviso}
          </p>
        )}

        {elementos.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-black/[.08] bg-background dark:border-white/[.145]">
            <div className="flex items-center justify-between border-b border-black/[.08] px-5 py-2 dark:border-white/[.145]">
              <span className="text-sm font-semibold text-black dark:text-zinc-50">
                {elementos.length} {elementos.length === 1 ? "imagen" : "imágenes"}
              </span>
              <button
                type="button"
                onClick={lote.quitarTodos}
                disabled={procesando}
                className="h-10 rounded-lg px-3 text-sm font-medium text-zinc-600 hover:bg-black/[.04] disabled:opacity-40 dark:text-zinc-400 dark:hover:bg-white/[.06]"
              >
                Quitar todas
              </button>
            </div>
            <ul>
              {elementos.map((elemento: ElementoLoteImagen) => (
                <FilaLote
                  key={elemento.id}
                  elemento={elemento}
                  bloqueado={procesando}
                  onQuitar={lote.quitar}
                  onDimensiones={(id: string, ancho: number, alto: number): void =>
                    lote.fijarDimensiones(id, { ancho, alto })
                  }
                />
              ))}
            </ul>
          </div>
        )}
      </section>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-4">
        <fieldset
          disabled={procesando}
          className="flex min-w-0 flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]"
        >
          <legend className="sr-only">Ajustes</legend>
          <h2 className="text-base font-semibold text-black dark:text-zinc-50">Ajustes</h2>
          {ajustes}
        </fieldset>

        {extra}

        <div className="flex flex-col gap-3 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
          {motivoBloqueo && elementos.length > 0 && (
            <p className="text-[13px] text-amber-800 dark:text-amber-300">{motivoBloqueo}</p>
          )}
          <button
            type="button"
            disabled={procesando || pendientes === 0 || motivoBloqueo !== null}
            onClick={(): void => {
              void lote.procesar(procesador);
            }}
            className={CLASE_BOTON_PRINCIPAL}
          >
            {procesando
              ? accionEnCurso
              : `${accion} ${pendientes} ${pendientes === 1 ? "imagen" : "imágenes"}`}
          </button>
          <button
            type="button"
            disabled={listos.length === 0 || procesando || empaquetando}
            onClick={(): void => {
              void descargarTodo();
            }}
            className={CLASE_BOTON_SECUNDARIO}
          >
            <Icono nombre="descargar" tamano={18} />
            {listos.length > 1 ? (empaquetando ? "Preparando ZIP..." : "Descargar ZIP") : "Descargar"}
          </button>
        </div>
      </aside>
    </div>
  );
}
