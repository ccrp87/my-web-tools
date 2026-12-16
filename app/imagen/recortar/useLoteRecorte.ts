"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { cargarImagen } from "../lib/lienzo";
import {
  recorteInicial,
  TRANSFORMACION_INICIAL,
  tamanoOrientado,
  trasladarRecorte,
  valorProporcion,
} from "../lib/recorte";
import type { IdProporcion, Rect, Tamano, Transformacion } from "../lib/recorte";

export interface ImagenRecorte {
  id: string;
  archivo: File;
  urlMiniatura: string;
  bitmap: ImageBitmap;
  transformacion: Transformacion;
  recorte: Rect;
}

export interface LoteRecorte {
  imagenes: readonly ImagenRecorte[];
  seleccionada: ImagenRecorte | null;
  proporcion: IdProporcion;
  aplicarATodas: boolean;
  cargando: boolean;
  agregar: (archivos: readonly File[]) => Promise<void>;
  seleccionar: (id: string) => void;
  quitar: (id: string) => void;
  cambiarProporcion: (proporcion: IdProporcion) => void;
  transformar: (cambio: (actual: Transformacion) => Transformacion) => void;
  /**
   * Cambia el recorte de la imagen seleccionada (arrastre, campos numéricos) y,
   * con "aplicar a todas", lo traslada a las demás en su posición relativa.
   */
  fijarRecorte: (recorte: Rect) => void;
  setAplicarATodas: (valor: boolean) => void;
}

export function tamanoDe(imagen: ImagenRecorte): Tamano {
  return tamanoOrientado({ ancho: imagen.bitmap.width, alto: imagen.bitmap.height }, imagen.transformacion.rotacion);
}

function liberar(imagen: ImagenRecorte): void {
  imagen.bitmap.close();
  URL.revokeObjectURL(imagen.urlMiniatura);
}

/** Imágenes a recortar, la seleccionada y las opciones compartidas del lote. */
export function useLoteRecorte(): LoteRecorte {
  const [imagenes, setImagenes] = useState<ImagenRecorte[]>([]);
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [proporcion, setProporcion] = useState<IdProporcion>("libre");
  const [aplicarATodas, setAplicarATodas] = useState<boolean>(true);
  const [cargando, setCargando] = useState<boolean>(false);
  const imagenesRef = useRef<ImagenRecorte[]>([]);

  useEffect(() => {
    imagenesRef.current = imagenes;
  }, [imagenes]);

  useEffect(() => {
    return (): void => imagenesRef.current.forEach(liberar);
  }, []);

  const seleccionada: ImagenRecorte | null =
    imagenes.find((imagen: ImagenRecorte) => imagen.id === seleccionadaId) ?? imagenes[0] ?? null;

  const esDestino = useCallback(
    (imagen: ImagenRecorte): boolean => aplicarATodas || imagen.id === seleccionada?.id,
    [aplicarATodas, seleccionada],
  );

  const agregar = useCallback(
    async (archivos: readonly File[]): Promise<void> => {
      setCargando(true);
      const nuevas: ImagenRecorte[] = [];
      for (const archivo of archivos) {
        try {
          const bitmap: ImageBitmap = await cargarImagen(archivo);
          nuevas.push({
            id: crypto.randomUUID(),
            archivo,
            urlMiniatura: URL.createObjectURL(archivo),
            bitmap,
            transformacion: TRANSFORMACION_INICIAL,
            recorte: recorteInicial({ ancho: bitmap.width, alto: bitmap.height }, valorProporcion(proporcion)),
          });
        } catch (error: unknown) {
          console.error("[imagen/recortar] no se pudo leer", archivo.name, error);
        }
      }
      setImagenes((actuales: ImagenRecorte[]) => [...actuales, ...nuevas]);
      if (nuevas.length > 0) {
        setSeleccionadaId((actual: string | null) => actual ?? nuevas[0].id);
      }
      setCargando(false);
    },
    [proporcion],
  );

  const quitar = useCallback((id: string): void => {
    setImagenes((actuales: ImagenRecorte[]) => {
      const quitada: ImagenRecorte | undefined = actuales.find((imagen: ImagenRecorte) => imagen.id === id);
      if (quitada) {
        liberar(quitada);
      }
      return actuales.filter((imagen: ImagenRecorte) => imagen.id !== id);
    });
    setSeleccionadaId((actual: string | null) => (actual === id ? null : actual));
  }, []);

  const cambiarProporcion = useCallback(
    (nueva: IdProporcion): void => {
      setProporcion(nueva);
      setImagenes((actuales: ImagenRecorte[]) =>
        actuales.map((imagen: ImagenRecorte) =>
          esDestino(imagen) ? { ...imagen, recorte: recorteInicial(tamanoDe(imagen), valorProporcion(nueva)) } : imagen,
        ),
      );
    },
    [esDestino],
  );

  const transformar = useCallback(
    (cambio: (actual: Transformacion) => Transformacion): void => {
      setImagenes((actuales: ImagenRecorte[]) =>
        actuales.map((imagen: ImagenRecorte) => {
          if (!esDestino(imagen)) {
            return imagen;
          }
          const transformada: ImagenRecorte = { ...imagen, transformacion: cambio(imagen.transformacion) };
          return { ...transformada, recorte: recorteInicial(tamanoDe(transformada), valorProporcion(proporcion)) };
        }),
      );
    },
    [esDestino, proporcion],
  );

  const fijarRecorte = useCallback(
    (recorte: Rect): void => {
      if (!seleccionada) {
        return;
      }
      const origen: Tamano = tamanoDe(seleccionada);
      const valor: number | null = valorProporcion(proporcion);
      setImagenes((actuales: ImagenRecorte[]) =>
        actuales.map((imagen: ImagenRecorte) => {
          if (imagen.id === seleccionada.id) {
            return { ...imagen, recorte };
          }
          return aplicarATodas
            ? { ...imagen, recorte: trasladarRecorte(recorte, origen, tamanoDe(imagen), valor) }
            : imagen;
        }),
      );
    },
    [seleccionada, proporcion, aplicarATodas],
  );

  return {
    imagenes,
    seleccionada,
    proporcion,
    aplicarATodas,
    cargando,
    agregar,
    seleccionar: setSeleccionadaId,
    quitar,
    cambiarProporcion,
    transformar,
    fijarRecorte,
    setAplicarATodas,
  };
}
