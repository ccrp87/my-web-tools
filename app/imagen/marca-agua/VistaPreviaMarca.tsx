"use client";

import { useEffect, useRef, useState } from "react";
import { cargarImagen } from "../lib/lienzo";
import type { AjustesMarca } from "../lib/marcaAgua";
import { dibujarMarca } from "../lib/marcaAguaDibujo";

/** Ancho máximo de la vista previa en píxeles de lienzo (se escala con CSS). */
const ANCHO_VISTA: number = 640;

interface VistaPreviaMarcaProps {
  archivo: File | null;
  ajustes: AjustesMarca;
  logo: ImageBitmap | null;
}

interface ImagenCargada {
  archivo: File;
  bitmap: ImageBitmap;
}

/** Primera imagen del lote con la marca aplicada, redibujada a cada cambio. */
export function VistaPreviaMarca({ archivo, ajustes, logo }: VistaPreviaMarcaProps): React.JSX.Element | null {
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const [cargada, setCargada] = useState<ImagenCargada | null>(null);

  useEffect(() => {
    if (!archivo) {
      return;
    }
    let vigente: boolean = true;
    let bitmap: ImageBitmap | null = null;
    cargarImagen(archivo)
      .then((resultado: ImageBitmap): void => {
        bitmap = resultado;
        if (vigente) {
          setCargada({ archivo, bitmap: resultado });
        } else {
          resultado.close();
        }
      })
      .catch((error: unknown): void => console.error("[imagen/marca-agua] no se pudo leer la vista previa", error));
    return (): void => {
      vigente = false;
      bitmap?.close();
    };
  }, [archivo]);

  const imagen: ImageBitmap | null = cargada && cargada.archivo === archivo ? cargada.bitmap : null;

  useEffect(() => {
    const lienzo: HTMLCanvasElement | null = lienzoRef.current;
    if (!lienzo || !imagen) {
      return;
    }
    const escala: number = Math.min(1, ANCHO_VISTA / imagen.width);
    lienzo.width = Math.max(1, Math.round(imagen.width * escala));
    lienzo.height = Math.max(1, Math.round(imagen.height * escala));
    const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
    contexto?.drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    dibujarMarca(lienzo, ajustes, logo);
  }, [imagen, ajustes, logo]);

  if (!archivo) {
    return null;
  }

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
      <span className="text-sm font-medium text-black dark:text-zinc-50">Vista previa</span>
      <div className="overflow-hidden rounded-lg bg-zinc-900">
        <canvas
          ref={lienzoRef}
          role="img"
          aria-label={`Vista previa de ${archivo.name} con la marca de agua`}
          className="block h-auto w-full"
        />
      </div>
      <span className="truncate text-xs text-zinc-600 dark:text-zinc-400">{archivo.name}</span>
    </div>
  );
}
