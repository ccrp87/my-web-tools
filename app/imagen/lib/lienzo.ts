import type { Rect, Tamano, Transformacion } from "./recorte";
import { tamanoOrientado } from "./recorte";
import type { TipoImagenSalida } from "./archivos";

/** Operaciones de canvas que solo funcionan en el navegador. */

/** Decodifica la imagen respetando la orientación EXIF. */
export function cargarImagen(archivo: Blob): Promise<ImageBitmap> {
  return createImageBitmap(archivo, { imageOrientation: "from-image" });
}

/**
 * Pinta un SVG (con width/height explícitos) a `tamano` píxeles. Se pasa por un
 * `<img>` porque `createImageBitmap` no acepta SVG en todos los navegadores.
 */
export async function rasterizarSvg(marcado: string, tamano: Tamano): Promise<ImageBitmap> {
  const url: string = URL.createObjectURL(new Blob([marcado], { type: "image/svg+xml" }));
  try {
    const imagen: HTMLImageElement = new Image();
    imagen.src = url;
    await imagen.decode();
    const lienzo: HTMLCanvasElement = crearLienzo(tamano);
    contexto2d(lienzo).drawImage(imagen, 0, 0, lienzo.width, lienzo.height);
    return await createImageBitmap(lienzo);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function crearLienzo(tamano: Tamano): HTMLCanvasElement {
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(tamano.ancho));
  lienzo.height = Math.max(1, Math.round(tamano.alto));
  return lienzo;
}

function contexto2d(lienzo: HTMLCanvasElement): CanvasRenderingContext2D {
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en canvas 2D.");
  }
  return contexto;
}

/**
 * Pinta `fuente` girada y volteada sobre `lienzo`, escalada por `escala`.
 * El lienzo debe medir ya el tamaño orientado multiplicado por la escala.
 */
export function pintarOrientado(
  lienzo: HTMLCanvasElement,
  fuente: ImageBitmap,
  transformacion: Transformacion,
  escala: number,
): void {
  const contexto: CanvasRenderingContext2D = contexto2d(lienzo);
  contexto.save();
  contexto.clearRect(0, 0, lienzo.width, lienzo.height);
  contexto.translate(lienzo.width / 2, lienzo.height / 2);
  // El volteo va antes que el giro para que actúe sobre lo que se ve en pantalla.
  contexto.scale(transformacion.voltearH ? -1 : 1, transformacion.voltearV ? -1 : 1);
  contexto.rotate((transformacion.rotacion * Math.PI) / 180);
  const ancho: number = fuente.width * escala;
  const alto: number = fuente.height * escala;
  contexto.drawImage(fuente, -ancho / 2, -alto / 2, ancho, alto);
  contexto.restore();
}

/** Dibuja la imagen orientada a tamaño completo y devuelve solo la zona recortada. */
export function recortarOrientado(fuente: ImageBitmap, transformacion: Transformacion, recorte: Rect): HTMLCanvasElement {
  const completo: HTMLCanvasElement = crearLienzo(
    tamanoOrientado({ ancho: fuente.width, alto: fuente.height }, transformacion.rotacion),
  );
  pintarOrientado(completo, fuente, transformacion, 1);
  const resultado: HTMLCanvasElement = crearLienzo(recorte);
  contexto2d(resultado).drawImage(
    completo,
    recorte.x,
    recorte.y,
    recorte.ancho,
    recorte.alto,
    0,
    0,
    recorte.ancho,
    recorte.alto,
  );
  return resultado;
}

/** Copia la imagen a un lienzo de su mismo tamaño. */
export function lienzoDesdeImagen(fuente: ImageBitmap): HTMLCanvasElement {
  const lienzo: HTMLCanvasElement = crearLienzo({ ancho: fuente.width, alto: fuente.height });
  contexto2d(lienzo).drawImage(fuente, 0, 0);
  return lienzo;
}

/**
 * Codifica el lienzo. JPEG no admite transparencia, así que se pinta sobre blanco
 * para que las zonas transparentes no salgan negras.
 */
export function codificar(lienzo: HTMLCanvasElement, tipo: TipoImagenSalida, calidad: number): Promise<Blob> {
  let origen: HTMLCanvasElement = lienzo;
  if (tipo === "image/jpeg") {
    origen = crearLienzo({ ancho: lienzo.width, alto: lienzo.height });
    const contexto: CanvasRenderingContext2D = contexto2d(origen);
    contexto.fillStyle = "#ffffff";
    contexto.fillRect(0, 0, origen.width, origen.height);
    contexto.drawImage(lienzo, 0, 0);
  }
  return new Promise<Blob>((resolve: (blob: Blob) => void, reject: (error: Error) => void): void => {
    origen.toBlob(
      (blob: Blob | null): void => {
        if (blob) {
          resolve(blob);
        } else {
          reject(new Error(`No se pudo codificar la imagen como ${tipo}.`));
        }
      },
      tipo,
      calidad,
    );
  });
}

export function descargarBlob(blob: Blob, nombre: string): void {
  const url: string = URL.createObjectURL(blob);
  const enlace: HTMLAnchorElement = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  enlace.click();
  window.setTimeout((): void => URL.revokeObjectURL(url), 1000);
}
