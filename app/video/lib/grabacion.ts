/** Formatos en orden de preferencia: VP8 lo decodifica FFmpeg.wasm (AV1, que Chrome elige por defecto, no). */
const TIPOS_PREFERIDOS: readonly string[] = ["video/webm;codecs=vp8,opus", "video/webm;codecs=vp8", "video/webm", "video/mp4"];

/** Primer formato que admite el navegador, o cadena vacía para dejar que elija. */
export function elegirTipoGrabacion(admite: (tipo: string) => boolean): string {
  return TIPOS_PREFERIDOS.find(admite) ?? "";
}

/** Nombre del archivo grabado: `grabacion_2026-12-23_15-04-05.webm`. */
export function nombreGrabacion(fecha: Date, extension: string): string {
  const dos: (valor: number) => string = (valor: number): string => String(valor).padStart(2, "0");
  const dia: string = `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`;
  const hora: string = `${dos(fecha.getHours())}-${dos(fecha.getMinutes())}-${dos(fecha.getSeconds())}`;
  return `grabacion_${dia}_${hora}.${extension}`;
}
