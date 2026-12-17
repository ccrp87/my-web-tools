"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Tamano } from "../../lib/recorte";

export type EstadoElementoLote = "pendiente" | "procesando" | "listo" | "error";

/** Archivo generado por una herramienta para una imagen del lote. */
export interface ResultadoLote {
  blob: Blob;
  /** Nombre con el que se descarga (y con el que entra en el ZIP). */
  nombre: string;
  /** Texto corto que se muestra como insignia en la fila (p. ej. "1920 × 1080"). */
  detalle?: string;
}

export interface ElementoLoteImagen {
  id: string;
  archivo: File;
  urlMiniatura: string;
  dimensiones: Tamano | null;
  estado: EstadoElementoLote;
  resultado: ResultadoLote | null;
}

/** Transforma un archivo en su resultado. Lanza si no se puede procesar. */
export type ProcesadorLote = (archivo: File) => Promise<ResultadoLote>;

export interface LoteImagenes {
  elementos: readonly ElementoLoteImagen[];
  procesando: boolean;
  agregar: (archivos: readonly File[]) => void;
  quitar: (id: string) => void;
  quitarTodos: () => void;
  fijarDimensiones: (id: string, dimensiones: Tamano) => void;
  /** Descarta los resultados (p. ej. al cambiar un ajuste). */
  invalidar: () => void;
  /** Procesa en secuencia las imágenes que aún no tienen resultado. */
  procesar: (procesador: ProcesadorLote) => Promise<void>;
}

function actualizar(
  elementos: readonly ElementoLoteImagen[],
  id: string,
  cambios: Partial<ElementoLoteImagen>,
): ElementoLoteImagen[] {
  return elementos.map((elemento: ElementoLoteImagen) => (elemento.id === id ? { ...elemento, ...cambios } : elemento));
}

/**
 * Estado de un lote de imágenes y su procesamiento secuencial. Cada herramienta
 * aporta su propio `ProcesadorLote`; el hook no sabe qué transformación se aplica.
 */
export function useLoteImagenes(etiquetaRegistro: string): LoteImagenes {
  const [elementos, setElementos] = useState<ElementoLoteImagen[]>([]);
  const [procesando, setProcesando] = useState<boolean>(false);
  const elementosRef = useRef<ElementoLoteImagen[]>([]);

  useEffect(() => {
    elementosRef.current = elementos;
  }, [elementos]);

  useEffect(() => {
    return (): void => {
      elementosRef.current.forEach((elemento: ElementoLoteImagen) => URL.revokeObjectURL(elemento.urlMiniatura));
    };
  }, []);

  const agregar = useCallback((archivos: readonly File[]): void => {
    const nuevos: ElementoLoteImagen[] = archivos.map((archivo: File) => ({
      id: crypto.randomUUID(),
      archivo,
      urlMiniatura: URL.createObjectURL(archivo),
      dimensiones: null,
      estado: "pendiente",
      resultado: null,
    }));
    setElementos((actuales: ElementoLoteImagen[]) => [...actuales, ...nuevos]);
  }, []);

  const quitar = useCallback((id: string): void => {
    setElementos((actuales: ElementoLoteImagen[]) => {
      const quitado: ElementoLoteImagen | undefined = actuales.find((elemento: ElementoLoteImagen) => elemento.id === id);
      if (quitado) {
        URL.revokeObjectURL(quitado.urlMiniatura);
      }
      return actuales.filter((elemento: ElementoLoteImagen) => elemento.id !== id);
    });
  }, []);

  const quitarTodos = useCallback((): void => {
    elementosRef.current.forEach((elemento: ElementoLoteImagen) => URL.revokeObjectURL(elemento.urlMiniatura));
    setElementos([]);
  }, []);

  const fijarDimensiones = useCallback((id: string, dimensiones: Tamano): void => {
    setElementos((actuales: ElementoLoteImagen[]) => actualizar(actuales, id, { dimensiones }));
  }, []);

  const invalidar = useCallback((): void => {
    setElementos((actuales: ElementoLoteImagen[]) =>
      actuales.map((elemento: ElementoLoteImagen) => ({ ...elemento, estado: "pendiente", resultado: null })),
    );
  }, []);

  const procesar = useCallback(
    async (procesador: ProcesadorLote): Promise<void> => {
      const porProcesar: ElementoLoteImagen[] = elementosRef.current.filter(
        (elemento: ElementoLoteImagen) => elemento.estado !== "listo",
      );
      if (porProcesar.length === 0) {
        return;
      }
      setProcesando(true);
      for (const elemento of porProcesar) {
        setElementos((actuales: ElementoLoteImagen[]) => actualizar(actuales, elemento.id, { estado: "procesando" }));
        try {
          const resultado: ResultadoLote = await procesador(elemento.archivo);
          setElementos((actuales: ElementoLoteImagen[]) =>
            actualizar(actuales, elemento.id, { estado: "listo", resultado }),
          );
        } catch (error: unknown) {
          console.error(`[${etiquetaRegistro}] no se pudo procesar`, elemento.archivo.name, error);
          setElementos((actuales: ElementoLoteImagen[]) => actualizar(actuales, elemento.id, { estado: "error" }));
        }
      }
      setProcesando(false);
    },
    [etiquetaRegistro],
  );

  return { elementos, procesando, agregar, quitar, quitarTodos, fijarDimensiones, invalidar, procesar };
}
