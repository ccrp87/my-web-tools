"use client";

import { useCallback, useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import { Icono } from "../components/Iconos";
import type { NombreIcono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import {
  ACCEPTED_IMAGE_TYPES,
  construirNombreConExtension,
  construirNombreSalida,
  isAcceptedImageType,
  tipoSalidaDe,
} from "../lib/archivos";
import type { TipoImagenSalida } from "../lib/archivos";
import { codificar, descargarBlob, recortarOrientado } from "../lib/lienzo";
import { fijarTamano, girarTransformacion, PROPORCIONES, valorProporcion } from "../lib/recorte";
import type { Tamano, Transformacion } from "../lib/recorte";
import { esSvg, TIPO_SVG } from "../lib/svg";
import { recortarSvg } from "../lib/svgDocumento";
import { crearZip } from "../lib/zip";
import type { ArchivoZip } from "../lib/zip";
import { CampoNumero } from "./CampoNumero";
import { EscenarioRecorte } from "./EscenarioRecorte";
import { tamanoDe, useLoteRecorte } from "./useLoteRecorte";
import type { ImagenRecorte } from "./useLoteRecorte";

/** Calidad de JPG/WEBP al exportar el recorte (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;

interface AccionTransformar {
  etiqueta: string;
  icono: NombreIcono;
  cambio: (actual: Transformacion) => Transformacion;
}

const ACCIONES_TRANSFORMAR: readonly AccionTransformar[] = [
  {
    etiqueta: "Girar a la izquierda",
    icono: "girarIzquierda",
    cambio: (actual: Transformacion): Transformacion => girarTransformacion(actual, -1),
  },
  {
    etiqueta: "Girar a la derecha",
    icono: "girar",
    cambio: (actual: Transformacion): Transformacion => girarTransformacion(actual, 1),
  },
  {
    etiqueta: "Voltear horizontal",
    icono: "voltearH",
    cambio: (actual: Transformacion): Transformacion => ({ ...actual, voltearH: !actual.voltearH }),
  },
  {
    etiqueta: "Voltear vertical",
    icono: "voltearV",
    cambio: (actual: Transformacion): Transformacion => ({ ...actual, voltearV: !actual.voltearV }),
  },
];

const SUFIJO_SALIDA: string = "_recortada";

/** Formatos que admite el recortador: los rasterizables más SVG. */
const ACCEPT_RECORTE: string = [...ACCEPTED_IMAGE_TYPES, TIPO_SVG, ".svg"].join(",");
const FORMATOS_RECORTE: string = "JPG, PNG, WEBP o SVG";

function esAceptadoRecorte(archivo: File): boolean {
  return isAcceptedImageType(archivo) || esSvg(archivo);
}

async function exportar(imagen: ImagenRecorte): Promise<ArchivoZip> {
  if (imagen.svg) {
    return {
      nombre: construirNombreConExtension(imagen.archivo.name, SUFIJO_SALIDA, "svg"),
      blob: recortarSvg(imagen.svg, imagen.transformacion, imagen.recorte),
    };
  }
  const tipo: TipoImagenSalida = tipoSalidaDe(imagen.archivo.type);
  const lienzo: HTMLCanvasElement = recortarOrientado(imagen.bitmap, imagen.transformacion, imagen.recorte);
  const blob: Blob = await codificar(lienzo, tipo, CALIDAD_EXPORTACION);
  return { nombre: construirNombreSalida(imagen.archivo.name, SUFIJO_SALIDA, tipo), blob };
}

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-12 items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

export function Recortador(): React.JSX.Element {
  const lote = useLoteRecorte();
  const { imagenes, seleccionada, agregar } = lote;
  const [aviso, setAviso] = useState<string | null>(null);
  const [exportando, setExportando] = useState<boolean>(false);

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      setAviso(rechazados > 0 ? `Se ignoraron ${rechazados} archivo(s) que no son ${FORMATOS_RECORTE}.` : null);
      void agregar(aceptados);
    },
    [agregar],
  );

  const descargar = async (objetivo: "actual" | "todas"): Promise<void> => {
    if (!seleccionada) {
      return;
    }
    setExportando(true);
    try {
      if (objetivo === "actual") {
        const archivo: ArchivoZip = await exportar(seleccionada);
        descargarBlob(archivo.blob, archivo.nombre);
        return;
      }
      const archivos: ArchivoZip[] = [];
      for (const imagen of imagenes) {
        archivos.push(await exportar(imagen));
      }
      descargarBlob(await crearZip(archivos), "imagenes_recortadas.zip");
    } catch (error: unknown) {
      console.error("[imagen/recortar] no se pudo exportar", error);
      setAviso("No se pudo generar la imagen recortada. Intenta con una imagen más pequeña.");
    } finally {
      setExportando(false);
    }
  };

  if (!seleccionada) {
    return (
      <div className="flex w-full flex-col gap-4">
        <ZonaArchivos
          onArchivos={alRecibir}
          titulo="Arrastra tus imágenes aquí o haz clic para elegirlas"
          accept={ACCEPT_RECORTE}
          esAceptado={esAceptadoRecorte}
          descripcionFormatos={FORMATOS_RECORTE}
        />
        {lote.cargando && <p className="text-sm text-zinc-600 dark:text-zinc-400">Cargando imágenes...</p>}
        {aviso && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {aviso}
          </p>
        )}
      </div>
    );
  }

  const tamano: Tamano = tamanoDe(seleccionada);
  const proporcion: number | null = valorProporcion(lote.proporcion);
  const varias: boolean = imagenes.length > 1;

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <div className="overflow-hidden rounded-2xl bg-zinc-900 p-4 sm:p-6">
          <EscenarioRecorte
            bitmap={seleccionada.bitmap}
            transformacion={seleccionada.transformacion}
            tamano={tamano}
            recorte={seleccionada.recorte}
            proporcion={proporcion}
            onCambio={lote.fijarRecorte}
          />
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-1">
          <span className="shrink-0 text-[13px] text-zinc-600 dark:text-zinc-400">
            {imagenes.length} {varias ? "imágenes" : "imagen"}
          </span>
          {imagenes.map((imagen: ImagenRecorte, indice: number) => {
            const activa: boolean = imagen.id === seleccionada.id;
            return (
              <button
                key={imagen.id}
                type="button"
                aria-label={`Imagen ${indice + 1}: ${imagen.archivo.name}`}
                aria-pressed={activa}
                onClick={(): void => lote.seleccionar(imagen.id)}
                className={`h-16 w-24 shrink-0 overflow-hidden rounded-lg ${
                  activa ? "ring-2 ring-indigo-600 ring-offset-2 ring-offset-zinc-50 dark:ring-offset-black" : "opacity-80 hover:opacity-100"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura local (blob:) */}
                <img src={imagen.urlMiniatura} alt="" className="h-full w-full object-cover" />
              </button>
            );
          })}
        </div>

        <ZonaArchivos
          onArchivos={alRecibir}
          compacta
          titulo="Añadir más imágenes"
          accept={ACCEPT_RECORTE}
          esAceptado={esAceptadoRecorte}
          descripcionFormatos={FORMATOS_RECORTE}
        />
        {aviso && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {aviso}
          </p>
        )}
      </section>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Ajustes de recorte</h2>
          <span className="truncate text-[13px] text-zinc-600 dark:text-zinc-400">
            {seleccionada.archivo.name} · {tamano.ancho} × {tamano.alto}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-black dark:text-zinc-50">Proporción</span>
          <GrupoSegmentado
            etiqueta="Proporción"
            opciones={PROPORCIONES}
            valor={lote.proporcion}
            onCambio={lote.cambiarProporcion}
            columnas={3}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <CampoNumero
            key={`ancho-${seleccionada.id}-${seleccionada.recorte.ancho}`}
            etiqueta="Ancho (px)"
            valor={seleccionada.recorte.ancho}
            onConfirmar={(valor: number): void =>
              lote.fijarRecorte(fijarTamano(seleccionada.recorte, "ancho", valor, tamano, proporcion))
            }
          />
          <CampoNumero
            key={`alto-${seleccionada.id}-${seleccionada.recorte.alto}`}
            etiqueta="Alto (px)"
            valor={seleccionada.recorte.alto}
            onConfirmar={(valor: number): void =>
              lote.fijarRecorte(fijarTamano(seleccionada.recorte, "alto", valor, tamano, proporcion))
            }
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-black dark:text-zinc-50">Girar y voltear</span>
          <div className="flex gap-2">
            {ACCIONES_TRANSFORMAR.map((accion: AccionTransformar) => (
              <button
                key={accion.etiqueta}
                type="button"
                aria-label={accion.etiqueta}
                title={accion.etiqueta}
                onClick={(): void => lote.transformar(accion.cambio)}
                className="flex h-11 w-12 items-center justify-center rounded-lg border border-black/[.1] text-zinc-700 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
              >
                <Icono nombre={accion.icono} tamano={18} />
              </button>
            ))}
          </div>
        </div>

        {varias && (
          <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={lote.aplicarATodas}
              onChange={(evento): void => lote.setAplicarATodas(evento.target.checked)}
              className="h-[18px] w-[18px] accent-indigo-700"
            />
            Aplicar los cambios a las {imagenes.length} imágenes
          </label>
        )}

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={exportando}
            onClick={(): void => {
              void descargar("actual");
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
          >
            <Icono nombre="descargar" tamano={18} />
            {exportando ? "Generando..." : varias ? "Descargar esta imagen" : "Descargar"}
          </button>
          {varias && (
            <button
              type="button"
              disabled={exportando}
              onClick={(): void => {
                void descargar("todas");
              }}
              className={CLASE_BOTON_SECUNDARIO}
            >
              Descargar todas (ZIP)
            </button>
          )}
          <button
            type="button"
            disabled={exportando}
            onClick={(): void => lote.quitar(seleccionada.id)}
            className="h-10 rounded-lg text-sm font-medium text-zinc-600 hover:bg-black/[.04] disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[.06]"
          >
            Quitar esta imagen
          </button>
        </div>
      </aside>
    </div>
  );
}
