import { anchoMarca, calcularPosicion, margenProporcional, posicionesMosaico } from "./marcaAgua";
import type { AjustesMarca, Punto } from "./marcaAgua";
import type { Tamano } from "./recorte";

/** Dibujo de la marca de agua sobre canvas (solo navegador). */

const FUENTE: string = "system-ui, 'Segoe UI', Roboto, Arial, sans-serif";
const TAMANO_REFERENCIA: number = 100;

function fuenteTexto(ajustes: AjustesMarca, tamano: number): string {
  return `${ajustes.negrita ? "700" : "400"} ${tamano}px ${FUENTE}`;
}

interface MarcaMedida {
  caja: Tamano;
  dibujar: (contexto: CanvasRenderingContext2D) => void;
}

/** Calcula el tamaño de la marca y la función que la pinta centrada en (0, 0). */
function medirMarca(
  contexto: CanvasRenderingContext2D,
  lienzo: Tamano,
  ajustes: AjustesMarca,
  logo: ImageBitmap | null,
): MarcaMedida | null {
  const ancho: number = anchoMarca(lienzo, ajustes.tamano);
  if (ajustes.tipo === "logo") {
    if (!logo) {
      return null;
    }
    const alto: number = (ancho * logo.height) / logo.width;
    return {
      caja: { ancho, alto },
      dibujar: (destino: CanvasRenderingContext2D): void => destino.drawImage(logo, -ancho / 2, -alto / 2, ancho, alto),
    };
  }
  const texto: string = ajustes.texto.trim();
  if (texto.length === 0) {
    return null;
  }
  contexto.font = fuenteTexto(ajustes, TAMANO_REFERENCIA);
  const anchoReferencia: number = Math.max(1, contexto.measureText(texto).width);
  const tamanoFuente: number = (TAMANO_REFERENCIA * ancho) / anchoReferencia;
  return {
    caja: { ancho, alto: tamanoFuente * 1.2 },
    dibujar: (destino: CanvasRenderingContext2D): void => {
      destino.font = fuenteTexto(ajustes, tamanoFuente);
      destino.fillStyle = ajustes.color;
      destino.textAlign = "center";
      destino.textBaseline = "middle";
      destino.fillText(texto, 0, 0);
    },
  };
}

/**
 * Pinta la marca sobre el contenido actual del lienzo. Todo es proporcional al
 * ancho, así que la vista previa reducida y la exportación se ven iguales.
 */
export function dibujarMarca(lienzo: HTMLCanvasElement, ajustes: AjustesMarca, logo: ImageBitmap | null): void {
  const contexto: CanvasRenderingContext2D | null = lienzo.getContext("2d");
  if (!contexto) {
    throw new Error("El navegador no permite dibujar en canvas 2D.");
  }
  const tamano: Tamano = { ancho: lienzo.width, alto: lienzo.height };
  const marca: MarcaMedida | null = medirMarca(contexto, tamano, ajustes, logo);
  if (!marca) {
    return;
  }
  const margen: number = margenProporcional(tamano);
  const centros: Punto[] =
    ajustes.posicion === "mosaico"
      ? posicionesMosaico(tamano, marca.caja, Math.max(margen * 2, marca.caja.alto))
      : [calcularPosicion(tamano, marca.caja, ajustes.posicion, margen)].map((esquina: Punto) => ({
          x: esquina.x + marca.caja.ancho / 2,
          y: esquina.y + marca.caja.alto / 2,
        }));
  contexto.save();
  contexto.globalAlpha = ajustes.opacidad / 100;
  for (const centro of centros) {
    contexto.save();
    contexto.translate(centro.x, centro.y);
    contexto.rotate((ajustes.rotacion * Math.PI) / 180);
    marca.dibujar(contexto);
    contexto.restore();
  }
  contexto.restore();
}
