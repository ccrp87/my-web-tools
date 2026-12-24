/** Cantidad de barras con que se resume la forma de onda de una pista. */
export const BARRAS_ONDA: number = 600;

/**
 * Resume las muestras de audio en `cantidad` picos (0–1): el valor absoluto
 * máximo de cada tramo, tomando el mayor entre los canales.
 */
export function calcularPicos(canales: readonly Float32Array[], cantidad: number): number[] {
  const largo: number = canales.length > 0 ? canales[0].length : 0;
  if (largo === 0 || cantidad <= 0) {
    return [];
  }
  const barras: number = Math.min(cantidad, largo);
  const picos: number[] = new Array<number>(barras).fill(0);
  for (const canal of canales) {
    for (let barra: number = 0; barra < barras; barra++) {
      const desde: number = Math.floor((barra * largo) / barras);
      const hasta: number = Math.floor(((barra + 1) * largo) / barras);
      let maximo: number = picos[barra];
      for (let muestra: number = desde; muestra < hasta; muestra++) {
        const valor: number = Math.abs(canal[muestra]);
        if (valor > maximo) {
          maximo = valor;
        }
      }
      picos[barra] = Math.min(1, maximo);
    }
  }
  return picos;
}

/** Pico por debajo del cual el audio se considera silencio (≈ -54 dB). */
export const UMBRAL_SILENCIO: number = 0.002;

/** Indica si los picos son todos silencio (archivo mudo o pista vacía). */
export function esSilencio(picos: readonly number[]): boolean {
  return picos.every((pico: number): boolean => pico < UMBRAL_SILENCIO);
}

/** Picos de la parte [desde, hasta) (en fracciones 0–1 del archivo). */
export function recortarPicos(picos: readonly number[], desde: number, hasta: number): number[] {
  const inicio: number = Math.max(0, Math.floor(desde * picos.length));
  const fin: number = Math.min(picos.length, Math.ceil(hasta * picos.length));
  return picos.slice(inicio, Math.max(inicio, fin));
}
