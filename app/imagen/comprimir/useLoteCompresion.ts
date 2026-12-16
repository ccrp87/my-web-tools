"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { comprimirImagen } from "../lib/comprimir";
import type { FormatoSalida, ResultadoCompresion } from "../lib/comprimir";
import type { Tamano } from "../lib/recorte";

export type EstadoElemento = "pendiente" | "procesando" | "listo" | "error";

export interface ElementoLote {
  id: string;
  archivo: File;
  urlMiniatura: string;
  dimensiones: Tamano | null;
  estado: EstadoElemento;
  resultado: ResultadoCompresion | null;
}

export interface LoteCompresion {
  elementos: readonly ElementoLote[];
  procesando: boolean;
  agregar: (archivos: readonly File[]) => void;
  quitar: (id: string) => void;
  quitarTodos: () => void;
  fijarDimensiones: (id: string, dimensiones: Tamano) => void;
  /** Descarta los resultados (p. ej. al cambiar la calidad o el formato). */
  invalidar: () => void;
  procesar: (formato: FormatoSalida, calidad: number) => Promise<void>;
}

function actualizar(
  elementos: readonly ElementoLote[],
  id: string,
  cambios: Partial<ElementoLote>,
): ElementoLote[] {
  return elementos.map((elemento: ElementoLote) => (elemento.id === id ? { ...elemento, ...cambios } : elemento));
}

/** Estado del lote de imágenes a comprimir y su procesamiento secuencial. */
export function useLoteCompresion(): LoteCompresion {
  const [elementos, setElementos] = useState<ElementoLote[]>([]);
  const [procesando, setProcesando] = useState<boolean>(false);
  const elementosRef = useRef<ElementoLote[]>([]);

  useEffect(() => {
    elementosRef.current = elementos;
  }, [elementos]);

  useEffect(() => {
    return (): void => {
      elementosRef.current.forEach((elemento: ElementoLote) => URL.revokeObjectURL(elemento.urlMiniatura));
    };
  }, []);

  const agregar = useCallback((archivos: readonly File[]): void => {
    const nuevos: ElementoLote[] = archivos.map((archivo: File) => ({
      id: crypto.randomUUID(),
      archivo,
      urlMiniatura: URL.createObjectURL(archivo),
      dimensiones: null,
      estado: "pendiente",
      resultado: null,
    }));
    setElementos((actuales: ElementoLote[]) => [...actuales, ...nuevos]);
  }, []);

  const quitar = useCallback((id: string): void => {
    setElementos((actuales: ElementoLote[]) => {
      const quitado: ElementoLote | undefined = actuales.find((elemento: ElementoLote) => elemento.id === id);
      if (quitado) {
        URL.revokeObjectURL(quitado.urlMiniatura);
      }
      return actuales.filter((elemento: ElementoLote) => elemento.id !== id);
    });
  }, []);

  const quitarTodos = useCallback((): void => {
    elementosRef.current.forEach((elemento: ElementoLote) => URL.revokeObjectURL(elemento.urlMiniatura));
    setElementos([]);
  }, []);

  const fijarDimensiones = useCallback((id: string, dimensiones: Tamano): void => {
    setElementos((actuales: ElementoLote[]) => actualizar(actuales, id, { dimensiones }));
  }, []);

  const invalidar = useCallback((): void => {
    setElementos((actuales: ElementoLote[]) =>
      actuales.map((elemento: ElementoLote) => ({ ...elemento, estado: "pendiente", resultado: null })),
    );
  }, []);

  const procesar = useCallback(async (formato: FormatoSalida, calidad: number): Promise<void> => {
    const porProcesar: ElementoLote[] = elementosRef.current.filter(
      (elemento: ElementoLote) => elemento.estado !== "listo",
    );
    if (porProcesar.length === 0) {
      return;
    }
    setProcesando(true);
    for (const elemento of porProcesar) {
      setElementos((actuales: ElementoLote[]) => actualizar(actuales, elemento.id, { estado: "procesando" }));
      try {
        const resultado: ResultadoCompresion = await comprimirImagen(elemento.archivo, formato, calidad);
        setElementos((actuales: ElementoLote[]) =>
          actualizar(actuales, elemento.id, { estado: "listo", resultado }),
        );
      } catch (error: unknown) {
        console.error("[imagen/comprimir] no se pudo comprimir", elemento.archivo.name, error);
        setElementos((actuales: ElementoLote[]) => actualizar(actuales, elemento.id, { estado: "error" }));
      }
    }
    setProcesando(false);
  }, []);

  return { elementos, procesando, agregar, quitar, quitarTodos, fijarDimensiones, invalidar, procesar };
}
