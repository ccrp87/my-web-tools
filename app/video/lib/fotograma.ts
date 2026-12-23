import { buildOutputFileName } from "./archivos";

export type TipoFotograma = "image/png" | "image/jpeg";

const EXTENSION_FOTOGRAMA: Readonly<Record<TipoFotograma, string>> = {
  "image/png": "png",
  "image/jpeg": "jpg",
};

/** Duración aproximada de un fotograma (30 fps) para avanzar o retroceder de a uno. */
export const PASO_FOTOGRAMA_SEGUNDOS: number = 1 / 30;

/** "video.mp4" a los 12,34 s → "video_fotograma_12.3s.png". */
export function nombreFotograma(nombreOriginal: string, segundos: number, tipo: TipoFotograma): string {
  const marca: string = `fotograma_${Math.max(0, segundos).toFixed(1)}s`;
  return buildOutputFileName(nombreOriginal, marca, EXTENSION_FOTOGRAMA[tipo]);
}

/** Dibuja el fotograma visible del <video> en un lienzo y lo codifica. */
export async function capturarFotograma(video: HTMLVideoElement, tipo: TipoFotograma): Promise<Blob> {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error("El video aún no tiene imagen para capturar.");
  }
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = video.videoWidth;
  lienzo.height = video.videoHeight;
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en un lienzo.");
  }
  contexto.drawImage(video, 0, 0);
  return new Promise<Blob>((resolver: (blob: Blob) => void, rechazar: (error: Error) => void): void => {
    lienzo.toBlob(
      (blob: Blob | null): void => (blob ? resolver(blob) : rechazar(new Error("No se pudo codificar el fotograma."))),
      tipo,
      0.92,
    );
  });
}
