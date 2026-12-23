"use client";

import { useCallback, useState } from "react";

/** Cambios seguidos del mismo tipo dentro de este margen cuentan como un solo paso (p. ej. arrastrar). */
const MARGEN_AGRUPAR_MS: number = 800;

/** Pasos guardados como máximo; los más antiguos se descartan. */
const PASOS_MAXIMOS: number = 100;

interface EstadoHistorial<T> {
  /** Video al que pertenece el historial; con otro video se empieza de cero. */
  clave: string;
  pasado: T[];
  futuro: T[];
  ultimoTipo: string | null;
  ultimoMomento: number;
}

export interface Historial<T> {
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  /** Guarda `anterior` antes de aplicar un cambio de tipo `tipo`. */
  registrar: (anterior: T, tipo: string) => void;
  /** Devuelve el estado al que volver (y guarda `actual` para rehacer), o `null`. */
  deshacer: (actual: T) => T | null;
  rehacer: (actual: T) => T | null;
}

/** Pila de deshacer/rehacer por video, que agrupa los cambios rápidos del mismo tipo. */
export function useHistorial<T>(clave: string | null): Historial<T> {
  const [guardado, setGuardado] = useState<EstadoHistorial<T> | null>(null);
  const vigente: EstadoHistorial<T> | null = guardado !== null && guardado.clave === clave ? guardado : null;
  const pasado: T[] = vigente?.pasado ?? [];
  const futuro: T[] = vigente?.futuro ?? [];

  const registrar = useCallback(
    (anterior: T, tipo: string): void => {
      if (clave === null) {
        return;
      }
      const ahora: number = Date.now();
      setGuardado((previo: EstadoHistorial<T> | null): EstadoHistorial<T> => {
        const base: EstadoHistorial<T> =
          previo !== null && previo.clave === clave
            ? previo
            : { clave, pasado: [], futuro: [], ultimoTipo: null, ultimoMomento: 0 };
        const agrupar: boolean = base.ultimoTipo === tipo && ahora - base.ultimoMomento < MARGEN_AGRUPAR_MS;
        return {
          clave,
          pasado: agrupar ? base.pasado : [...base.pasado, anterior].slice(-PASOS_MAXIMOS),
          futuro: [],
          ultimoTipo: tipo,
          ultimoMomento: ahora,
        };
      });
    },
    [clave],
  );

  const deshacer = (actual: T): T | null => {
    if (clave === null || pasado.length === 0) {
      return null;
    }
    const destino: T = pasado[pasado.length - 1];
    setGuardado({ clave, pasado: pasado.slice(0, -1), futuro: [actual, ...futuro], ultimoTipo: null, ultimoMomento: 0 });
    return destino;
  };

  const rehacer = (actual: T): T | null => {
    if (clave === null || futuro.length === 0) {
      return null;
    }
    const destino: T = futuro[0];
    setGuardado({ clave, pasado: [...pasado, actual], futuro: futuro.slice(1), ultimoTipo: null, ultimoMomento: 0 });
    return destino;
  };

  return { puedeDeshacer: pasado.length > 0, puedeRehacer: futuro.length > 0, registrar, deshacer, rehacer };
}
