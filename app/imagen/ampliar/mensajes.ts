import type { FactorAmpliacion } from "../lib/ampliar";

/** Contrato de mensajes entre la página y `ampliar.worker.ts`. */

export interface PeticionAmpliar {
  tipo: "ampliar";
  bitmap: ImageBitmap;
  factor: FactorAmpliacion;
}

export type MensajeWorker =
  | { tipo: "descarga"; porcentaje: number }
  | { tipo: "tesela"; actual: number; total: number }
  | { tipo: "listo"; blob: Blob; ancho: number; alto: number }
  | { tipo: "error"; mensaje: string };
