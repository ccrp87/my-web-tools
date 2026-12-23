"use client";

import { useCallback, useState } from "react";
import { EDICION_INICIAL, restablecerCambio } from "../lib/edicion";
import type { Edicion, IdCambio } from "../lib/edicion";

export interface EstadoEdicion {
  edicion: Edicion;
  /** Mezcla los campos dados en la edición actual. */
  cambiar: (parcial: Partial<Edicion>) => void;
  /** Cambio a partir del valor más reciente (para tareas asíncronas). */
  actualizar: (transformar: (actual: Edicion) => Edicion) => void;
  restablecer: (id: Exclude<IdCambio, "tramo">) => void;
  /** Recupera una edición guardada para el video con esa clave (al recargar la página). */
  restaurar: (claveVideo: string, edicion: Edicion) => void;
}

interface EdicionGuardada {
  /** Video al que pertenece la edición; con otro video se vuelve a la inicial. */
  clave: string;
  edicion: Edicion;
}

/**
 * Edición acumulada del video actual. Se reinicia sola al abrir otro video
 * comparando la clave guardada; `alCambiar` avisa de cada modificación.
 */
export function useEdicion(clave: string | null, alCambiar: () => void): EstadoEdicion {
  const [guardada, setGuardada] = useState<EdicionGuardada | null>(null);
  const edicion: Edicion = guardada !== null && guardada.clave === clave ? guardada.edicion : EDICION_INICIAL;

  const actualizar = useCallback(
    (transformar: (actual: Edicion) => Edicion): void => {
      if (clave === null) {
        return;
      }
      setGuardada((previa: EdicionGuardada | null): EdicionGuardada => {
        const actual: Edicion = previa !== null && previa.clave === clave ? previa.edicion : EDICION_INICIAL;
        return { clave, edicion: transformar(actual) };
      });
      alCambiar();
    },
    [clave, alCambiar],
  );

  const cambiar = useCallback(
    (parcial: Partial<Edicion>): void => actualizar((actual: Edicion): Edicion => ({ ...actual, ...parcial })),
    [actualizar],
  );

  const restablecer = useCallback(
    (id: Exclude<IdCambio, "tramo">): void => actualizar((actual: Edicion): Edicion => restablecerCambio(actual, id)),
    [actualizar],
  );

  const restaurar = useCallback((claveVideo: string, recuperada: Edicion): void => {
    setGuardada({ clave: claveVideo, edicion: recuperada });
  }, []);

  return { edicion, cambiar, actualizar, restablecer, restaurar };
}
