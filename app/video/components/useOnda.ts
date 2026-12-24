"use client";

import { useEffect, useState } from "react";
import { BARRAS_ONDA, calcularPicos } from "../lib/onda";

/** Picos ya calculados por archivo: decodificar un audio largo cuesta. */
const CACHE_PICOS: WeakMap<File, Promise<number[] | null>> = new WeakMap();

async function decodificarPicos(archivo: File): Promise<number[] | null> {
  const contexto: OfflineAudioContext = new OfflineAudioContext(1, 1, 44100);
  try {
    const datos: AudioBuffer = await contexto.decodeAudioData(await archivo.arrayBuffer());
    const canales: Float32Array[] = Array.from({ length: datos.numberOfChannels }, (_: unknown, indice: number): Float32Array =>
      datos.getChannelData(indice),
    );
    return calcularPicos(canales, BARRAS_ONDA);
  } catch (causa: unknown) {
    console.warn("[video] no se pudo leer la forma de onda", causa);
    return null;
  }
}

function picosDe(archivo: File): Promise<number[] | null> {
  let promesa: Promise<number[] | null> | undefined = CACHE_PICOS.get(archivo);
  if (!promesa) {
    promesa = decodificarPicos(archivo);
    CACHE_PICOS.set(archivo, promesa);
  }
  return promesa;
}

/** Forma de onda (picos 0–1) del archivo de audio; `null` mientras se calcula o si no se puede leer. */
export function useOnda(archivo: File): number[] | null {
  const [resultado, setResultado] = useState<{ archivo: File; picos: number[] | null } | null>(null);
  useEffect(() => {
    let vigente: boolean = true;
    void picosDe(archivo).then((picos: number[] | null): void => {
      if (vigente) {
        setResultado({ archivo, picos });
      }
    });
    return (): void => {
      vigente = false;
    };
  }, [archivo]);
  return resultado?.archivo === archivo ? resultado.picos : null;
}
