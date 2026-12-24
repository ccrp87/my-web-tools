import { COLOR_FONDO_TEXTO, FUENTE_TEXTO, MEDIDAS_TEXTO, PESO_TEXTO } from "./capas";
import type { CapaAnotacion, CapaTexto } from "./capas";
import { cajaAnotacion, dibujarAnotacion } from "./anotaciones";
import type { CajaPx, Marco } from "./anotaciones";

/**
 * Convierte las capas de texto e imagen en PNG del tamaño exacto en que se
 * superponen, con un lienzo del navegador. Así FFmpeg no necesita fuentes ni
 * decodificar SVG o WebP: solo superpone imágenes ya listas.
 */

export interface ImagenRenderizada {
  archivo: File;
  ancho: number;
  alto: number;
}

function lienzoPng(lienzo: HTMLCanvasElement, nombre: string): Promise<File> {
  return new Promise<File>((resolver: (archivo: File) => void, rechazar: (error: Error) => void): void => {
    lienzo.toBlob((blob: Blob | null): void => {
      if (blob) {
        resolver(new File([blob], nombre, { type: "image/png" }));
      } else {
        rechazar(new Error("No se pudo crear la imagen de una capa."));
      }
    }, "image/png");
  });
}

function contexto2d(lienzo: HTMLCanvasElement): CanvasRenderingContext2D {
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en un lienzo.");
  }
  return contexto;
}

function fuente(tamanoPx: number): string {
  return `${PESO_TEXTO} ${tamanoPx}px ${FUENTE_TEXTO}`;
}

/** Dibuja una capa de texto para un fotograma de `altoMarco` píxeles de alto. */
export async function renderizarTexto(capa: CapaTexto, altoMarco: number, nombre: string): Promise<ImagenRenderizada> {
  const tamanoPx: number = Math.max(4, capa.tamano * altoMarco);
  const lineas: string[] = capa.texto.split("\n");
  const medidor: CanvasRenderingContext2D = contexto2d(document.createElement("canvas"));
  medidor.font = fuente(tamanoPx);
  const anchoTexto: number = Math.max(1, ...lineas.map((linea: string): number => medidor.measureText(linea).width));
  const rellenoX: number = MEDIDAS_TEXTO.rellenoX * tamanoPx;
  const rellenoY: number = MEDIDAS_TEXTO.rellenoY * tamanoPx;
  const altoLinea: number = MEDIDAS_TEXTO.interlineado * tamanoPx;
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = Math.max(2, Math.ceil(anchoTexto + 2 * rellenoX));
  lienzo.height = Math.max(2, Math.ceil(lineas.length * altoLinea + 2 * rellenoY));
  const dibujo: CanvasRenderingContext2D = contexto2d(lienzo);
  if (capa.fondo) {
    dibujo.fillStyle = COLOR_FONDO_TEXTO;
    dibujo.beginPath();
    dibujo.roundRect(0, 0, lienzo.width, lienzo.height, MEDIDAS_TEXTO.radio * tamanoPx);
    dibujo.fill();
  } else {
    dibujo.shadowColor = "rgba(0, 0, 0, 0.7)";
    dibujo.shadowBlur = 0.12 * tamanoPx;
    dibujo.shadowOffsetY = 0.04 * tamanoPx;
  }
  dibujo.font = fuente(tamanoPx);
  dibujo.fillStyle = capa.color;
  dibujo.textAlign = "center";
  dibujo.textBaseline = "middle";
  lineas.forEach((linea: string, indice: number): void => {
    dibujo.fillText(linea, lienzo.width / 2, rellenoY + altoLinea * (indice + 0.5));
  });
  return { archivo: await lienzoPng(lienzo, nombre), ancho: lienzo.width, alto: lienzo.height };
}

function cargarImagen(archivo: File): Promise<HTMLImageElement> {
  return new Promise<HTMLImageElement>((resolver: (imagen: HTMLImageElement) => void, rechazar: (error: Error) => void): void => {
    const url: string = URL.createObjectURL(archivo);
    const imagen: HTMLImageElement = new Image();
    imagen.onload = (): void => {
      URL.revokeObjectURL(url);
      resolver(imagen);
    };
    imagen.onerror = (): void => {
      URL.revokeObjectURL(url);
      rechazar(new Error(`No se pudo leer la imagen ${archivo.name}.`));
    };
    imagen.src = url;
  });
}

/** Proporción alto/ancho de una imagen, o `null` si no se puede leer. */
export async function leerProporcionImagen(archivo: File): Promise<number | null> {
  try {
    const imagen: HTMLImageElement = await cargarImagen(archivo);
    return imagen.naturalWidth > 0 ? imagen.naturalHeight / imagen.naturalWidth : null;
  } catch {
    return null;
  }
}

/** Proporción alto/ancho de un video, o `null` si no se puede leer. */
export function leerProporcionVideo(archivo: File): Promise<number | null> {
  return new Promise<number | null>((resolver: (proporcion: number | null) => void): void => {
    const url: string = URL.createObjectURL(archivo);
    const video: HTMLVideoElement = document.createElement("video");
    const terminar = (proporcion: number | null): void => {
      URL.revokeObjectURL(url);
      resolver(proporcion);
    };
    video.preload = "metadata";
    video.onloadedmetadata = (): void => terminar(video.videoWidth > 0 ? video.videoHeight / video.videoWidth : null);
    video.onerror = (): void => terminar(null);
    video.src = url;
  });
}

/** Redibuja una imagen (PNG, JPG, WebP, GIF, SVG…) como PNG de `ancho` × `alto` píxeles. */
export async function renderizarImagen(archivo: File, ancho: number, alto: number, nombre: string): Promise<File> {
  const imagen: HTMLImageElement = await cargarImagen(archivo);
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = ancho;
  lienzo.height = alto;
  const dibujo: CanvasRenderingContext2D = contexto2d(lienzo);
  dibujo.imageSmoothingQuality = "high";
  dibujo.drawImage(imagen, 0, 0, ancho, alto);
  return lienzoPng(lienzo, nombre);
}

/** Dibuja una forma o un trazo como PNG del tamaño de su caja, y devuelve también dónde va. */
export async function renderizarAnotacion(capa: CapaAnotacion, marco: Marco, nombre: string): Promise<{ archivo: File; caja: CajaPx }> {
  const caja: CajaPx = cajaAnotacion(capa, marco);
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = caja.ancho;
  lienzo.height = caja.alto;
  dibujarAnotacion(contexto2d(lienzo), capa, marco, caja);
  return { archivo: await lienzoPng(lienzo, nombre), caja };
}
