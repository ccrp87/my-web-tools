import { ajustarTexto, INTERLINEADO } from "./meme";
import type { TextoAjustado } from "./meme";

/** Dibujo del meme sobre canvas (solo navegador). */

export const FUENTE_MEME: string = "Impact, 'Anton', 'Arial Black', sans-serif";

export interface TextosMeme {
  superior: string;
  inferior: string;
  /** Tamaño de la letra en % del ancho de la imagen. */
  tamano: number;
}

export const TAMANO_MEME_MINIMO: number = 4;
export const TAMANO_MEME_MAXIMO: number = 20;

export const TEXTOS_MEME_INICIALES: TextosMeme = { superior: "", inferior: "", tamano: 10 };

function pintarBloque(
  contexto: CanvasRenderingContext2D,
  ajustado: TextoAjustado,
  centroX: number,
  inicioY: number,
): void {
  contexto.font = `${ajustado.tamanoFuente}px ${FUENTE_MEME}`;
  contexto.lineWidth = Math.max(1, ajustado.tamanoFuente * 0.12);
  ajustado.lineas.forEach((linea: string, indice: number) => {
    const y: number = inicioY + indice * ajustado.tamanoFuente * INTERLINEADO;
    contexto.strokeText(linea, centroX, y);
    contexto.fillText(linea, centroX, y);
  });
}

/**
 * Dibuja la imagen ocupando todo el lienzo y los textos arriba y abajo. Las
 * medidas son proporcionales al lienzo, así que la vista previa y la descarga coinciden.
 */
export function dibujarMeme(lienzo: HTMLCanvasElement, imagen: ImageBitmap, textos: TextosMeme): void {
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en canvas 2D.");
  }
  const ancho: number = lienzo.width;
  const alto: number = lienzo.height;
  contexto.save();
  contexto.clearRect(0, 0, ancho, alto);
  contexto.drawImage(imagen, 0, 0, ancho, alto);

  const margen: number = Math.round(Math.min(ancho, alto) * 0.03);
  const anchoMaximo: number = ancho - margen * 2;
  const altoMaximo: number = alto * 0.3;
  const tamanoInicial: number = (ancho * textos.tamano) / 100;
  const tamanoMinimo: number = Math.max(8, ancho * 0.025);
  const medir = (texto: string, tamanoFuente: number): number => {
    contexto.font = `${tamanoFuente}px ${FUENTE_MEME}`;
    return contexto.measureText(texto).width;
  };

  contexto.fillStyle = "#ffffff";
  contexto.strokeStyle = "#000000";
  contexto.lineJoin = "round";
  contexto.textAlign = "center";
  contexto.textBaseline = "top";

  const superior: string = textos.superior.trim().toUpperCase();
  if (superior) {
    pintarBloque(contexto, ajustarTexto(superior, anchoMaximo, altoMaximo, tamanoInicial, tamanoMinimo, medir), ancho / 2, margen);
  }
  const inferior: string = textos.inferior.trim().toUpperCase();
  if (inferior) {
    const ajustado: TextoAjustado = ajustarTexto(inferior, anchoMaximo, altoMaximo, tamanoInicial, tamanoMinimo, medir);
    const altoBloque: number =
      (ajustado.lineas.length - 1) * ajustado.tamanoFuente * INTERLINEADO + ajustado.tamanoFuente;
    pintarBloque(contexto, ajustado, ancho / 2, alto - margen - altoBloque);
  }
  contexto.restore();
}
