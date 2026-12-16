"use client";

import { useCallback, useState } from "react";
import type { SyntheticEvent } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { construirNombreSalida, formatFileSize, porcentajeAhorro } from "../lib/archivos";
import {
  admiteCalidad,
  CALIDAD_INICIAL,
  CALIDAD_MAXIMA,
  CALIDAD_MINIMA,
  OPCIONES_FORMATO,
  resolverTipoSalida,
} from "../lib/comprimir";
import type { FormatoSalida } from "../lib/comprimir";
import { descargarBlob } from "../lib/lienzo";
import { crearZip } from "../lib/zip";
import { useLoteCompresion } from "./useLoteCompresion";
import type { ElementoLote, EstadoElemento } from "./useLoteCompresion";

const TEXTO_ESTADO: Readonly<Record<EstadoElemento, string>> = {
  pendiente: "Pendiente",
  procesando: "Procesando",
  listo: "Listo",
  error: "Error",
};

const SUFIJO: string = "_comprimida";

function nombreResultado(elemento: ElementoLote): string {
  return elemento.resultado
    ? construirNombreSalida(elemento.archivo.name, SUFIJO, elemento.resultado.tipo)
    : elemento.archivo.name;
}

function FilaElemento({
  elemento,
  bloqueado,
  onQuitar,
  onDimensiones,
}: {
  elemento: ElementoLote;
  bloqueado: boolean;
  onQuitar: (id: string) => void;
  onDimensiones: (id: string, ancho: number, alto: number) => void;
}): React.JSX.Element {
  const resultado = elemento.resultado;
  const ahorro: number = resultado ? porcentajeAhorro(elemento.archivo.size, resultado.blob.size) : 0;

  return (
    <li className="flex items-center gap-4 border-b border-black/[.05] px-5 py-3.5 last:border-b-0 dark:border-white/[.08]">
      {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) */}
      <img
        src={elemento.urlMiniatura}
        alt=""
        onLoad={(evento: SyntheticEvent<HTMLImageElement>): void =>
          onDimensiones(elemento.id, evento.currentTarget.naturalWidth, evento.currentTarget.naturalHeight)
        }
        className="h-14 w-14 shrink-0 rounded-lg bg-zinc-100 object-cover dark:bg-zinc-800"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-[15px] font-medium text-black dark:text-zinc-50">{elemento.archivo.name}</span>
        <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
          {elemento.dimensiones ? `${elemento.dimensiones.ancho} × ${elemento.dimensiones.alto} · ` : ""}
          {formatFileSize(elemento.archivo.size)}
          {resultado && (
            <>
              {" → "}
              <strong className="font-semibold text-black dark:text-zinc-50">
                {formatFileSize(resultado.blob.size)}
              </strong>
            </>
          )}
        </span>
        {elemento.estado === "procesando" && (
          <span className="h-1.5 max-w-60 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950">
            <span className="block h-full w-1/3 animate-pulse rounded-full bg-indigo-600" />
          </span>
        )}
      </div>
      {resultado && (
        <span className="shrink-0 rounded-md bg-green-100 px-2 py-1 text-[13px] font-semibold text-green-800 dark:bg-green-950 dark:text-green-300">
          {resultado.sinCambios ? "Sin cambios" : `−${ahorro}%`}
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
          aria-label={`Descargar ${nombreResultado(elemento)}`}
          onClick={(): void => descargarBlob(resultado.blob, nombreResultado(elemento))}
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

export function Compresor(): React.JSX.Element {
  const lote = useLoteCompresion();
  const [calidad, setCalidad] = useState<number>(CALIDAD_INICIAL);
  const [formato, setFormato] = useState<FormatoSalida>("mantener");
  const [aviso, setAviso] = useState<string | null>(null);
  const [empaquetando, setEmpaquetando] = useState<boolean>(false);

  const { elementos, procesando, invalidar, agregar } = lote;
  const listos: ElementoLote[] = elementos.filter((elemento: ElementoLote) => elemento.estado === "listo");
  const pendientes: number = elementos.length - listos.length;
  const totalAntes: number = elementos.reduce((suma: number, elemento: ElementoLote) => suma + elemento.archivo.size, 0);
  const totalDespues: number = listos.reduce(
    (suma: number, elemento: ElementoLote) => suma + (elemento.resultado?.blob.size ?? 0),
    0,
  );
  const todosListos: boolean = elementos.length > 0 && pendientes === 0;
  const calidadAplica: boolean = elementos.some((elemento: ElementoLote) =>
    admiteCalidad(resolverTipoSalida(formato, elemento.archivo.type)),
  ) || elementos.length === 0;

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      setAviso(rechazados > 0 ? `Se ignoraron ${rechazados} archivo(s) que no son JPG, PNG o WEBP.` : null);
      agregar(aceptados);
    },
    [agregar],
  );

  const cambiarCalidad = (valor: number): void => {
    setCalidad(valor);
    invalidar();
  };

  const cambiarFormato = (valor: FormatoSalida): void => {
    setFormato(valor);
    invalidar();
  };

  const descargarTodo = async (): Promise<void> => {
    if (listos.length === 1 && listos[0].resultado) {
      descargarBlob(listos[0].resultado.blob, nombreResultado(listos[0]));
      return;
    }
    setEmpaquetando(true);
    try {
      const zip: Blob = await crearZip(
        listos.flatMap((elemento: ElementoLote) =>
          elemento.resultado ? [{ nombre: nombreResultado(elemento), blob: elemento.resultado.blob }] : [],
        ),
      );
      descargarBlob(zip, "imagenes_comprimidas.zip");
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
              {elementos.map((elemento: ElementoLote) => (
                <FilaElemento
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
        <div className="flex flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
          <h2 className="text-base font-semibold text-black dark:text-zinc-50">Ajustes</h2>

          <div className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between">
              <label htmlFor="calidad" className="text-sm font-medium text-black dark:text-zinc-50">
                Calidad
              </label>
              <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{calidad}%</span>
            </div>
            <input
              id="calidad"
              type="range"
              min={CALIDAD_MINIMA}
              max={CALIDAD_MAXIMA}
              step={5}
              value={calidad}
              disabled={procesando || !calidadAplica}
              onChange={(evento): void => cambiarCalidad(Number(evento.target.value))}
              className="w-full accent-indigo-700 disabled:opacity-50"
            />
            <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
              <span>Menor peso</span>
              <span>Mejor calidad</span>
            </div>
          </div>

          <div className="flex flex-col gap-2.5">
            <span className="text-sm font-medium text-black dark:text-zinc-50">Formato de salida</span>
            <GrupoSegmentado
              etiqueta="Formato de salida"
              opciones={OPCIONES_FORMATO}
              valor={formato}
              onCambio={cambiarFormato}
              columnas={4}
              deshabilitado={procesando}
            />
            {!calidadAplica && (
              <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
                PNG no tiene pérdida: la calidad no le afecta. Usa WEBP o JPG para reducir más el peso.
              </p>
            )}
          </div>

          <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Al recodificar se eliminan los metadatos EXIF (ubicación, cámara). La orientación se conserva.
          </p>
        </div>

        <div className="flex flex-col gap-3.5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
          <div className="flex justify-between text-sm text-zinc-600 dark:text-zinc-400">
            <span>Peso original</span>
            <span className="text-black dark:text-zinc-50">{formatFileSize(totalAntes)}</span>
          </div>
          <div className="flex justify-between text-sm text-zinc-600 dark:text-zinc-400">
            <span>Peso final</span>
            <span className="font-semibold text-black dark:text-zinc-50">
              {todosListos ? formatFileSize(totalDespues) : "—"}
            </span>
          </div>
          <div className="h-px bg-black/[.08] dark:bg-white/[.145]" />
          <div className="flex items-baseline justify-between">
            <span className="text-sm font-medium text-black dark:text-zinc-50">Ahorro</span>
            <span className="text-2xl font-bold text-green-700 dark:text-green-400">
              {todosListos ? `−${porcentajeAhorro(totalAntes, totalDespues)}%` : "—"}
            </span>
          </div>
          <button
            type="button"
            disabled={procesando || pendientes === 0}
            onClick={(): void => {
              void lote.procesar(formato, calidad);
            }}
            className="h-12 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
          >
            {procesando
              ? "Comprimiendo..."
              : `Comprimir ${pendientes} ${pendientes === 1 ? "imagen" : "imágenes"}`}
          </button>
          <button
            type="button"
            disabled={listos.length === 0 || procesando || empaquetando}
            onClick={(): void => {
              void descargarTodo();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]"
          >
            <Icono nombre="descargar" tamano={18} />
            {listos.length > 1 ? (empaquetando ? "Preparando ZIP..." : "Descargar ZIP") : "Descargar"}
          </button>
        </div>
      </aside>
    </div>
  );
}
