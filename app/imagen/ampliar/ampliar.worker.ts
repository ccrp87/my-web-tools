/// <reference lib="webworker" />

import type { RawImage } from "@xenova/transformers";
import {
  copiaTesela,
  LADO_TESELA,
  MODELOS_AMPLIACION,
  planTeselas,
  rgbaARgb,
  SOLAPE_TESELA,
  zonaARgba,
} from "../lib/ampliar";
import type { CopiaTesela, FactorAmpliacion, Tesela } from "../lib/ampliar";
import type { MensajeWorker, PeticionAmpliar } from "./mensajes";

/**
 * Amplía la imagen con Swin2SR fuera del hilo principal. Trabaja por teselas
 * con solape para limitar la memoria y evitar costuras, y recompone el
 * resultado en un OffscreenCanvas que se devuelve como PNG.
 */

type Ampliador = (imagen: RawImage) => Promise<RawImage>;

interface EventoProgreso {
  status: string;
  loaded?: number;
  total?: number;
}

const contexto: DedicatedWorkerGlobalScope = self as unknown as DedicatedWorkerGlobalScope;
const ampliadores: Map<string, Promise<Ampliador>> = new Map<string, Promise<Ampliador>>();

function enviar(mensaje: MensajeWorker): void {
  contexto.postMessage(mensaje);
}

function obtenerAmpliador(factor: FactorAmpliacion): Promise<Ampliador> {
  const id: string = MODELOS_AMPLIACION[factor].id;
  const existente: Promise<Ampliador> | undefined = ampliadores.get(id);
  if (existente) {
    return existente;
  }
  const cargado: Promise<Ampliador> = (async (): Promise<Ampliador> => {
    const { pipeline, env } = await import("@xenova/transformers");
    env.allowLocalModels = false;
    const bytesPorArchivo: Map<string, { cargados: number; total: number }> = new Map();
    return (await pipeline("image-to-image", id, {
      progress_callback: (evento: EventoProgreso & { file?: string }): void => {
        if (evento.status !== "progress" || !evento.file || !evento.total) {
          return;
        }
        bytesPorArchivo.set(evento.file, { cargados: evento.loaded ?? 0, total: evento.total });
        let cargados: number = 0;
        let total: number = 0;
        bytesPorArchivo.forEach((valor: { cargados: number; total: number }) => {
          cargados += valor.cargados;
          total += valor.total;
        });
        enviar({ tipo: "descarga", porcentaje: Math.round((cargados / total) * 100) });
      },
    })) as unknown as Ampliador;
  })();
  cargado.catch((): void => {
    ampliadores.delete(id);
  });
  ampliadores.set(id, cargado);
  return cargado;
}

async function ampliar({ bitmap, factor }: PeticionAmpliar): Promise<void> {
  const ampliador: Ampliador = await obtenerAmpliador(factor);
  const { RawImage: ClaseRawImage } = await import("@xenova/transformers");

  const fuente: OffscreenCanvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const contextoFuente: OffscreenCanvasRenderingContext2D | null = fuente.getContext("2d");
  const destino: OffscreenCanvas = new OffscreenCanvas(bitmap.width * factor, bitmap.height * factor);
  const contextoDestino: OffscreenCanvasRenderingContext2D | null = destino.getContext("2d");
  if (!contextoFuente || !contextoDestino) {
    throw new Error("El navegador no permite usar OffscreenCanvas en segundo plano.");
  }
  contextoFuente.drawImage(bitmap, 0, 0);
  bitmap.close();

  const teselas: Tesela[] = planTeselas({ ancho: fuente.width, alto: fuente.height }, LADO_TESELA, SOLAPE_TESELA);
  for (let indice: number = 0; indice < teselas.length; indice += 1) {
    const tesela: Tesela = teselas[indice];
    enviar({ tipo: "tesela", actual: indice + 1, total: teselas.length });
    const { x, y, ancho, alto } = tesela.entrada;
    const rgba: Uint8ClampedArray = contextoFuente.getImageData(x, y, ancho, alto).data;
    const entrada: RawImage = new ClaseRawImage(rgbaARgb(rgba), ancho, alto, 3);
    const salida: RawImage = await ampliador(entrada);
    // La salida incluye el relleno a múltiplo de 8 (abajo y a la derecha): se copia solo la zona útil.
    const copia: CopiaTesela = copiaTesela(tesela, factor);
    const pixeles: Uint8ClampedArray<ArrayBuffer> = zonaARgba(salida.data, salida.width, salida.channels, copia.origen);
    contextoDestino.putImageData(
      new ImageData(pixeles, copia.origen.ancho, copia.origen.alto),
      copia.destino.x,
      copia.destino.y,
    );
  }

  const blob: Blob = await destino.convertToBlob({ type: "image/png" });
  enviar({ tipo: "listo", blob, ancho: destino.width, alto: destino.height });
}

contexto.addEventListener("message", (evento: MessageEvent<PeticionAmpliar>): void => {
  if (evento.data.tipo !== "ampliar") {
    return;
  }
  ampliar(evento.data).catch((error: unknown): void => {
    console.error("[imagen/ampliar] fallo en el worker", error);
    enviar({
      tipo: "error",
      mensaje: error instanceof Error ? error.message : "No se pudo ampliar la imagen.",
    });
  });
});
