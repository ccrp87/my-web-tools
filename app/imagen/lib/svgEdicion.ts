import { leerSvg } from "./svgDocumento";
import { fijarPropiedadEstilo, leerPropiedadEstilo } from "./svgEstilo";
import { esAtributoEvento, esEnlaceScript, numeroCorto } from "./svgLimpieza";
import { formatearTransform, multiplicar, parsearTransform } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";
import { compararRutas, partesRuta, RUTA_RAIZ, unirRuta } from "./svgRutas";
import {
  anclasDeTrazado,
  formatearPuntos,
  formatearTrazado,
  parsearPuntos,
  parsearTrazado,
  trazadoDeElipse,
  trazadoDePuntos,
  trazadoDeRectangulo,
} from "./svgTrazado";
import type { Comando } from "./svgTrazado";

/** Edición estructurada del SVG con DOMParser: solo funciona en el navegador. */

export const ESPACIO_SVG: string = "http://www.w3.org/2000/svg";
/** Ruta del elemento en el texto original; solo existe en la copia que se dibuja. */
export const ATRIBUTO_RUTA: string = "data-ruta";
/** Marca de capa bloqueada (no se puede pulsar en el lienzo). «Limpiar» la quita. */
export const ATRIBUTO_BLOQUEO: string = "data-bloqueado";
/** Alias que el usuario pone a una capa. Se conserva al limpiar. */
export const ATRIBUTO_ALIAS: string = "data-alias";
/** Longitud máxima de un alias de capa. */
export const LONGITUD_MAXIMA_ALIAS: number = 60;
/** Marca de los `<style>` con fuentes incrustadas por el editor (no son hojas de estilo del autor). */
export const ATRIBUTO_FUENTE: string = "data-fuente";

/** Elementos que se dibujan y aparecen en la lista de capas. */
const ELEMENTOS_GRAFICOS: ReadonlySet<string> = new Set<string>([
  "g",
  "a",
  "svg",
  "switch",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "image",
  "use",
  "foreignObject",
]);

/** Contenedores cuyos hijos también son capas. */
const CONTENEDORES: ReadonlySet<string> = new Set<string>(["g", "a", "svg", "switch"]);

/** Elementos que nunca se insertan en la página al dibujar el SVG en línea. */
const ELEMENTOS_PELIGROSOS: ReadonlySet<string> = new Set<string>([
  "script",
  "iframe",
  "frame",
  "embed",
  "object",
  "meta",
  "link",
  "base",
  "form",
]);

/** Propiedades que heredan los hijos: al aplicarlas a un grupo se quitan de dentro. */
const PROPIEDADES_HEREDABLES: ReadonlySet<string> = new Set<string>([
  "fill",
  "stroke",
  "stroke-width",
  "font-size",
  "font-family",
  "font-weight",
  "font-style",
  "text-anchor",
]);

const DECIMALES_GEOMETRIA: number = 3;

const ATRIBUTOS_GEOMETRIA: readonly string[] = ["x", "y", "width", "height", "rx", "ry", "cx", "cy", "r", "x1", "y1", "x2", "y2", "points"];

export interface Capa {
  ruta: string;
  etiqueta: string;
  /** id, etiqueta de Inkscape o el texto de un `<text>`. */
  nombre: string;
  /** Alias puesto por el usuario; vacío si no tiene. */
  alias: string;
  profundidad: number;
  oculta: boolean;
  bloqueada: boolean;
  /** Grupo (u otro contenedor) con capas dentro: se puede plegar en la lista. */
  contenedor: boolean;
}

export type DireccionCapa = "subir" | "bajar";

function hijos(elemento: Element): Element[] {
  return Array.from(elemento.children);
}

export function serializar(raiz: Element): string {
  return new XMLSerializer().serializeToString(raiz.ownerDocument);
}

export function elementoEnRuta(raiz: Element, ruta: string): Element | null {
  let actual: Element | undefined = raiz;
  for (const indice of partesRuta(ruta)) {
    actual = actual ? hijos(actual)[indice] : undefined;
  }
  return actual ?? null;
}

export function rutaDe(raiz: Element, elemento: Element): string {
  const partes: number[] = [];
  let actual: Element = elemento;
  while (actual !== raiz && actual.parentElement) {
    partes.unshift(hijos(actual.parentElement).indexOf(actual));
    actual = actual.parentElement;
  }
  return unirRuta(partes);
}

/** Lee el texto, aplica el cambio y devuelve el texto nuevo con lo que devuelva el cambio. */
export function modificarSvg<T>(texto: string, cambio: (raiz: Element) => T): { texto: string; resultado: T } {
  const { raiz } = leerSvg(texto);
  const resultado: T = cambio(raiz);
  return { texto: serializar(raiz), resultado };
}

/** Atajo para cambiar un solo elemento. Si la ruta no existe devuelve el texto sin cambios. */
export function modificarElemento(texto: string, ruta: string, cambio: (elemento: Element, raiz: Element) => void): string {
  return modificarSvg(texto, (raiz: Element): void => {
    const elemento: Element | null = elementoEnRuta(raiz, ruta);
    if (elemento) {
      cambio(elemento, raiz);
    }
  }).texto;
}

function marcarRutas(elemento: Element, ruta: string): void {
  elemento.setAttribute(ATRIBUTO_RUTA, ruta);
  hijos(elemento).forEach((hijo: Element, indice: number) =>
    marcarRutas(hijo, ruta === RUTA_RAIZ ? String(indice) : `${ruta}/${indice}`),
  );
}

function sanear(elemento: Element): void {
  for (const hijo of hijos(elemento)) {
    if (ELEMENTOS_PELIGROSOS.has(hijo.localName.toLowerCase())) {
      hijo.remove();
    } else {
      sanear(hijo);
    }
  }
  for (const atributo of Array.from(elemento.attributes)) {
    const animaEnlace: boolean =
      (elemento.localName === "set" || elemento.localName === "animate") && /href$/i.test(elemento.getAttribute("attributeName") ?? "");
    if (esAtributoEvento(atributo.name) || esEnlaceScript(atributo.value) || animaEnlace) {
      elemento.removeAttributeNode(atributo);
    }
  }
  if (elemento.localName === "a") {
    // Los enlaces no deben navegar al pulsar en el lienzo.
    elemento.removeAttribute("href");
    elemento.removeAttributeNS("http://www.w3.org/1999/xlink", "href");
  }
}

/**
 * Copia del SVG para dibujarla en línea en la página: cada elemento lleva su ruta
 * en `data-ruta` y se quitan scripts, eventos, enlaces y elementos HTML peligrosos.
 */
export function prepararVista(texto: string): { raiz: Element; ancho: number; alto: number } {
  const { raiz, intrinseco } = leerSvg(texto);
  marcarRutas(raiz, RUTA_RAIZ);
  sanear(raiz);
  if (!raiz.hasAttribute("viewBox")) {
    raiz.setAttribute("viewBox", `0 0 ${intrinseco.ancho} ${intrinseco.alto}`);
  }
  return { raiz, ancho: intrinseco.ancho, alto: intrinseco.alto };
}

export function esGrafico(elemento: Element): boolean {
  return ELEMENTOS_GRAFICOS.has(elemento.localName);
}

function estaOculta(elemento: Element): boolean {
  return elemento.getAttribute("display") === "none" || leerPropiedadEstilo(elemento.getAttribute("style"), "display") === "none";
}

function nombreDe(elemento: Element): string {
  const etiquetaInkscape: string | null = Array.from(elemento.attributes).find(
    (atributo: Attr) => atributo.localName === "label",
  )?.value ?? null;
  const nombre: string | null = elemento.getAttribute("id") ?? etiquetaInkscape;
  if (nombre) {
    return nombre;
  }
  return elemento.localName === "text" ? (elemento.textContent ?? "").trim().slice(0, 30) : "";
}

/** Capas en el orden de un editor de diseño: lo que se dibuja encima, primero. */
export function listarCapas(raiz: Element): Capa[] {
  const capas: Capa[] = [];
  const recorrer = (padre: Element, rutaPadre: string, profundidad: number): void => {
    const lista: Element[] = hijos(padre);
    for (let indice: number = lista.length - 1; indice >= 0; indice -= 1) {
      const elemento: Element = lista[indice];
      if (!esGrafico(elemento)) {
        continue;
      }
      const ruta: string = rutaPadre === RUTA_RAIZ ? String(indice) : `${rutaPadre}/${indice}`;
      capas.push({
        ruta,
        etiqueta: elemento.localName,
        nombre: nombreDe(elemento),
        alias: elemento.getAttribute(ATRIBUTO_ALIAS) ?? "",
        profundidad,
        oculta: estaOculta(elemento),
        bloqueada: elemento.getAttribute(ATRIBUTO_BLOQUEO) === "true",
        contenedor: CONTENEDORES.has(elemento.localName) && hijos(elemento).some(esGrafico),
      });
      if (CONTENEDORES.has(elemento.localName)) {
        recorrer(elemento, ruta, profundidad + 1);
      }
    }
  };
  recorrer(raiz, RUTA_RAIZ, 0);
  return capas;
}

export function alternarVisible(elemento: Element): void {
  if (estaOculta(elemento)) {
    elemento.removeAttribute("display");
    escribirEstilo(elemento, "display", null);
  } else {
    elemento.setAttribute("display", "none");
  }
}

export function alternarBloqueo(elemento: Element): void {
  if (elemento.getAttribute(ATRIBUTO_BLOQUEO) === "true") {
    elemento.removeAttribute(ATRIBUTO_BLOQUEO);
  } else {
    elemento.setAttribute(ATRIBUTO_BLOQUEO, "true");
  }
}

/** Alias sin espacios sobrantes ni saltos de línea, recortado a la longitud máxima. */
export function normalizarAlias(alias: string): string {
  return alias.replace(/\s+/g, " ").trim().slice(0, LONGITUD_MAXIMA_ALIAS).trim();
}

/** Pone el alias de la capa, o lo quita si queda vacío. */
export function fijarAlias(elemento: Element, alias: string): void {
  const limpio: string = normalizarAlias(alias);
  if (limpio === "") {
    elemento.removeAttribute(ATRIBUTO_ALIAS);
  } else {
    elemento.setAttribute(ATRIBUTO_ALIAS, limpio);
  }
}

/** Sube (se dibuja más arriba) o baja el elemento entre sus hermanos y devuelve su nueva ruta. */
export function moverCapa(raiz: Element, elemento: Element, direccion: DireccionCapa): string {
  const padre: Element | null = elemento.parentElement;
  if (padre) {
    const hermanos: Element[] = hijos(padre);
    const indice: number = hermanos.indexOf(elemento);
    let destino: number = indice;
    do {
      destino += direccion === "subir" ? 1 : -1;
    } while (destino >= 0 && destino < hermanos.length && !esGrafico(hermanos[destino]));
    const vecino: Element | undefined = hermanos[destino];
    if (vecino) {
      padre.insertBefore(elemento, direccion === "subir" ? vecino.nextSibling : vecino);
    }
  }
  return rutaDe(raiz, elemento);
}

export type OrdenCapa = DireccionCapa | "frente" | "fondo";

/** Lleva el elemento encima (frente) o debajo (fondo) de todos sus hermanos gráficos. */
function llevarAlExtremo(elemento: Element, orden: "frente" | "fondo"): void {
  const padre: Element | null = elemento.parentElement;
  const graficos: Element[] = padre ? hijos(padre).filter((hermano: Element) => esGrafico(hermano) && hermano !== elemento) : [];
  if (graficos.length === 0) {
    return;
  }
  if (orden === "frente") {
    graficos[graficos.length - 1].after(elemento);
  } else {
    graficos[0].before(elemento);
  }
}

/**
 * Cambia el orden de apilado de varios elementos sin alterar su orden relativo
 * y devuelve sus nuevas rutas.
 */
export function ordenarCapas(raiz: Element, elementos: readonly Element[], orden: OrdenCapa): string[] {
  // Al subir o llevar al frente se empieza por el de más arriba; al bajar, por el de más abajo.
  const secuencia: Element[] = orden === "subir" || orden === "fondo" ? [...elementos].reverse() : [...elementos];
  for (const elemento of secuencia) {
    if (orden === "subir" || orden === "bajar") {
      moverCapa(raiz, elemento, orden);
    } else {
      llevarAlExtremo(elemento, orden);
    }
  }
  return elementos.map((elemento: Element) => rutaDe(raiz, elemento));
}

/** Duplica el elemento justo encima del original (sin repetir ids) y devuelve la ruta de la copia. */
export function duplicar(raiz: Element, elemento: Element): string {
  const copia: Element = elemento.cloneNode(true) as Element;
  [copia, ...Array.from(copia.querySelectorAll("[id]"))].forEach((nodo: Element) => nodo.removeAttribute("id"));
  elemento.after(copia);
  return rutaDe(raiz, copia);
}

/** Elementos de las rutas en el orden del documento (las rutas que no existen se ignoran). */
export function elementosEnRutas(raiz: Element, rutas: readonly string[]): Element[] {
  return [...rutas]
    .sort(compararRutas)
    .map((ruta: string) => elementoEnRuta(raiz, ruta))
    .filter((elemento: Element | null): elemento is Element => elemento !== null);
}

/** Duplica varios elementos (cada copia encima de su original) y devuelve las rutas de las copias. */
export function duplicarVarios(raiz: Element, elementos: readonly Element[]): string[] {
  const copias: Element[] = elementos.map((elemento: Element) => {
    const copia: Element = elemento.cloneNode(true) as Element;
    [copia, ...Array.from(copia.querySelectorAll("[id]"))].forEach((nodo: Element) => nodo.removeAttribute("id"));
    elemento.after(copia);
    return copia;
  });
  return copias.map((copia: Element) => rutaDe(raiz, copia));
}

/**
 * Mete los elementos (hermanos) en un `<g>` nuevo, en el sitio del que se dibuja más
 * arriba, y devuelve la ruta del grupo.
 */
export function agrupar(raiz: Element, elementos: readonly Element[]): string {
  const padre: Element | null = elementos[0]?.parentElement ?? null;
  if (!padre || elementos.some((elemento: Element) => elemento.parentElement !== padre)) {
    throw new Error("Solo se pueden agrupar elementos del mismo nivel.");
  }
  const ordenados: Element[] = hijos(padre).filter((hijo: Element) => elementos.includes(hijo));
  const grupo: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, "g");
  ordenados[ordenados.length - 1].after(grupo);
  ordenados.forEach((elemento: Element) => grupo.appendChild(elemento));
  return rutaDe(raiz, grupo);
}

/** Atributos de un grupo que no se pueden repartir entre sus hijos sin cambiar el dibujo. */
const ATRIBUTOS_SIN_DESAGRUPAR: readonly string[] = ["clip-path", "mask", "filter"];

/** Elementos de un grupo que no tienen sentido fuera de él. */
const DESCRIPTIVOS: ReadonlySet<string> = new Set<string>(["title", "desc", "metadata"]);

function valorPropiedad(elemento: Element, propiedad: string): string | null {
  return leerPropiedadEstilo(elemento.getAttribute("style"), propiedad) ?? elemento.getAttribute(propiedad);
}

/**
 * Saca los hijos del grupo a su sitio, pasándoles el `transform`, la opacidad y las
 * propiedades heredables del grupo, y devuelve las rutas de los hijos gráficos.
 * Un elemento que no es un `<g>` se deja como está.
 */
export function desagrupar(raiz: Element, grupo: Element): string[] {
  if (grupo.localName !== "g") {
    return [rutaDe(raiz, grupo)];
  }
  if (ATRIBUTOS_SIN_DESAGRUPAR.some((atributo: string) => valorPropiedad(grupo, atributo) !== null)) {
    throw new Error("No se puede desagrupar un grupo con recorte, máscara o filtro.");
  }
  const transform: Matriz = leerTransform(grupo);
  const opacidad: number = Number(valorPropiedad(grupo, "opacity") ?? "1");
  const heredadas: [string, string][] = [...PROPIEDADES_HEREDABLES]
    .map((propiedad: string): [string, string | null] => [propiedad, valorPropiedad(grupo, propiedad)])
    .filter((par: [string, string | null]): par is [string, string] => par[1] !== null);
  const contenido: Element[] = hijos(grupo).filter((hijo: Element) => !DESCRIPTIVOS.has(hijo.localName));
  const graficos: Element[] = contenido.filter(esGrafico);
  for (const hijo of graficos) {
    fijarTransform(hijo, multiplicar(transform, leerTransform(hijo)));
    for (const [propiedad, valor] of heredadas) {
      if (valorPropiedad(hijo, propiedad) === null) {
        hijo.setAttribute(propiedad, valor);
      }
    }
    if (Number.isFinite(opacidad) && opacidad < 1) {
      const propia: number = Number(valorPropiedad(hijo, "opacity") ?? "1");
      escribirEstilo(hijo, "opacity", null);
      hijo.setAttribute("opacity", numeroCorto((Number.isFinite(propia) ? propia : 1) * opacidad, 3));
    }
  }
  grupo.replaceWith(...contenido);
  return graficos.map((hijo: Element) => rutaDe(raiz, hijo));
}

/** Añade un elemento al final de la raíz (encima de todo) y devuelve su ruta. */
export function crearElemento(raiz: Element, etiqueta: string, atributos: Readonly<Record<string, string>>, contenido?: string): string {
  const elemento: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, etiqueta);
  Object.entries(atributos).forEach(([nombre, valor]: [string, string]) => elemento.setAttribute(nombre, valor));
  if (contenido !== undefined) {
    elemento.textContent = contenido;
  }
  raiz.appendChild(elemento);
  return rutaDe(raiz, elemento);
}

export function leerTransform(elemento: Element): Matriz {
  return parsearTransform(elemento.getAttribute("transform"));
}

export function fijarTransform(elemento: Element, matriz: Matriz): void {
  const valor: string = formatearTransform(matriz);
  if (valor === "") {
    elemento.removeAttribute("transform");
  } else {
    elemento.setAttribute("transform", valor);
  }
}

function escribirEstilo(elemento: Element, propiedad: string, valor: string | null): void {
  const estilo: string = fijarPropiedadEstilo(elemento.getAttribute("style"), propiedad, valor);
  if (estilo === "") {
    elemento.removeAttribute("style");
  } else {
    elemento.setAttribute("style", estilo);
  }
}

/** Propiedades CSS que no son atributos de presentación SVG: solo funcionan en `style`. */
const SOLO_EN_ESTILO: ReadonlySet<string> = new Set<string>(["mix-blend-mode", "isolation"]);

/**
 * Cambia una propiedad de presentación. Va al `style` en línea si ya estaba ahí o si el
 * documento tiene hojas `<style>` (que pisarían un atributo); si no, como atributo.
 * En un grupo, las propiedades heredables se quitan de los hijos para que la hereden.
 */
export function fijarEstilo(raiz: Element, elemento: Element, propiedad: string, valor: string | null): void {
  const enEstilo: boolean =
    SOLO_EN_ESTILO.has(propiedad) ||
    leerPropiedadEstilo(elemento.getAttribute("style"), propiedad) !== null ||
    Array.from(raiz.getElementsByTagName("style")).some((estilo: Element) => !estilo.hasAttribute(ATRIBUTO_FUENTE));
  if (enEstilo && valor !== null) {
    elemento.removeAttribute(propiedad);
    escribirEstilo(elemento, propiedad, valor);
  } else {
    escribirEstilo(elemento, propiedad, null);
    if (valor === null) {
      elemento.removeAttribute(propiedad);
    } else {
      elemento.setAttribute(propiedad, valor);
    }
  }
  if (PROPIEDADES_HEREDABLES.has(propiedad) && CONTENEDORES.has(elemento.localName)) {
    for (const descendiente of Array.from(elemento.getElementsByTagName("*"))) {
      descendiente.removeAttribute(propiedad);
      escribirEstilo(descendiente, propiedad, null);
    }
  }
}

/** `true` si el texto del elemento se puede editar como una sola cadena (sin `<tspan>`...). */
export function tieneTextoSimple(elemento: Element): boolean {
  return elemento.localName === "text" && elemento.children.length === 0;
}

export function fijarContenidoTexto(elemento: Element, contenido: string): void {
  if (tieneTextoSimple(elemento)) {
    elemento.textContent = contenido;
  }
}

/** Elementos cuyos nodos se pueden editar directamente. */
export function editableEnNodos(elemento: Element): boolean {
  return ["path", "line", "polyline", "polygon"].includes(elemento.localName);
}

/** Formas que se pueden convertir en `<path>` para editar sus nodos. */
export function convertibleEnTrazado(elemento: Element): boolean {
  return ["rect", "circle", "ellipse", "line", "polyline", "polygon"].includes(elemento.localName);
}

function numero(elemento: Element, atributo: string): number {
  const valor: number = parseFloat(elemento.getAttribute(atributo) ?? "");
  return Number.isFinite(valor) ? valor : 0;
}

/** Radio de esquina de un rect: si falta uno se usa el otro ("auto"). */
function radiosRect(elemento: Element): { rx: number; ry: number } {
  const rx: number = parseFloat(elemento.getAttribute("rx") ?? "");
  const ry: number = parseFloat(elemento.getAttribute("ry") ?? "");
  const x: number = Number.isFinite(rx) ? rx : Number.isFinite(ry) ? ry : 0;
  const y: number = Number.isFinite(ry) ? ry : x;
  return { rx: x, ry: y };
}

/** Geometría del elemento como trazado, o `null` si no es una forma conocida. */
export function leerGeometria(elemento: Element): Comando[] | null {
  switch (elemento.localName) {
    case "path":
      return parsearTrazado(elemento.getAttribute("d"));
    case "line":
      return trazadoDePuntos(
        [
          { x: numero(elemento, "x1"), y: numero(elemento, "y1") },
          { x: numero(elemento, "x2"), y: numero(elemento, "y2") },
        ],
        false,
      );
    case "polyline":
    case "polygon":
      return trazadoDePuntos(parsearPuntos(elemento.getAttribute("points")), elemento.localName === "polygon");
    case "rect":
      return trazadoDeRectangulo({
        x: numero(elemento, "x"),
        y: numero(elemento, "y"),
        ancho: numero(elemento, "width"),
        alto: numero(elemento, "height"),
        ...radiosRect(elemento),
      });
    case "circle":
      return trazadoDeElipse(numero(elemento, "cx"), numero(elemento, "cy"), numero(elemento, "r"), numero(elemento, "r"));
    case "ellipse":
      return trazadoDeElipse(numero(elemento, "cx"), numero(elemento, "cy"), numero(elemento, "rx"), numero(elemento, "ry"));
    default:
      return null;
  }
}

/** Escribe la geometría editada en un path, línea o polilínea. Si queda sin segmentos, lo quita. */
export function escribirGeometria(elemento: Element, comandos: readonly Comando[]): void {
  const anclas: Punto[] = anclasDeTrazado(comandos);
  if (anclas.length < 2) {
    elemento.remove();
    return;
  }
  switch (elemento.localName) {
    case "path":
      elemento.setAttribute("d", formatearTrazado(comandos));
      break;
    case "line": {
      const [inicio, fin] = anclas;
      if (inicio && fin) {
        const valores: Record<string, number> = { x1: inicio.x, y1: inicio.y, x2: fin.x, y2: fin.y };
        Object.entries(valores).forEach(([nombre, valor]: [string, number]) =>
          elemento.setAttribute(nombre, numeroCorto(valor, DECIMALES_GEOMETRIA)),
        );
      }
      break;
    }
    case "polyline":
    case "polygon":
      elemento.setAttribute("points", formatearPuntos(anclas));
      break;
    default:
      break;
  }
}

/** Sustituye la forma por un `<path>` equivalente con los mismos atributos de estilo. */
export function convertirEnTrazado(raiz: Element, elemento: Element): string {
  const comandos: Comando[] | null = leerGeometria(elemento);
  if (comandos === null || elemento.localName === "path") {
    return rutaDe(raiz, elemento);
  }
  const trazado: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, "path");
  for (const atributo of Array.from(elemento.attributes)) {
    if (!ATRIBUTOS_GEOMETRIA.includes(atributo.name)) {
      trazado.setAttributeNS(atributo.namespaceURI, atributo.name, atributo.value);
    }
  }
  trazado.setAttribute("d", formatearTrazado(comandos));
  elemento.replaceWith(trazado);
  return rutaDe(raiz, trazado);
}
