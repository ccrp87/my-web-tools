/** Lee la duración de un video con un elemento <video> temporal; `null` si no se puede. */
export function leerDuracion(archivo: File): Promise<number | null> {
  return new Promise<number | null>((resolver: (duracion: number | null) => void): void => {
    const url: string = URL.createObjectURL(archivo);
    const video: HTMLVideoElement = document.createElement("video");
    const terminar = (duracion: number | null): void => {
      URL.revokeObjectURL(url);
      resolver(duracion);
    };
    video.preload = "metadata";
    video.onloadedmetadata = (): void => {
      if (Number.isFinite(video.duration)) {
        terminar(video.duration);
        return;
      }
      // Los WebM de MediaRecorder dicen duración Infinity hasta saltar al final.
      video.ontimeupdate = (): void => {
        video.ontimeupdate = null;
        terminar(Number.isFinite(video.duration) ? video.duration : null);
      };
      video.currentTime = Number.MAX_SAFE_INTEGER;
    };
    video.onerror = (): void => terminar(null);
    video.src = url;
  });
}
