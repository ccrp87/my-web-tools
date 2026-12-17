/** Lógica pura del texto de los memes (sin canvas). */

/** Mide el ancho en píxeles de un texto con un tamaño de fuente dado. */
export type MedirTexto = (texto: string, tamanoFuente: number) => number;

export interface TextoAjustado {
  lineas: string[];
  tamanoFuente: number;
}

/** Espacio entre líneas como múltiplo del tamaño de fuente. */
export const INTERLINEADO: number = 1.1;

/**
 * Parte `texto` en líneas que no superan `anchoMaximo`, respetando los saltos
 * de línea escritos. Una palabra más ancha que el máximo queda sola en su línea.
 */
export function partirEnLineas(texto: string, anchoMaximo: number, medir: (texto: string) => number): string[] {
  const lineas: string[] = [];
  for (const parrafo of texto.split(/\r?\n/)) {
    const palabras: string[] = parrafo.split(/\s+/).filter((palabra: string) => palabra.length > 0);
    let actual: string = "";
    for (const palabra of palabras) {
      const candidata: string = actual ? `${actual} ${palabra}` : palabra;
      if (actual && medir(candidata) > anchoMaximo) {
        lineas.push(actual);
        actual = palabra;
      } else {
        actual = candidata;
      }
    }
    if (actual) {
      lineas.push(actual);
    }
  }
  return lineas;
}

/**
 * Reduce el tamaño de fuente (desde `tamanoInicial` hasta `tamanoMinimo`) hasta
 * que las líneas caben a lo ancho y el bloque no supera `altoMaximo`.
 */
export function ajustarTexto(
  texto: string,
  anchoMaximo: number,
  altoMaximo: number,
  tamanoInicial: number,
  tamanoMinimo: number,
  medir: MedirTexto,
): TextoAjustado {
  let tamanoFuente: number = Math.max(tamanoInicial, tamanoMinimo);
  for (;;) {
    const medirConTamano = (linea: string): number => medir(linea, tamanoFuente);
    const lineas: string[] = partirEnLineas(texto, anchoMaximo, medirConTamano);
    const cabeAncho: boolean = lineas.every((linea: string) => medirConTamano(linea) <= anchoMaximo);
    const cabeAlto: boolean = lineas.length * tamanoFuente * INTERLINEADO <= altoMaximo;
    if ((cabeAncho && cabeAlto) || tamanoFuente <= tamanoMinimo) {
      return { lineas, tamanoFuente };
    }
    tamanoFuente = Math.max(tamanoMinimo, Math.floor(tamanoFuente * 0.9));
  }
}
