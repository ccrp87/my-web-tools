import type { Rect, Tamano } from "./recorte";

/** Lógica pura de la ampliación por super-resolución (sin DOM ni modelos). */

export type FactorAmpliacion = 2 | 4;

export interface ModeloAmpliacion {
  id: string;
  /** Peso aproximado de la versión cuantizada que descarga transformers.js. */
  tamanoMb: number;
}

/**
 * Modelos Swin2SR convertidos a ONNX por Xenova (verificados en Hugging Face).
 * ×4 usa la variante "realworld", más tolerante a ruido y artefactos JPEG.
 */
export const MODELOS_AMPLIACION: Readonly<Record<FactorAmpliacion, ModeloAmpliacion>> = {
  2: { id: "Xenova/swin2SR-classical-sr-x2-64", tamanoMb: 22 },
  4: { id: "Xenova/swin2SR-realworld-sr-x4-64-bsrgan-psnr", tamanoMb: 22 },
};

/** Lado mayor admitido para no tardar varios minutos ni agotar la memoria. */
export const LADO_MAXIMO: Readonly<Record<FactorAmpliacion, number>> = {
  2: 1024,
  4: 512,
};

/** Lado útil de cada tesela y solape por cada borde (px de entrada). */
export const LADO_TESELA: number = 160;
export const SOLAPE_TESELA: number = 12;

export interface Tesela {
  /** Zona que se envía al modelo (incluye el solape, recortada a la imagen). */
  entrada: Rect;
  /** Zona que esta tesela aporta al resultado, en px de la imagen de entrada. */
  util: Rect;
}

/**
 * Divide la imagen en teselas de `lado` px que cubren toda la imagen sin huecos.
 * Cada tesela se amplía con `solape` px por lado para evitar costuras en los bordes.
 */
export function planTeselas(tamano: Tamano, lado: number, solape: number): Tesela[] {
  if (tamano.ancho <= 0 || tamano.alto <= 0 || lado <= 0) {
    return [];
  }
  const teselas: Tesela[] = [];
  for (let y: number = 0; y < tamano.alto; y += lado) {
    for (let x: number = 0; x < tamano.ancho; x += lado) {
      const util: Rect = {
        x,
        y,
        ancho: Math.min(lado, tamano.ancho - x),
        alto: Math.min(lado, tamano.alto - y),
      };
      const x0: number = Math.max(0, x - solape);
      const y0: number = Math.max(0, y - solape);
      const x1: number = Math.min(tamano.ancho, util.x + util.ancho + solape);
      const y1: number = Math.min(tamano.alto, util.y + util.alto + solape);
      teselas.push({ entrada: { x: x0, y: y0, ancho: x1 - x0, alto: y1 - y0 }, util });
    }
  }
  return teselas;
}

export interface CopiaTesela {
  /** Zona a copiar de la salida del modelo para esta tesela (px ampliados). */
  origen: Rect;
  /** Dónde va esa zona en la imagen final (px ampliados). */
  destino: Rect;
}

/** Traduce la zona útil de una tesela a coordenadas de la salida ampliada. */
export function copiaTesela(tesela: Tesela, factor: number): CopiaTesela {
  const ancho: number = tesela.util.ancho * factor;
  const alto: number = tesela.util.alto * factor;
  return {
    origen: {
      x: (tesela.util.x - tesela.entrada.x) * factor,
      y: (tesela.util.y - tesela.entrada.y) * factor,
      ancho,
      alto,
    },
    destino: { x: tesela.util.x * factor, y: tesela.util.y * factor, ancho, alto },
  };
}

export interface ValidacionTamano {
  valido: boolean;
  ladoMaximo: number;
  /** Tamaño reducido (misma proporción) que sí cabe en el límite; igual al original si es válido. */
  tamanoReducido: Tamano;
}

export function validarTamano(tamano: Tamano, factor: FactorAmpliacion): ValidacionTamano {
  const ladoMaximo: number = LADO_MAXIMO[factor];
  const ladoMayor: number = Math.max(tamano.ancho, tamano.alto);
  if (ladoMayor <= ladoMaximo) {
    return { valido: true, ladoMaximo, tamanoReducido: tamano };
  }
  const escala: number = ladoMaximo / ladoMayor;
  return {
    valido: false,
    ladoMaximo,
    tamanoReducido: {
      ancho: Math.max(1, Math.round(tamano.ancho * escala)),
      alto: Math.max(1, Math.round(tamano.alto * escala)),
    },
  };
}

/** RGBA (canvas) → RGB (entrada del modelo). */
export function rgbaARgb(rgba: Uint8ClampedArray): Uint8ClampedArray {
  const pixeles: number = rgba.length / 4;
  const rgb: Uint8ClampedArray = new Uint8ClampedArray(pixeles * 3);
  for (let i: number = 0; i < pixeles; i += 1) {
    rgb[i * 3] = rgba[i * 4];
    rgb[i * 3 + 1] = rgba[i * 4 + 1];
    rgb[i * 3 + 2] = rgba[i * 4 + 2];
  }
  return rgb;
}

/**
 * Copia `zona` de una imagen de `canales` canales (3 o 4) y `anchoFuente` px de ancho
 * a un búfer RGBA opaco listo para `ImageData`.
 */
export function zonaARgba(
  datos: ArrayLike<number>,
  anchoFuente: number,
  canales: number,
  zona: Rect,
): Uint8ClampedArray<ArrayBuffer> {
  const salida: Uint8ClampedArray<ArrayBuffer> = new Uint8ClampedArray(zona.ancho * zona.alto * 4);
  for (let fila: number = 0; fila < zona.alto; fila += 1) {
    for (let columna: number = 0; columna < zona.ancho; columna += 1) {
      const origen: number = ((zona.y + fila) * anchoFuente + zona.x + columna) * canales;
      const destino: number = (fila * zona.ancho + columna) * 4;
      salida[destino] = datos[origen];
      salida[destino + 1] = datos[origen + 1];
      salida[destino + 2] = datos[origen + 2];
      salida[destino + 3] = 255;
    }
  }
  return salida;
}
