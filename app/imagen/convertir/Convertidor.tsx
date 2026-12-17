"use client";

import { useCallback, useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import { HerramientaLote } from "../components/lote/HerramientaLote";
import type { FormatosEntrada } from "../components/lote/HerramientaLote";
import { useLoteImagenes } from "../components/lote/useLoteImagenes";
import type { ResultadoLote } from "../components/lote/useLoteImagenes";
import { construirNombreSalida } from "../lib/archivos";
import type { TipoImagenSalida } from "../lib/archivos";
import { admiteCalidad, CALIDAD_INICIAL, CALIDAD_MAXIMA, CALIDAD_MINIMA, calidadParaCanvas } from "../lib/comprimir";
import {
  ACCEPT_CONVERTIR,
  DESCRIPCION_FORMATOS_CONVERTIR,
  esAceptadoParaConvertir,
  esHeic,
  etiquetaDestino,
  etiquetaFormato,
  OPCIONES_DESTINO,
} from "../lib/convertir";
import { cargarImagen, codificar, lienzoDesdeImagen } from "../lib/lienzo";

const FORMATOS: FormatosEntrada = {
  accept: ACCEPT_CONVERTIR,
  esAceptado: esAceptadoParaConvertir,
  descripcion: DESCRIPCION_FORMATOS_CONVERTIR,
};

/** HEIC solo lo decodifica Safari: en el resto se pasa a PNG con heic2any (carga diferida). */
async function decodificar(archivo: File): Promise<ImageBitmap> {
  if (!esHeic(archivo)) {
    return cargarImagen(archivo);
  }
  try {
    return await cargarImagen(archivo);
  } catch {
    const { default: heic2any } = await import("heic2any");
    const convertido: Blob | Blob[] = await heic2any({ blob: archivo, toType: "image/png" });
    return cargarImagen(Array.isArray(convertido) ? convertido[0] : convertido);
  }
}

async function convertir(archivo: File, tipo: TipoImagenSalida, calidad: number): Promise<ResultadoLote> {
  const bitmap: ImageBitmap = await decodificar(archivo);
  try {
    const blob: Blob = await codificar(lienzoDesdeImagen(bitmap), tipo, calidadParaCanvas(calidad));
    return {
      blob,
      nombre: construirNombreSalida(archivo.name, "", tipo),
      detalle: `${etiquetaFormato(archivo)} → ${etiquetaDestino(tipo)}`,
    };
  } finally {
    bitmap.close();
  }
}

export function Convertidor(): React.JSX.Element {
  const lote = useLoteImagenes("imagen/convertir");
  const { invalidar } = lote;
  const [destino, setDestino] = useState<TipoImagenSalida>("image/jpeg");
  const [calidad, setCalidad] = useState<number>(CALIDAD_INICIAL);
  const conCalidad: boolean = admiteCalidad(destino);

  const procesador = useCallback(
    (archivo: File): Promise<ResultadoLote> => convertir(archivo, destino, calidad),
    [destino, calidad],
  );

  const ajustes: React.JSX.Element = (
    <>
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-medium text-black dark:text-zinc-50">Convertir a</span>
        <GrupoSegmentado
          etiqueta="Formato de destino"
          opciones={OPCIONES_DESTINO}
          valor={destino}
          onCambio={(valor: TipoImagenSalida): void => {
            setDestino(valor);
            invalidar();
          }}
          columnas={3}
        />
        {destino === "image/jpeg" && (
          <p className="text-xs leading-5 text-amber-800 dark:text-amber-300">
            JPG no admite transparencia: las zonas transparentes se rellenan de blanco.
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2.5">
        <div className="flex items-baseline justify-between">
          <label htmlFor="calidad" className="text-sm font-medium text-black dark:text-zinc-50">
            Calidad
          </label>
          <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
            {conCalidad ? `${calidad}%` : "Sin pérdida"}
          </span>
        </div>
        <input
          id="calidad"
          type="range"
          min={CALIDAD_MINIMA}
          max={CALIDAD_MAXIMA}
          step={5}
          value={calidad}
          disabled={!conCalidad}
          onChange={(evento): void => {
            setCalidad(Number(evento.target.value));
            invalidar();
          }}
          className="w-full accent-indigo-700 disabled:opacity-50"
        />
        {conCalidad ? (
          <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span>Menor peso</span>
            <span>Mejor calidad</span>
          </div>
        ) : (
          <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            PNG guarda sin pérdida, así que la calidad no se aplica.
          </p>
        )}
      </div>

      <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
        De los GIF animados solo se convierte el primer fotograma. Los HEIC del iPhone pueden tardar unos segundos.
      </p>
    </>
  );

  return (
    <HerramientaLote
      lote={lote}
      procesador={procesador}
      accion="Convertir"
      accionEnCurso="Convirtiendo..."
      nombreZip="imagenes_convertidas.zip"
      ajustes={ajustes}
      formatos={FORMATOS}
    />
  );
}
