"use client";

import { useCallback, useState } from "react";
import { HerramientaLote } from "../components/lote/HerramientaLote";
import type { FormatosEntrada } from "../components/lote/HerramientaLote";
import { useLoteImagenes } from "../components/lote/useLoteImagenes";
import type { ResultadoLote } from "../components/lote/useLoteImagenes";
import { construirNombreConExtension, construirNombreSalida, tipoSalidaDe } from "../lib/archivos";
import { ACCEPT_CON_SVG, DESCRIPCION_CON_SVG, esImagenOSvg, esSvg } from "../lib/svg";
import { redimensionarSvg } from "../lib/svgDocumento";
import type { SvgRedimensionado } from "../lib/svgDocumento";
import type { TipoImagenSalida } from "../lib/archivos";
import { cargarImagen, codificar } from "../lib/lienzo";
import type { Tamano } from "../lib/recorte";
import {
  calcularTamanoDestino,
  escalarImagen,
  PORCENTAJE_INICIAL,
  PORCENTAJE_MAXIMO,
  PORCENTAJE_MINIMO,
} from "../lib/redimensionar";
import type { ModoRedimension, OpcionesRedimension } from "../lib/redimensionar";

/** Calidad de JPG/WEBP al guardar la imagen redimensionada (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;

const MODOS: readonly { id: ModoRedimension; etiqueta: string }[] = [
  { id: "porcentaje", etiqueta: "Porcentaje" },
  { id: "pixeles", etiqueta: "Píxeles" },
];

const CLASE_CAMPO: string =
  "h-11 w-full rounded-lg border border-black/[.1] bg-background px-3 text-[15px] font-medium text-black placeholder:font-normal placeholder:text-zinc-400 dark:border-white/[.15] dark:text-zinc-50";

/** Texto del campo → número positivo, o `null` si está vacío o no es válido. */
function aMedida(texto: string): number | null {
  const numero: number = Number.parseInt(texto, 10);
  return Number.isFinite(numero) && numero > 0 ? numero : null;
}

const SUFIJO_SALIDA: string = "_redimensionada";

const FORMATOS: FormatosEntrada = {
  accept: ACCEPT_CON_SVG,
  esAceptado: esImagenOSvg,
  descripcion: DESCRIPCION_CON_SVG,
};

/** El SVG solo cambia de width/height: sigue siendo vectorial. */
async function redimensionarVectorial(archivo: File, opciones: OpcionesRedimension): Promise<ResultadoLote> {
  const { blob, tamano }: SvgRedimensionado = redimensionarSvg(
    await archivo.text(),
    (original: Tamano): Tamano => calcularTamanoDestino(original, opciones),
  );
  return {
    blob,
    nombre: construirNombreConExtension(archivo.name, SUFIJO_SALIDA, "svg"),
    detalle: `${tamano.ancho} × ${tamano.alto}`,
  };
}

async function redimensionar(archivo: File, opciones: OpcionesRedimension): Promise<ResultadoLote> {
  if (esSvg(archivo)) {
    return redimensionarVectorial(archivo, opciones);
  }
  const bitmap: ImageBitmap = await cargarImagen(archivo);
  try {
    const destino: Tamano = calcularTamanoDestino({ ancho: bitmap.width, alto: bitmap.height }, opciones);
    const tipo: TipoImagenSalida = tipoSalidaDe(archivo.type);
    const blob: Blob = await codificar(escalarImagen(bitmap, destino), tipo, CALIDAD_EXPORTACION);
    return {
      blob,
      nombre: construirNombreSalida(archivo.name, SUFIJO_SALIDA, tipo),
      detalle: `${destino.ancho} × ${destino.alto}`,
    };
  } finally {
    bitmap.close();
  }
}

export function Redimensionador(): React.JSX.Element {
  const lote = useLoteImagenes("imagen/redimensionar");
  const { invalidar } = lote;
  const [modo, setModo] = useState<ModoRedimension>("porcentaje");
  const [porcentaje, setPorcentaje] = useState<number>(PORCENTAJE_INICIAL);
  const [ancho, setAncho] = useState<string>("");
  const [alto, setAlto] = useState<string>("");
  const [mantenerProporcion, setMantenerProporcion] = useState<boolean>(true);
  const [noAmpliar, setNoAmpliar] = useState<boolean>(true);

  const opciones: OpcionesRedimension = {
    modo,
    porcentaje,
    ancho: aMedida(ancho),
    alto: aMedida(alto),
    mantenerProporcion,
    noAmpliar,
  };
  const faltanMedidas: boolean = modo === "pixeles" && opciones.ancho === null && opciones.alto === null;

  /** Cualquier cambio de ajuste descarta los resultados ya generados. */
  const cambiar = useCallback(
    <T,>(fijar: (valor: T) => void) =>
      (valor: T): void => {
        fijar(valor);
        invalidar();
      },
    [invalidar],
  );

  const procesador = useCallback(
    (archivo: File): Promise<ResultadoLote> => redimensionar(archivo, opciones),
    // `opciones` se reconstruye en cada render; sus campos son las dependencias reales.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [modo, porcentaje, ancho, alto, mantenerProporcion, noAmpliar],
  );

  const ajustes: React.JSX.Element = (
    <>
      <div role="radiogroup" aria-label="Modo" className="grid grid-cols-2 gap-1 rounded-xl bg-zinc-100 p-1 dark:bg-zinc-900">
        {MODOS.map((opcion) => {
          const activo: boolean = opcion.id === modo;
          return (
            <button
              key={opcion.id}
              type="button"
              role="radio"
              aria-checked={activo}
              onClick={(): void => cambiar(setModo)(opcion.id)}
              className={`h-10 rounded-lg text-sm font-medium transition-colors ${
                activo
                  ? "bg-background text-black shadow-sm dark:bg-zinc-800 dark:text-zinc-50"
                  : "text-zinc-600 hover:text-black dark:text-zinc-400 dark:hover:text-zinc-50"
              }`}
            >
              {opcion.etiqueta}
            </button>
          );
        })}
      </div>

      {modo === "porcentaje" ? (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="porcentaje" className="text-sm font-medium text-black dark:text-zinc-50">
              Tamaño
            </label>
            <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{porcentaje}%</span>
          </div>
          <input
            id="porcentaje"
            type="range"
            min={PORCENTAJE_MINIMO}
            max={PORCENTAJE_MAXIMO}
            step={1}
            value={porcentaje}
            onChange={(evento): void => cambiar(setPorcentaje)(Number(evento.target.value))}
            className="w-full accent-indigo-700"
          />
          <div className="flex justify-between text-xs text-zinc-600 dark:text-zinc-400">
            <span>{PORCENTAJE_MINIMO}%</span>
            <span>100%</span>
            <span>{PORCENTAJE_MAXIMO}%</span>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
              Ancho (px)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Auto"
                value={ancho}
                onChange={(evento): void => cambiar(setAncho)(evento.target.value)}
                className={CLASE_CAMPO}
              />
            </label>
            <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
              Alto (px)
              <input
                type="number"
                inputMode="numeric"
                min={1}
                placeholder="Auto"
                value={alto}
                onChange={(evento): void => cambiar(setAlto)(evento.target.value)}
                className={CLASE_CAMPO}
              />
            </label>
          </div>
          <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
            Deja un campo vacío para calcularlo según la proporción de cada imagen.
          </p>
          <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
            <input
              type="checkbox"
              checked={mantenerProporcion}
              onChange={(evento): void => cambiar(setMantenerProporcion)(evento.target.checked)}
              className="h-[18px] w-[18px] accent-indigo-700"
            />
            Mantener proporción
          </label>
        </div>
      )}

      <label className="flex items-center gap-2.5 text-sm text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={noAmpliar}
          onChange={(evento): void => cambiar(setNoAmpliar)(evento.target.checked)}
          className="h-[18px] w-[18px] accent-indigo-700"
        />
        No ampliar imágenes más pequeñas
      </label>
    </>
  );

  return (
    <HerramientaLote
      lote={lote}
      procesador={procesador}
      accion="Redimensionar"
      accionEnCurso="Redimensionando..."
      nombreZip="imagenes_redimensionadas.zip"
      ajustes={ajustes}
      formatos={FORMATOS}
      motivoBloqueo={faltanMedidas ? "Indica el ancho, el alto o ambos." : null}
    />
  );
}
