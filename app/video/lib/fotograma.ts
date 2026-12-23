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

/** Giro y volteos que se aplican al fotograma capturado. */
export interface GiroFotograma {
  rotacion: 0 | 90 | 180 | 270;
  voltearHorizontal: boolean;
  voltearVertical: boolean;
}

const SIN_GIRO: GiroFotograma = { rotacion: 0, voltearHorizontal: false, voltearVertical: false };

/** Dibuja el fotograma visible del <video> en un lienzo, girado y volteado, y lo codifica. */
export async function capturarFotograma(
  video: HTMLVideoElement,
  tipo: TipoFotograma,
  giro: GiroFotograma = SIN_GIRO,
): Promise<Blob> {
  if (video.videoWidth === 0 || video.videoHeight === 0) {
    throw new Error("El video aún no tiene imagen para capturar.");
  }
  const tumbado: boolean = giro.rotacion === 90 || giro.rotacion === 270;
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = tumbado ? video.videoHeight : video.videoWidth;
  lienzo.height = tumbado ? video.videoWidth : video.videoHeight;
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en un lienzo.");
  }
  // Se aplican en orden inverso: primero gira, luego voltea en el espacio ya girado.
  contexto.translate(lienzo.width / 2, lienzo.height / 2);
  contexto.scale(giro.voltearHorizontal ? -1 : 1, giro.voltearVertical ? -1 : 1);
  contexto.rotate((giro.rotacion * Math.PI) / 180);
  contexto.drawImage(video, -video.videoWidth / 2, -video.videoHeight / 2);
  return new Promise<Blob>((resolver: (blob: Blob) => void, rechazar: (error: Error) => void): void => {
    lienzo.toBlob(
      (blob: Blob | null): void => (blob ? resolver(blob) : rechazar(new Error("No se pudo codificar el fotograma."))),
      tipo,
      0.92,
    );
  });
}
