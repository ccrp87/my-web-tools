"use client";

import { useCallback, useState } from "react";

export interface Rango {
  inicio: number;
  fin: number;
  valido: boolean;
  fijar: (inicio: number, fin: number) => void;
  /** Recupera un rango guardado para el video con esa clave (al recargar la página). */
  restaurar: (claveVideo: string, inicio: number, fin: number) => void;
}

interface RangoGuardado {
  /** Video al que pertenece el rango; si cambia el video, se vuelve al rango inicial. */
  clave: string;
  inicio: number;
  fin: number;
}

/**
 * Rango [inicio, fin] sobre la duración del video actual. Al cambiar de video
 * se reinicia solo, sin efectos, comparando la clave guardada.
 */
export function useRango(clave: string | null, duracion: number, duracionMaximaInicial?: number): Rango {
  const [guardado, setGuardado] = useState<RangoGuardado | null>(null);
  const finInicial: number =
    duracionMaximaInicial === undefined ? duracion : Math.min(duracion, duracionMaximaInicial);
  const vigente: RangoGuardado | null = guardado !== null && guardado.clave === clave ? guardado : null;
  const inicio: number = vigente ? vigente.inicio : 0;
  const fin: number = vigente ? vigente.fin : finInicial;

  const fijar = useCallback(
    (nuevoInicio: number, nuevoFin: number): void => {
      if (clave !== null) {
        setGuardado({ clave, inicio: nuevoInicio, fin: nuevoFin });
      }
    },
    [clave],
  );

  const restaurar = useCallback((claveVideo: string, nuevoInicio: number, nuevoFin: number): void => {
    setGuardado({ clave: claveVideo, inicio: nuevoInicio, fin: nuevoFin });
  }, []);

  return { inicio, fin, valido: fin > inicio, fijar, restaurar };
}
