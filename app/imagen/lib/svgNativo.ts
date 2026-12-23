import { leerSvg } from "./svgDocumento";
import type { SvgLeido } from "./svgDocumento";
import { ATRIBUTO_ALIAS, ATRIBUTO_BLOQUEO } from "./svgEdicion";
import { limpiarSvg } from "./svgEditor";
import { esMetadatosMesas, ESPACIO_MESAS } from "./svgMesas";
import { ESPACIO_OBJETOS } from "./svgObjetos";

/**
 * SVG «nativo»: el mismo dibujo sin nada propio del editor (objetos `mwt:*`,
 * mesas de trabajo, alias, bloqueos) y con cada `<use>` sustituido por una
 * copia de lo que referencia, para los programas que no entienden `<use>`.
 */

const ESPACIO_SVG: string = "http://www.w3.org/2000/svg";
const ESPACIO_XLINK: string = "http://www.w3.org/1999/xlink";
const ESPACIO_XMLNS: string = "http://www.w3.org/2000/xmlns/";

/** Espacios de nombres del editor que no deben salir en el SVG nativo. */
const ESPACIOS_PROPIOS: ReadonlySet<string> = new Set<string>([ESPACIO_OBJETOS, ESPACIO_MESAS]);

/** Marcas del editor en atributos `data-*`. */
const ATRIBUTOS_PROPIOS: ReadonlySet<string> = new Set<string>([ATRIBUTO_ALIAS, ATRIBUTO_BLOQUEO]);

/** Atributos de `<use>` que se resuelven al expandirlo (el resto pasa a la copia). */
const ATRIBUTOS_DE_USO: ReadonlySet<string> = new Set<string>(["x", "y", "width", "height", "href", "transform"]);

/** Atributos de `<symbol>` que no son de presentación. */
const ATRIBUTOS_DE_SIMBOLO: ReadonlySet<string> = new Set<string>([
  "id",
  "viewBox",
  "preserveAspectRatio",
  "x",
  "y",
  "width",
  "height",
  "refX",
  "refY",
]);

/** Profundidad máxima de `<use>` anidados (evita ciclos). */
const PROFUNDIDAD_MAXIMA: number = 16;

// ── Reglas puras ─────────────────────────────────────────────────

/** Id de una referencia interna `#id`; `null` si apunta a otro archivo o está vacía. */
export function idDeReferencia(href: string | null): string | null {
  if (!href || !href.startsWith("#") || href.length < 2) {
    return null;
  }
  return href.slice(1);
}

/** Transformación de la copia: la del `<use>` seguida del desplazamiento `x`, `y`. */
export function transformDeUso(x: number, y: number, transform: string | null): string | null {
  const partes: string[] = [];
  if (transform && transform.trim().length > 0) {
    partes.push(transform.trim());
  }
  if ((Number.isFinite(x) && x !== 0) || (Number.isFinite(y) && y !== 0)) {
    partes.push(`translate(${Number.isFinite(x) ? x : 0} ${Number.isFinite(y) ? y : 0})`);
  }
  return partes.length > 0 ? partes.join(" ") : null;
}

/** Si un atributo es un dato del editor que el SVG nativo no lleva. */
export function esAtributoPropio(nombre: string, espacio: string | null, valor: string): boolean {
  if (espacio !== null && ESPACIOS_PROPIOS.has(espacio)) {
    return true;
  }
  if (espacio === ESPACIO_XMLNS && ESPACIOS_PROPIOS.has(valor)) {
    return true;
  }
  return ATRIBUTOS_PROPIOS.has(nombre);
}

// ── Sobre el DOM ─────────────────────────────────────────────────

function referenciaDe(uso: Element): string | null {
  return idDeReferencia(uso.getAttribute("href") ?? uso.getAttributeNS(ESPACIO_XLINK, "href"));
}

function numero(elemento: Element, atributo: string): number {
  return parseFloat(elemento.getAttribute(atributo) ?? "0");
}

/** Copia los atributos de `origen` a `destino` salvo los de `excluidos`. */
function copiarAtributos(origen: Element, destino: Element, excluidos: ReadonlySet<string>): void {
  for (const atributo of Array.from(origen.attributes)) {
    if (!excluidos.has(atributo.localName) && atributo.namespaceURI !== ESPACIO_XMLNS) {
      destino.setAttributeNS(atributo.namespaceURI, atributo.name, atributo.value);
    }
  }
}

function moverHijos(origen: Element, destino: Element): void {
  for (const hijo of Array.from(origen.childNodes)) {
    destino.appendChild(hijo.cloneNode(true));
  }
}

/** Copia de un `<symbol>`: un `<svg>` anidado si tiene `viewBox`, si no un `<g>`. */
function copiaDeSimbolo(simbolo: Element, uso: Element): Element {
  const documento: Document = simbolo.ownerDocument;
  const viewBox: string | null = simbolo.getAttribute("viewBox");
  const copia: Element = documento.createElementNS(ESPACIO_SVG, viewBox ? "svg" : "g");
  if (viewBox) {
    copia.setAttribute("viewBox", viewBox);
    const ajuste: string | null = simbolo.getAttribute("preserveAspectRatio");
    if (ajuste) {
      copia.setAttribute("preserveAspectRatio", ajuste);
    }
    copia.setAttribute("width", uso.getAttribute("width") ?? simbolo.getAttribute("width") ?? "100%");
    copia.setAttribute("height", uso.getAttribute("height") ?? simbolo.getAttribute("height") ?? "100%");
    copia.setAttribute("overflow", "hidden");
  }
  copiarAtributos(simbolo, copia, ATRIBUTOS_DE_SIMBOLO);
  moverHijos(simbolo, copia);
  return copia;
}

/** Copia del elemento referenciado, sin su id (sería un id repetido). */
function copiaDeReferencia(referido: Element, uso: Element): Element {
  if (referido.localName === "symbol") {
    return copiaDeSimbolo(referido, uso);
  }
  const copia: Element = referido.cloneNode(true) as Element;
  copia.removeAttribute("id");
  if (referido.localName === "svg") {
    for (const lado of ["width", "height"]) {
      const valor: string | null = uso.getAttribute(lado);
      if (valor) {
        copia.setAttribute(lado, valor);
      }
    }
  }
  return copia;
}

/** Sustituye un `<use>` por un `<g>` con su transformación, sus estilos y la copia. */
function expandirUso(raiz: Element, uso: Element): void {
  const id: string | null = referenciaDe(uso);
  if (id === null) {
    return;
  }
  const referido: Element | null = raiz.querySelector(`[id="${CSS.escape(id)}"]`);
  if (!referido || referido.contains(uso)) {
    uso.parentNode?.removeChild(uso);
    return;
  }
  const grupo: Element = uso.ownerDocument.createElementNS(ESPACIO_SVG, "g");
  copiarAtributos(uso, grupo, ATRIBUTOS_DE_USO);
  const transform: string | null = transformDeUso(numero(uso, "x"), numero(uso, "y"), uso.getAttribute("transform"));
  if (transform) {
    grupo.setAttribute("transform", transform);
  }
  grupo.appendChild(copiaDeReferencia(referido, uso));
  uso.parentNode?.replaceChild(grupo, uso);
}

/** Expande los `<use>` internos, también los que aparecen dentro de las copias. */
function expandirUsos(raiz: Element): void {
  for (let vuelta: number = 0; vuelta < PROFUNDIDAD_MAXIMA; vuelta += 1) {
    const usos: Element[] = Array.from(raiz.getElementsByTagNameNS(ESPACIO_SVG, "use")).filter(
      (uso: Element) => referenciaDe(uso) !== null,
    );
    if (usos.length === 0) {
      break;
    }
    usos.forEach((uso: Element) => expandirUso(raiz, uso));
  }
  Array.from(raiz.getElementsByTagNameNS(ESPACIO_SVG, "use"))
    .filter((uso: Element) => referenciaDe(uso) !== null)
    .forEach((uso: Element) => uso.parentNode?.removeChild(uso));
  Array.from(raiz.getElementsByTagNameNS(ESPACIO_SVG, "symbol")).forEach((simbolo: Element) =>
    simbolo.parentNode?.removeChild(simbolo),
  );
}

/** Quita las mesas, los elementos y atributos `mwt:*` y las marcas `data-*` del editor. */
function quitarDatosDelEditor(raiz: Element): void {
  const elementos: Element[] = [raiz, ...Array.from(raiz.getElementsByTagName("*"))];
  for (const elemento of elementos) {
    const sobra: boolean =
      esMetadatosMesas(elemento) || (elemento.namespaceURI !== null && ESPACIOS_PROPIOS.has(elemento.namespaceURI));
    if (sobra && elemento !== raiz) {
      elemento.parentNode?.removeChild(elemento);
      continue;
    }
    for (const atributo of Array.from(elemento.attributes)) {
      if (esAtributoPropio(atributo.name, atributo.namespaceURI, atributo.value)) {
        elemento.removeAttributeNode(atributo);
      }
    }
  }
}

/** Texto del SVG nativo (solo en el navegador). */
export function svgNativo(texto: string): string {
  const { raiz }: SvgLeido = leerSvg(texto);
  expandirUsos(raiz);
  quitarDatosDelEditor(raiz);
  return limpiarSvg(new XMLSerializer().serializeToString(raiz), { decimales: null, compactar: false });
}
