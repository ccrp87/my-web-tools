import { radioDifuminado, tamanoBloque } from "../lib/pixelar";
import type { EfectoPrivacidad } from "../lib/pixelar";
import type { Rect } from "../lib/recorte";

/** Operaciones de canvas de "Pixelar caras" (solo navegador). */

function contexto2d(lienzo: HTMLCanvasElement): CanvasRenderingContext2D {
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en canvas 2D.");
  }
  return contexto;
}

function lienzoTemporal(ancho: number, alto: number): HTMLCanvasElement {
  const lienzo: HTMLCanvasElement = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(ancho));
  lienzo.height = Math.max(1, Math.round(alto));
  return lienzo;
}

/** Zona en píxeles del lienzo (enteros y dentro de sus bordes). */
function zonaEnLienzo(zona: Rect, escala: number, lienzo: HTMLCanvasElement): Rect {
  const x: number = Math.max(0, Math.floor(zona.x * escala));
  const y: number = Math.max(0, Math.floor(zona.y * escala));
  const derecha: number = Math.min(lienzo.width, Math.ceil((zona.x + zona.ancho) * escala));
  const abajo: number = Math.min(lienzo.height, Math.ceil((zona.y + zona.alto) * escala));
  return { x, y, ancho: Math.max(0, derecha - x), alto: Math.max(0, abajo - y) };
}

/** Reduce la zona a bloques promediados y la vuelve a ampliar sin suavizado. */
function pixelarZona(lienzo: HTMLCanvasElement, zona: Rect, bloque: number): void {
  const columnas: number = Math.max(1, Math.ceil(zona.ancho / bloque));
  const filas: number = Math.max(1, Math.ceil(zona.alto / bloque));
  const reducido: HTMLCanvasElement = lienzoTemporal(columnas, filas);
  const contextoReducido: CanvasRenderingContext2D = contexto2d(reducido);
  contextoReducido.imageSmoothingEnabled = true;
  contextoReducido.imageSmoothingQuality = "medium";
  contextoReducido.drawImage(lienzo, zona.x, zona.y, zona.ancho, zona.alto, 0, 0, columnas, filas);
  const contexto: CanvasRenderingContext2D = contexto2d(lienzo);
  contexto.save();
  contexto.imageSmoothingEnabled = false;
  contexto.drawImage(reducido, 0, 0, columnas, filas, zona.x, zona.y, zona.ancho, zona.alto);
  contexto.restore();
}

/** Safari no aplica `ctx.filter`; allí se usa un difuminado por reducción. */
function admiteFiltroCanvas(): boolean {
  const contexto: CanvasRenderingContext2D | null = document.createElement("canvas").getContext("2d");
  if (!contexto || typeof contexto.filter !== "string") {
    return false;
  }
  contexto.filter = "blur(2px)";
  return contexto.filter === "blur(2px)";
}

let filtroDisponible: boolean | null = null;

function difuminarZona(lienzo: HTMLCanvasElement, zona: Rect, radio: number): void {
  filtroDisponible ??= admiteFiltroCanvas();
  const contexto: CanvasRenderingContext2D = contexto2d(lienzo);
  if (!filtroDisponible) {
    // Reducir mucho y ampliar con suavizado se ve como un desenfoque.
    const factor: number = Math.max(2, radio);
    const reducido: HTMLCanvasElement = lienzoTemporal(zona.ancho / factor, zona.alto / factor);
    const contextoReducido: CanvasRenderingContext2D = contexto2d(reducido);
    contextoReducido.imageSmoothingQuality = "high";
    contextoReducido.drawImage(lienzo, zona.x, zona.y, zona.ancho, zona.alto, 0, 0, reducido.width, reducido.height);
    contexto.save();
    contexto.imageSmoothingEnabled = true;
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(reducido, 0, 0, reducido.width, reducido.height, zona.x, zona.y, zona.ancho, zona.alto);
    contexto.restore();
    return;
  }
  // Se copia la zona con margen para que el borde del desenfoque tome píxeles reales.
  const margen: number = Math.ceil(radio * 2);
  const origenX: number = Math.max(0, zona.x - margen);
  const origenY: number = Math.max(0, zona.y - margen);
  const finX: number = Math.min(lienzo.width, zona.x + zona.ancho + margen);
  const finY: number = Math.min(lienzo.height, zona.y + zona.alto + margen);
  const copia: HTMLCanvasElement = lienzoTemporal(finX - origenX, finY - origenY);
  contexto2d(copia).drawImage(lienzo, origenX, origenY, copia.width, copia.height, 0, 0, copia.width, copia.height);
  contexto.save();
  contexto.beginPath();
  contexto.rect(zona.x, zona.y, zona.ancho, zona.alto);
  contexto.clip();
  contexto.filter = `blur(${radio}px)`;
  contexto.drawImage(copia, origenX, origenY);
  contexto.restore();
}

/**
 * Aplica el efecto a cada zona de un lienzo que ya tiene la imagen pintada a `escala`.
 * Las zonas vienen en píxeles de la imagen original, así la vista previa y la
 * descarga se ven igual a cualquier tamaño.
 */
export function aplicarEfectos(
  lienzo: HTMLCanvasElement,
  zonas: readonly Rect[],
  efecto: EfectoPrivacidad,
  intensidad: number,
  escala: number,
): void {
  for (const zona of zonas) {
    const destino: Rect = zonaEnLienzo(zona, escala, lienzo);
    if (destino.ancho < 1 || destino.alto < 1) {
      continue;
    }
    if (efecto === "pixelar") {
      pixelarZona(lienzo, destino, Math.max(1, tamanoBloque(zona, intensidad) * escala));
    } else {
      difuminarZona(lienzo, destino, Math.max(0.5, radioDifuminado(zona, intensidad) * escala));
    }
  }
}

/** Imagen a tamaño completo con el efecto aplicado, lista para codificar. */
export function renderizarPixelado(
  bitmap: ImageBitmap,
  zonas: readonly Rect[],
  efecto: EfectoPrivacidad,
  intensidad: number,
): HTMLCanvasElement {
  const lienzo: HTMLCanvasElement = lienzoTemporal(bitmap.width, bitmap.height);
  contexto2d(lienzo).drawImage(bitmap, 0, 0);
  aplicarEfectos(lienzo, zonas, efecto, intensidad, 1);
  return lienzo;
}
