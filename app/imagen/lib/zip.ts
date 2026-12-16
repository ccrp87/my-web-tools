import { zipSync } from "fflate";
import type { Zippable } from "fflate";

export interface ArchivoZip {
  nombre: string;
  blob: Blob;
}

/** Evita nombres repetidos dentro del ZIP: "a.jpg", "a.jpg" → "a.jpg", "a (2).jpg". */
export function nombresUnicos(nombres: readonly string[]): string[] {
  const usados: Set<string> = new Set<string>();
  return nombres.map((nombre: string): string => {
    const punto: number = nombre.lastIndexOf(".");
    const base: string = punto > 0 ? nombre.slice(0, punto) : nombre;
    const extension: string = punto > 0 ? nombre.slice(punto) : "";
    let candidato: string = nombre;
    let contador: number = 2;
    while (usados.has(candidato.toLowerCase())) {
      candidato = `${base} (${contador})${extension}`;
      contador += 1;
    }
    usados.add(candidato.toLowerCase());
    return candidato;
  });
}

/** Empaqueta los archivos sin volver a comprimir (las imágenes ya lo están). */
export async function crearZip(archivos: readonly ArchivoZip[]): Promise<Blob> {
  const nombres: string[] = nombresUnicos(archivos.map((archivo: ArchivoZip) => archivo.nombre));
  const contenido: Zippable = {};
  for (let indice: number = 0; indice < archivos.length; indice += 1) {
    const bytes: Uint8Array = new Uint8Array(await archivos[indice].blob.arrayBuffer());
    contenido[nombres[indice]] = [bytes, { level: 0 }];
  }
  const zip: Uint8Array = zipSync(contenido);
  return new Blob([zip as BlobPart], { type: "application/zip" });
}
