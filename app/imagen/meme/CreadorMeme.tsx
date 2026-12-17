"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { Deslizador } from "../components/Deslizador";
import { ACCEPTED_IMAGE_TYPES, construirNombreSalida, isAcceptedImageType } from "../lib/archivos";
import { cargarImagen, codificar, crearLienzo, descargarBlob } from "../lib/lienzo";
import { dibujarMeme, TAMANO_MEME_MAXIMO, TAMANO_MEME_MINIMO, TEXTOS_MEME_INICIALES } from "../lib/memeDibujo";
import type { TextosMeme } from "../lib/memeDibujo";

/** Ancho máximo de la vista previa en píxeles de lienzo (se escala con CSS). */
const ANCHO_VISTA: number = 900;
const CALIDAD_EXPORTACION: number = 0.92;

const CLASE_CAMPO: string =
  "w-full resize-none rounded-lg border border-black/[.1] bg-background px-3 py-2.5 text-[15px] font-medium uppercase text-black dark:border-white/[.15] dark:text-zinc-50";

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-12 cursor-pointer items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] focus-within:ring-2 focus-within:ring-indigo-500 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

interface ImagenMeme {
  archivo: File;
  bitmap: ImageBitmap;
}

export function CreadorMeme(): React.JSX.Element {
  const [imagen, setImagen] = useState<ImagenMeme | null>(null);
  const [textos, setTextos] = useState<TextosMeme>(TEXTOS_MEME_INICIALES);
  const [aviso, setAviso] = useState<string | null>(null);
  const [exportando, setExportando] = useState<boolean>(false);
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const imagenRef = useRef<ImagenMeme | null>(null);

  useEffect(() => {
    return (): void => imagenRef.current?.bitmap.close();
  }, []);

  const usarArchivo = useCallback(async (archivo: File): Promise<void> => {
    try {
      const bitmap: ImageBitmap = await cargarImagen(archivo);
      imagenRef.current?.bitmap.close();
      imagenRef.current = { archivo, bitmap };
      setImagen(imagenRef.current);
      setAviso(null);
    } catch (error: unknown) {
      console.error("[imagen/meme] no se pudo leer", archivo.name, error);
      setAviso("No se pudo leer la imagen.");
    }
  }, []);

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      if (aceptados.length === 0) {
        setAviso(rechazados > 0 ? "El archivo no es JPG, PNG o WEBP." : null);
        return;
      }
      void usarArchivo(aceptados[0]);
    },
    [usarArchivo],
  );

  const alCambiarImagen = (evento: ChangeEvent<HTMLInputElement>): void => {
    const archivo: File | undefined = evento.target.files?.[0];
    evento.target.value = "";
    if (!archivo) {
      return;
    }
    if (!isAcceptedImageType(archivo)) {
      setAviso("El archivo no es JPG, PNG o WEBP.");
      return;
    }
    void usarArchivo(archivo);
  };

  useEffect(() => {
    const lienzo: HTMLCanvasElement | null = lienzoRef.current;
    if (!lienzo || !imagen) {
      return;
    }
    const escala: number = Math.min(1, ANCHO_VISTA / imagen.bitmap.width);
    lienzo.width = Math.max(1, Math.round(imagen.bitmap.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.bitmap.height * escala));
    dibujarMeme(lienzo, imagen.bitmap, textos);
  }, [imagen, textos]);

  const descargar = async (): Promise<void> => {
    if (!imagen) {
      return;
    }
    setExportando(true);
    try {
      const lienzo: HTMLCanvasElement = crearLienzo({ ancho: imagen.bitmap.width, alto: imagen.bitmap.height });
      dibujarMeme(lienzo, imagen.bitmap, textos);
      const blob: Blob = await codificar(lienzo, "image/jpeg", CALIDAD_EXPORTACION);
      descargarBlob(blob, construirNombreSalida(imagen.archivo.name, "_meme", "image/jpeg"));
    } catch (error: unknown) {
      console.error("[imagen/meme] no se pudo exportar", error);
      setAviso("No se pudo generar el meme. Intenta con una imagen más pequeña.");
    } finally {
      setExportando(false);
    }
  };

  const avisoUi: React.JSX.Element | null = aviso ? (
    <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
      {aviso}
    </p>
  ) : null;

  if (!imagen) {
    return (
      <div className="flex w-full flex-col gap-4">
        <ZonaArchivos onArchivos={alRecibir} multiple={false} titulo="Arrastra tu imagen aquí o haz clic para elegirla" />
        {avisoUi}
      </div>
    );
  }

  const cambiar = (cambios: Partial<TextosMeme>): void => setTextos((actuales: TextosMeme) => ({ ...actuales, ...cambios }));

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <div className="flex justify-center overflow-hidden rounded-2xl bg-zinc-900 p-4 sm:p-6">
          <canvas
            ref={lienzoRef}
            role="img"
            aria-label={`Meme: ${[textos.superior, textos.inferior].filter(Boolean).join(" / ") || "sin texto"}`}
            className="block h-auto max-h-[560px] max-w-full rounded object-contain"
          />
        </div>
        {avisoUi}
      </section>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Textos</h2>
          <span className="truncate text-[13px] text-zinc-600 dark:text-zinc-400">
            {imagen.archivo.name} · {imagen.bitmap.width} × {imagen.bitmap.height}
          </span>
        </div>

        <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          Texto superior
          <textarea
            rows={2}
            value={textos.superior}
            maxLength={200}
            placeholder="CUANDO EL CÓDIGO COMPILA"
            onChange={(evento): void => cambiar({ superior: evento.target.value })}
            className={CLASE_CAMPO}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          Texto inferior
          <textarea
            rows={2}
            value={textos.inferior}
            maxLength={200}
            placeholder="A LA PRIMERA"
            onChange={(evento): void => cambiar({ inferior: evento.target.value })}
            className={CLASE_CAMPO}
          />
        </label>

        <Deslizador
          etiqueta="Tamaño de letra"
          valor={textos.tamano}
          min={TAMANO_MEME_MINIMO}
          max={TAMANO_MEME_MAXIMO}
          formato={(valor: number): string => `${valor}%`}
          onCambio={(valor: number): void => cambiar({ tamano: valor })}
        />
        <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
          Si el texto no cabe, la letra se reduce sola. Se descarga como JPG.
        </p>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={exportando}
            onClick={(): void => {
              void descargar();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
          >
            <Icono nombre="descargar" tamano={18} />
            {exportando ? "Generando..." : "Descargar meme"}
          </button>
          <label className={CLASE_BOTON_SECUNDARIO}>
            Cambiar imagen
            <input
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(",")}
              onChange={alCambiarImagen}
              className="sr-only"
            />
          </label>
        </div>
      </aside>
    </div>
  );
}
