"use client";

import { useCallback, useMemo, useState } from "react";
import { analizarSvg } from "../lib/svgEditor";
import type { InfoSvg } from "../lib/svgEditor";

/** Límite de pasos que se pueden deshacer. */
const MAXIMO_HISTORIAL: number = 100;

interface Historial {
  pasado: readonly string[];
  presente: string;
  futuro: readonly string[];
  /** Grupo del último cambio: los cambios seguidos del mismo grupo se deshacen juntos. */
  grupo: string | null;
}

export interface DocumentoSvg {
  abierto: boolean;
  nombre: string;
  texto: string;
  /** Análisis del texto actual, o `null` si no es un SVG válido. */
  info: InfoSvg | null;
  error: string | null;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  abrir: (texto: string, nombre: string) => void;
  cerrar: () => void;
  renombrar: (nombre: string) => void;
  /**
   * Sustituye el texto. Los cambios seguidos con el mismo `grupo` (teclear,
   * arrastrar un selector de color) cuentan como un único paso al deshacer.
   */
  cambiar: (texto: string, grupo?: string) => void;
  deshacer: () => void;
  rehacer: () => void;
}

const VACIO: Historial = { pasado: [], presente: "", futuro: [], grupo: null };

function analizar(texto: string): { info: InfoSvg | null; error: string | null } {
  try {
    return { info: analizarSvg(texto), error: null };
  } catch (error: unknown) {
    return { info: null, error: error instanceof Error ? error.message : "El SVG no es válido." };
  }
}

export interface DocumentoInicial {
  texto: string;
  nombre: string;
}

/** Texto del SVG en edición con historial para deshacer y rehacer; `inicial` lo abre al montar. */
export function useDocumentoSvg(inicial: DocumentoInicial | null = null): DocumentoSvg {
  const [historial, setHistorial] = useState<Historial>(() => (inicial ? { ...VACIO, presente: inicial.texto } : VACIO));
  const [nombre, setNombre] = useState<string>(inicial?.nombre ?? "");
  const [abierto, setAbierto] = useState<boolean>(inicial !== null);

  const { info, error } = useMemo(
    () => (abierto ? analizar(historial.presente) : { info: null, error: null }),
    [abierto, historial.presente],
  );

  const abrir = useCallback((texto: string, nuevoNombre: string): void => {
    setHistorial({ ...VACIO, presente: texto });
    setNombre(nuevoNombre);
    setAbierto(true);
  }, []);

  const cerrar = useCallback((): void => {
    setHistorial(VACIO);
    setAbierto(false);
  }, []);

  const renombrar = useCallback((nuevoNombre: string): void => {
    setNombre(nuevoNombre);
  }, []);

  const cambiar = useCallback((texto: string, grupo?: string): void => {
    setHistorial((actual: Historial): Historial => {
      if (texto === actual.presente) {
        return actual;
      }
      const mismoGrupo: boolean = grupo !== undefined && grupo === actual.grupo;
      return {
        pasado: mismoGrupo ? actual.pasado : [...actual.pasado, actual.presente].slice(-MAXIMO_HISTORIAL),
        presente: texto,
        futuro: [],
        grupo: grupo ?? null,
      };
    });
  }, []);

  const deshacer = useCallback((): void => {
    setHistorial((actual: Historial): Historial => {
      const anterior: string | undefined = actual.pasado.at(-1);
      if (anterior === undefined) {
        return actual;
      }
      return {
        pasado: actual.pasado.slice(0, -1),
        presente: anterior,
        futuro: [actual.presente, ...actual.futuro],
        grupo: null,
      };
    });
  }, []);

  const rehacer = useCallback((): void => {
    setHistorial((actual: Historial): Historial => {
      const [siguiente, ...resto] = actual.futuro;
      if (siguiente === undefined) {
        return actual;
      }
      return { pasado: [...actual.pasado, actual.presente], presente: siguiente, futuro: resto, grupo: null };
    });
  }, []);

  return {
    abierto,
    nombre,
    texto: historial.presente,
    info,
    error,
    puedeDeshacer: historial.pasado.length > 0,
    puedeRehacer: historial.futuro.length > 0,
    abrir,
    cerrar,
    renombrar,
    cambiar,
    deshacer,
    rehacer,
  };
}
