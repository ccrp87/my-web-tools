import { TIPO_SVG } from "./svg";
import { leerSvg } from "./svgDocumento";
import { elementosEnRutas, ESPACIO_SVG, esGrafico, fijarTransform, leerTransform, modificarSvg, rutaDe } from "./svgEdicion";
import { esAtributoEvento } from "./svgLimpieza";
import { IDENTIDAD, multiplicar, traslacion } from "./svgMatriz";
import type { Matriz } from "./svgMatriz";

/**
 * Copiar y pegar elementos como código SVG (sirve entre lienzos, pestañas y otras
 * aplicaciones). Usa DOMParser: solo funciona en el navegador.
 */

/** Marca del SVG que genera «Copiar»: sus elementos se pegan sueltos, no como un grupo. */
const ATRIBUTO_PORTAPAPELES: string = "data-editor-svg";

/** Referencias a otros elementos: `url(#id)` y `href="#id"`. */
const PATRON_URL: RegExp = /url\(\s*['"]?#([^'")\s]+)['"]?\s*\)/g;

export interface Pegado {
  texto: string;
  rutas: string[];
}

function todos(elemento: Element): Element[] {
  return [elemento, ...Array.from(elemento.getElementsByTagName("*"))];
}

/** Ids a los que se refiere el elemento o alguno de sus descendientes. */
function referencias(elemento: Element): Set<string> {
  const ids: Set<string> = new Set<string>();
  for (const nodo of todos(elemento)) {
    for (const atributo of Array.from(nodo.attributes)) {
      if (atributo.localName === "href" && atributo.value.startsWith("#")) {
        ids.add(atributo.value.slice(1));
      }
      for (const coincidencia of atributo.value.matchAll(PATRON_URL)) {
        ids.add(coincidencia[1]);
      }
    }
  }
  return ids;
}

function marcado(elemento: Element): string {
  return new XMLSerializer().serializeToString(elemento);
}

function porId(raiz: Element, id: string): Element | null {
  return todos(raiz).find((nodo: Element) => nodo.getAttribute("id") === id) ?? null;
}

/** Matriz acumulada de los `transform` de los antepasados (sin contar la raíz). */
function transformAntepasados(raiz: Element, elemento: Element): Matriz {
  let matriz: Matriz = IDENTIDAD;
  for (let padre: Element | null = elemento.parentElement; padre && padre !== raiz; padre = padre.parentElement) {
    matriz = multiplicar(leerTransform(padre), matriz);
  }
  return matriz;
}

/**
 * Código SVG con los elementos de las rutas, en su posición de pantalla (con los
 * `transform` de sus grupos) y con las definiciones (degradados...) que usan.
 * `null` si ninguna ruta existe.
 */
export function copiarElementos(texto: string, rutas: readonly string[]): string | null {
  const { raiz } = leerSvg(texto);
  const elementos: Element[] = elementosEnRutas(raiz, rutas);
  if (elementos.length === 0) {
    return null;
  }
  const destino: Document = document.implementation.createDocument(ESPACIO_SVG, "svg", null);
  const salida: Element = destino.documentElement;
  salida.setAttribute(ATRIBUTO_PORTAPAPELES, "1");
  const viewBox: string | null = raiz.getAttribute("viewBox");
  if (viewBox) {
    salida.setAttribute("viewBox", viewBox);
  }
  // Definiciones usadas (y las que estas usan a su vez), salvo las que ya van dentro.
  const pendientes: string[] = elementos.flatMap((elemento: Element) => [...referencias(elemento)]);
  const definiciones: Element[] = [];
  const vistas: Set<string> = new Set<string>();
  while (pendientes.length > 0) {
    const id: string = pendientes.pop() as string;
    const definicion: Element | null = vistas.has(id) ? null : porId(raiz, id);
    vistas.add(id);
    if (definicion && !elementos.some((elemento: Element) => elemento.contains(definicion))) {
      definiciones.push(definicion);
      pendientes.push(...referencias(definicion));
    }
  }
  if (definiciones.length > 0) {
    const defs: Element = destino.createElementNS(ESPACIO_SVG, "defs");
    definiciones.forEach((definicion: Element) => defs.appendChild(destino.importNode(definicion, true)));
    salida.appendChild(defs);
  }
  for (const elemento of elementos) {
    const copia: Element = destino.importNode(elemento, true);
    fijarTransform(copia, multiplicar(transformAntepasados(raiz, elemento), leerTransform(elemento)));
    salida.appendChild(copia);
  }
  return new XMLSerializer().serializeToString(salida);
}

function leerPortapapeles(contenido: string): Element | null {
  if (!contenido.trimStart().startsWith("<")) {
    return null;
  }
  const documento: Document = new DOMParser().parseFromString(contenido, TIPO_SVG);
  const raiz: Element = documento.documentElement;
  return documento.getElementsByTagName("parsererror").length > 0 || raiz.localName !== "svg" ? null : raiz;
}

/** Quita scripts y atributos de eventos de lo que se pega. */
function quitarScripts(elemento: Element): void {
  for (const nodo of todos(elemento)) {
    if (nodo.localName === "script") {
      nodo.remove();
      continue;
    }
    for (const atributo of Array.from(nodo.attributes)) {
      if (esAtributoEvento(atributo.name)) {
        nodo.removeAttributeNode(atributo);
      }
    }
  }
}

function idLibre(base: string, usados: ReadonlySet<string>): string {
  let indice: number = 2;
  while (usados.has(`${base}-${indice}`)) {
    indice += 1;
  }
  return `${base}-${indice}`;
}

/** Cambia las referencias `url(#viejo)` y `href="#viejo"` según `renombres`. */
function renombrarReferencias(elemento: Element, renombres: ReadonlyMap<string, string>): void {
  for (const nodo of todos(elemento)) {
    for (const atributo of Array.from(nodo.attributes)) {
      let valor: string = atributo.value.replace(PATRON_URL, (original: string, id: string) =>
        renombres.has(id) ? `url(#${renombres.get(id)})` : original,
      );
      if (atributo.localName === "href" && valor.startsWith("#") && renombres.has(valor.slice(1))) {
        valor = `#${renombres.get(valor.slice(1))}`;
      }
      if (valor !== atributo.value) {
        atributo.value = valor;
      }
    }
  }
}

/**
 * Pega el código SVG del portapapeles encima de todo, movido `desplazamiento` unidades
 * en diagonal. Lo copiado en este editor se pega elemento a elemento; un SVG de fuera,
 * como un grupo. Las definiciones que choquen con un id distinto se renombran.
 * `null` si el portapapeles no tiene un SVG.
 */
export function pegarEnSvg(texto: string, contenido: string, desplazamiento: number): Pegado | null {
  const origen: Element | null = leerPortapapeles(contenido);
  if (!origen) {
    return null;
  }
  quitarScripts(origen);
  const propio: boolean = origen.hasAttribute(ATRIBUTO_PORTAPAPELES);
  const { texto: nuevo, resultado } = modificarSvg(texto, (raiz: Element): string[] => {
    const documento: Document = raiz.ownerDocument;
    const usados: Set<string> = new Set<string>(
      todos(raiz)
        .map((nodo: Element) => nodo.getAttribute("id"))
        .filter((id: string | null): id is string => id !== null),
    );
    const renombres: Map<string, string> = new Map<string, string>();
    const definiciones: Element[] = [];
    for (const defs of Array.from(origen.children).filter((hijo: Element) => hijo.localName === "defs")) {
      for (const definicion of Array.from(defs.children)) {
        const id: string | null = definicion.getAttribute("id");
        const existente: Element | null = id ? porId(raiz, id) : null;
        if (id && existente) {
          // La misma definición ya está (pegar en el mismo dibujo): se reutiliza.
          if (marcado(existente) === marcado(definicion)) {
            continue;
          }
          const libre: string = idLibre(id, usados);
          usados.add(libre);
          renombres.set(id, libre);
          definicion.setAttribute("id", libre);
        }
        definiciones.push(definicion);
      }
    }
    const graficos: Element[] = Array.from(origen.children).filter(esGrafico);
    const estilos: Element[] = Array.from(origen.children).filter((hijo: Element) => hijo.localName === "style");
    [...definiciones, ...graficos, ...estilos].forEach((nodo: Element) => renombrarReferencias(nodo, renombres));
    if (definiciones.length > 0) {
      let defs: Element | null = Array.from(raiz.children).find((hijo: Element) => hijo.localName === "defs") ?? null;
      if (!defs) {
        defs = documento.createElementNS(ESPACIO_SVG, "defs");
        raiz.insertBefore(defs, raiz.firstChild);
      }
      for (const definicion of definiciones) {
        defs.appendChild(documento.importNode(definicion, true));
      }
    }
    const pegados: Element[] = (propio ? graficos : [origen]).map((nodo: Element): Element => {
      if (propio) {
        return documento.importNode(nodo, true);
      }
      // Un SVG de fuera entra como un grupo con sus elementos (y sus estilos).
      const grupo: Element = documento.createElementNS(ESPACIO_SVG, "g");
      [...estilos, ...graficos].forEach((hijo: Element) => grupo.appendChild(documento.importNode(hijo, true)));
      return grupo;
    });
    const validos: Element[] = pegados.filter((pegado: Element) => pegado.children.length > 0 || esGrafico(pegado));
    for (const pegado of validos) {
      // Los ids repetidos se quitan, como al duplicar.
      for (const nodo of todos(pegado)) {
        const id: string | null = nodo.getAttribute("id");
        if (id && usados.has(id)) {
          nodo.removeAttribute("id");
        } else if (id) {
          usados.add(id);
        }
      }
      fijarTransform(pegado, multiplicar(traslacion(desplazamiento, desplazamiento), leerTransform(pegado)));
      raiz.appendChild(pegado);
    }
    return validos.map((pegado: Element) => rutaDe(raiz, pegado));
  });
  return resultado.length > 0 ? { texto: nuevo, rutas: resultado } : null;
}
