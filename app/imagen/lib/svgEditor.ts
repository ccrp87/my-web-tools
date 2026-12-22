import type { TipoImagenSalida } from "./archivos";
import { codificar, lienzoDesdeImagen, rasterizarSvg } from "./lienzo";
import type { Tamano } from "./recorte";
import { leerSvg, redimensionarSvg } from "./svgDocumento";
import type { SvgLeido } from "./svgDocumento";
import {
  ATRIBUTOS_NUMERICOS,
  bytesDeTexto,
  ELEMENTOS_CON_TEXTO,
  esAtributoEvento,
  esEnlaceScript,
  esEspacioEditor,
  redondearNumeros,
} from "./svgLimpieza";
import { esMetadatosMesas } from "./svgMesas";

/** Operaciones del editor de SVG que necesitan DOM (solo en el navegador). */

export const SVG_EN_BLANCO: string = [
  '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">',
  '  <rect x="64" y="64" width="384" height="384" rx="48" fill="#4f46e5"/>',
  '  <circle cx="256" cy="256" r="96" fill="#ffffff"/>',
  "</svg>",
].join("\n");

const ESPACIO_XMLNS: string = "http://www.w3.org/2000/xmlns/";
/** Marca de capa bloqueada que pone el editor (ver svgEdicion.ts). */
const ATRIBUTO_BLOQUEO_EDITOR: string = "data-bloqueado";

export interface InfoSvg {
  tamano: Tamano;
  viewBox: string | null;
  elementos: number;
  bytes: number;
  /** Tiene `<script>`, manejadores `on*` o enlaces `javascript:`. */
  tieneScripts: boolean;
}

export interface OpcionesLimpieza {
  /** Decimales a conservar en la geometría, o `null` para no redondear. */
  decimales: number | null;
  /** Quita los saltos de línea y sangrías entre etiquetas. */
  compactar: boolean;
}

function elementosDe(raiz: Element): Element[] {
  return [raiz, ...Array.from(raiz.getElementsByTagName("*"))];
}

function esScript(elemento: Element): boolean {
  return elemento.localName === "script";
}

function atributoPeligroso(atributo: Attr): boolean {
  return esAtributoEvento(atributo.name) || esEnlaceScript(atributo.value);
}

export function analizarSvg(texto: string): InfoSvg {
  const { raiz, intrinseco }: SvgLeido = leerSvg(texto);
  const elementos: Element[] = elementosDe(raiz);
  return {
    tamano: intrinseco,
    viewBox: raiz.getAttribute("viewBox"),
    elementos: elementos.length,
    bytes: bytesDeTexto(texto),
    tieneScripts: elementos.some(
      (elemento: Element) => esScript(elemento) || Array.from(elemento.attributes).some(atributoPeligroso),
    ),
  };
}

function quitarComentarios(raiz: Element): void {
  const recorrido: TreeWalker = raiz.ownerDocument.createTreeWalker(raiz, NodeFilter.SHOW_COMMENT);
  const comentarios: Node[] = [];
  while (recorrido.nextNode()) {
    comentarios.push(recorrido.currentNode);
  }
  comentarios.forEach((comentario: Node) => comentario.parentNode?.removeChild(comentario));
}

/** Quita los nodos de texto vacíos salvo dentro de `<text>`, `<style>`... */
function quitarEspacios(elemento: Element): void {
  if (ELEMENTOS_CON_TEXTO.has(elemento.localName)) {
    return;
  }
  for (const hijo of Array.from(elemento.childNodes)) {
    if (hijo.nodeType === Node.TEXT_NODE && (hijo.textContent ?? "").trim() === "") {
      elemento.removeChild(hijo);
    } else if (hijo.nodeType === Node.ELEMENT_NODE) {
      quitarEspacios(hijo as Element);
    }
  }
}

/** Quita `<g>` y `<defs>` sin atributos ni contenido, de dentro hacia fuera. */
function quitarGruposVacios(elemento: Element): void {
  for (const hijo of Array.from(elemento.children)) {
    quitarGruposVacios(hijo);
    const vacio: boolean = hijo.childNodes.length === 0 && hijo.attributes.length === 0;
    if (vacio && (hijo.localName === "g" || hijo.localName === "defs")) {
      elemento.removeChild(hijo);
    }
  }
}

function limpiarAtributos(elemento: Element, decimales: number | null): void {
  for (const atributo of Array.from(elemento.attributes)) {
    const declaraEditor: boolean = atributo.namespaceURI === ESPACIO_XMLNS && esEspacioEditor(atributo.value);
    const marcaEditor: boolean = atributo.name === ATRIBUTO_BLOQUEO_EDITOR;
    if (declaraEditor || marcaEditor || esEspacioEditor(atributo.namespaceURI) || atributoPeligroso(atributo)) {
      elemento.removeAttributeNode(atributo);
    } else if (decimales !== null && ATRIBUTOS_NUMERICOS.has(atributo.name)) {
      atributo.value = redondearNumeros(atributo.value, decimales);
    }
  }
}

/**
 * Quita comentarios, metadatos, datos de editores (Inkscape, Illustrator...),
 * scripts y grupos vacíos, y opcionalmente redondea decimales y compacta.
 */
export function limpiarSvg(texto: string, opciones: OpcionesLimpieza): string {
  const { raiz }: SvgLeido = leerSvg(texto);
  quitarComentarios(raiz);
  for (const elemento of elementosDe(raiz)) {
    const sobra: boolean =
      (elemento.localName === "metadata" && !esMetadatosMesas(elemento)) || esScript(elemento) || esEspacioEditor(elemento.namespaceURI);
    if (sobra && elemento !== raiz) {
      elemento.parentNode?.removeChild(elemento);
    } else {
      limpiarAtributos(elemento, opciones.decimales);
    }
  }
  quitarGruposVacios(raiz);
  if (opciones.compactar) {
    quitarEspacios(raiz);
  }
  return new XMLSerializer().serializeToString(raiz);
}

function sangrar(elemento: Element, nivel: number): void {
  if (ELEMENTOS_CON_TEXTO.has(elemento.localName) || elemento.childNodes.length === 0) {
    return;
  }
  const documento: Document = elemento.ownerDocument;
  for (const hijo of Array.from(elemento.childNodes)) {
    elemento.insertBefore(documento.createTextNode(`\n${"  ".repeat(nivel + 1)}`), hijo);
    if (hijo.nodeType === Node.ELEMENT_NODE) {
      sangrar(hijo as Element, nivel + 1);
    }
  }
  elemento.appendChild(documento.createTextNode(`\n${"  ".repeat(nivel)}`));
}

/** Pone cada etiqueta en su línea con sangría de dos espacios. */
export function formatearSvg(texto: string): string {
  const { raiz }: SvgLeido = leerSvg(texto);
  quitarEspacios(raiz);
  sangrar(raiz, 0);
  return new XMLSerializer().serializeToString(raiz);
}

/** Cambia width/height del SVG completo sin rasterizarlo. */
export function fijarTamanoSvg(texto: string, tamano: Tamano): string {
  return redimensionarSvg(texto, (): Tamano => tamano).marcado;
}

/** Pinta el SVG a `tamano` píxeles y lo codifica como PNG, WEBP o JPG. */
export async function exportarRaster(
  texto: string,
  tamano: Tamano,
  tipo: TipoImagenSalida,
  calidad: number,
): Promise<Blob> {
  const bitmap: ImageBitmap = await rasterizarSvg(fijarTamanoSvg(texto, tamano), tamano);
  try {
    return await codificar(lienzoDesdeImagen(bitmap), tipo, calidad);
  } finally {
    bitmap.close();
  }
}
