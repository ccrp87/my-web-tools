"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { HerramientaLote } from "../components/lote/HerramientaLote";
import type { ProcesadorLote, ResultadoLote } from "../components/lote/useLoteImagenes";
import { useLoteImagenes } from "../components/lote/useLoteImagenes";
import { ACCEPTED_IMAGE_TYPES, construirNombreSalida, isAcceptedImageType, tipoSalidaDe } from "../lib/archivos";
import type { TipoImagenSalida } from "../lib/archivos";
import { cargarImagen, codificar, crearLienzo } from "../lib/lienzo";
import {
  AJUSTES_MARCA_INICIALES,
  CASILLAS,
  OPACIDAD_MAXIMA,
  OPACIDAD_MINIMA,
  ROTACION_MAXIMA,
  TAMANO_MAXIMO,
  TAMANO_MINIMO,
} from "../lib/marcaAgua";
import type { AjustesMarca, PosicionCasilla, TipoMarca } from "../lib/marcaAgua";
import { dibujarMarca } from "../lib/marcaAguaDibujo";
import { Deslizador } from "../components/Deslizador";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import { VistaPreviaMarca } from "./VistaPreviaMarca";

/** Calidad de JPG/WEBP al exportar (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;

const NOMBRES_CASILLA: Readonly<Record<PosicionCasilla, string>> = {
  no: "Arriba a la izquierda",
  n: "Arriba al centro",
  ne: "Arriba a la derecha",
  o: "Centro a la izquierda",
  c: "Centro",
  e: "Centro a la derecha",
  so: "Abajo a la izquierda",
  s: "Abajo al centro",
  se: "Abajo a la derecha",
};

const TIPOS: readonly { id: TipoMarca; etiqueta: string }[] = [
  { id: "texto", etiqueta: "Texto" },
  { id: "logo", etiqueta: "Logo" },
];

function claseOpcion(activa: boolean, alto: string = "h-10"): string {
  return `${alto} rounded-lg border text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
    activa
      ? "border-foreground bg-foreground text-background"
      : "border-black/[.1] bg-background text-zinc-700 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
  }`;
}

function crearProcesador(ajustes: AjustesMarca, logo: ImageBitmap | null): ProcesadorLote {
  return async (archivo: File): Promise<ResultadoLote> => {
    const tipo: TipoImagenSalida = tipoSalidaDe(archivo.type);
    const imagen: ImageBitmap = await cargarImagen(archivo);
    try {
      const lienzo: HTMLCanvasElement = crearLienzo({ ancho: imagen.width, alto: imagen.height });
      lienzo.getContext("2d")?.drawImage(imagen, 0, 0);
      dibujarMarca(lienzo, ajustes, logo);
      const blob: Blob = await codificar(lienzo, tipo, CALIDAD_EXPORTACION);
      return { blob, nombre: construirNombreSalida(archivo.name, "_marca", tipo) };
    } finally {
      imagen.close();
    }
  };
}

export function MarcaAgua(): React.JSX.Element {
  const lote = useLoteImagenes("imagen/marca-agua");
  const { invalidar } = lote;
  const [ajustes, setAjustes] = useState<AjustesMarca>(AJUSTES_MARCA_INICIALES);
  const [logo, setLogo] = useState<ImageBitmap | null>(null);
  const [nombreLogo, setNombreLogo] = useState<string | null>(null);
  const [errorLogo, setErrorLogo] = useState<string | null>(null);
  const logoRef = useRef<ImageBitmap | null>(null);

  useEffect(() => {
    return (): void => logoRef.current?.close();
  }, []);

  const cambiar = useCallback(
    (cambios: Partial<AjustesMarca>): void => {
      setAjustes((actuales: AjustesMarca) => ({ ...actuales, ...cambios }));
      invalidar();
    },
    [invalidar],
  );

  const alElegirLogo = async (evento: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const archivo: File | undefined = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) {
      return;
    }
    if (!isAcceptedImageType(archivo)) {
      setErrorLogo("El logo debe ser PNG, JPG o WEBP.");
      return;
    }
    try {
      const bitmap: ImageBitmap = await cargarImagen(archivo);
      logoRef.current?.close();
      logoRef.current = bitmap;
      setLogo(bitmap);
      setNombreLogo(archivo.name);
      setErrorLogo(null);
      invalidar();
    } catch (error: unknown) {
      console.error("[imagen/marca-agua] no se pudo leer el logo", error);
      setErrorLogo("No se pudo leer el logo.");
    }
  };

  const procesador: ProcesadorLote = crearProcesador(ajustes, logo);
  const motivoBloqueo: string | null =
    ajustes.tipo === "logo" && !logo
      ? "Sube un logo para aplicarlo."
      : ajustes.tipo === "texto" && ajustes.texto.trim().length === 0
        ? "Escribe el texto de la marca."
        : null;

  const ajustesUi: React.JSX.Element = (
    <>
      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-medium text-black dark:text-zinc-50">Tipo de marca</span>
        <GrupoSegmentado
          etiqueta="Tipo de marca"
          opciones={TIPOS}
          valor={ajustes.tipo}
          onCambio={(tipo: TipoMarca): void => cambiar({ tipo })}
          columnas={2}
        />
      </div>

      {ajustes.tipo === "texto" ? (
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
            Texto
            <input
              type="text"
              value={ajustes.texto}
              maxLength={120}
              onChange={(evento): void => cambiar({ texto: evento.target.value })}
              className="h-11 w-full rounded-lg border border-black/[.1] bg-background px-3 text-[15px] font-medium text-black dark:border-white/[.15] dark:text-zinc-50"
            />
          </label>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="color"
                value={ajustes.color}
                onChange={(evento): void => cambiar({ color: evento.target.value })}
                className="h-9 w-11 cursor-pointer rounded border border-black/[.1] bg-background dark:border-white/[.15]"
              />
              Color
            </label>
            <label className="flex items-center gap-2 text-sm text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={ajustes.negrita}
                onChange={(evento): void => cambiar({ negrita: evento.target.checked })}
                className="h-[18px] w-[18px] accent-indigo-700"
              />
              Negrita
            </label>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <label className="flex h-11 cursor-pointer items-center justify-center rounded-lg border border-dashed border-indigo-300 bg-indigo-50 text-sm font-medium text-indigo-900 hover:bg-indigo-100 focus-within:ring-2 focus-within:ring-indigo-500 dark:border-indigo-800 dark:bg-indigo-950/40 dark:text-indigo-100">
            {nombreLogo ? "Cambiar logo" : "Subir logo (PNG con transparencia)"}
            <input
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              onChange={(evento: ChangeEvent<HTMLInputElement>): void => {
                void alElegirLogo(evento);
              }}
              className="sr-only"
            />
          </label>
          {nombreLogo && <span className="truncate text-xs text-zinc-600 dark:text-zinc-400">{nombreLogo}</span>}
          {errorLogo && <span className="text-xs text-red-700 dark:text-red-400">{errorLogo}</span>}
        </div>
      )}

      <Deslizador
        etiqueta="Tamaño"
        valor={ajustes.tamano}
        min={TAMANO_MINIMO}
        max={TAMANO_MAXIMO}
        formato={(valor: number): string => `${valor}% del ancho`}
        onCambio={(valor: number): void => cambiar({ tamano: valor })}
      />
      <Deslizador
        etiqueta="Opacidad"
        valor={ajustes.opacidad}
        min={OPACIDAD_MINIMA}
        max={OPACIDAD_MAXIMA}
        paso={5}
        formato={(valor: number): string => `${valor}%`}
        onCambio={(valor: number): void => cambiar({ opacidad: valor })}
      />
      <Deslizador
        etiqueta="Rotación"
        valor={ajustes.rotacion}
        min={-ROTACION_MAXIMA}
        max={ROTACION_MAXIMA}
        paso={5}
        formato={(valor: number): string => `${valor}°`}
        onCambio={(valor: number): void => cambiar({ rotacion: valor })}
      />

      <div className="flex flex-col gap-2.5">
        <span className="text-sm font-medium text-black dark:text-zinc-50">Posición</span>
        <div className="flex items-stretch gap-3">
          <div role="group" aria-label="Posición en la imagen" className="grid w-32 shrink-0 grid-cols-3 gap-1.5">
            {CASILLAS.map((casilla: PosicionCasilla) => {
              const activa: boolean = ajustes.posicion === casilla;
              return (
                <button
                  key={casilla}
                  type="button"
                  aria-label={NOMBRES_CASILLA[casilla]}
                  title={NOMBRES_CASILLA[casilla]}
                  aria-pressed={activa}
                  onClick={(): void => cambiar({ posicion: casilla })}
                  className={`flex h-10 items-center justify-center rounded-lg border transition-colors ${
                    activa
                      ? "border-indigo-600 bg-indigo-600"
                      : "border-black/[.1] bg-background hover:bg-black/[.04] dark:border-white/[.15] dark:hover:bg-white/[.06]"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${activa ? "bg-white" : "bg-zinc-400"}`} />
                </button>
              );
            })}
          </div>
          <button
            type="button"
            aria-pressed={ajustes.posicion === "mosaico"}
            onClick={(): void => cambiar({ posicion: "mosaico" })}
            className={`flex-1 ${claseOpcion(ajustes.posicion === "mosaico", "min-h-10")}`}
          >
            Mosaico
          </button>
        </div>
      </div>
    </>
  );

  return (
    <HerramientaLote
      lote={lote}
      procesador={procesador}
      accion="Aplicar marca a"
      accionEnCurso="Aplicando marca..."
      nombreZip="imagenes_marca_agua.zip"
      ajustes={ajustesUi}
      extra={<VistaPreviaMarca archivo={lote.elementos[0]?.archivo ?? null} ajustes={ajustes} logo={logo} />}
      motivoBloqueo={motivoBloqueo}
    />
  );
}
