import { ESPACIO_SVG } from "./svgEdicion";
import { leerPropiedadEstilo } from "./svgEstilo";

/** Utilidades para el bloque `<defs>` (degradados, flechas, fuentes...). Solo en el navegador. */

/** Id de una referencia `url(#id)` o `url("#id")`; `null` si el valor no es una referencia local. */
export function idDeReferencia(valor: string | null): string | null {
  const coincidencia: RegExpMatchArray | null = valor?.match(/^\s*url\(\s*["']?#([^"')]+)["']?\s*\)/i) ?? null;
  return coincidencia ? coincidencia[1] : null;
}

/** El `<defs>` del primer nivel; si no hay, se crea al final (así no cambian las rutas de las capas). */
export function asegurarDefs(raiz: Element): Element {
  const existente: Element | undefined = Array.from(raiz.children).find((hijo: Element) => hijo.localName === "defs");
  if (existente) {
    return existente;
  }
  const defs: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, "defs");
  raiz.appendChild(defs);
  return defs;
}

/** Primer id `base-N` que no existe en el documento. */
export function idLibre(raiz: Element, base: string): string {
  const usados: Set<string> = new Set<string>(
    Array.from(raiz.ownerDocument.querySelectorAll("[id]")).map((elemento: Element) => elemento.getAttribute("id") ?? ""),
  );
  let indice: number = 1;
  while (usados.has(`${base}-${indice}`)) {
    indice += 1;
  }
  return `${base}-${indice}`;
}

export function elementoPorId(raiz: Element, id: string): Element | null {
  return Array.from(raiz.ownerDocument.querySelectorAll("[id]")).find((elemento: Element) => elemento.getAttribute("id") === id) ?? null;
}

/** Valor de una propiedad de presentación del elemento (primero `style`, luego el atributo). */
export function leerPropiedad(elemento: Element, propiedad: string): string | null {
  return leerPropiedadEstilo(elemento.getAttribute("style"), propiedad) ?? elemento.getAttribute(propiedad);
}

/** ¿Algún elemento sigue usando `#id` (en atributos o en `<style>`)? */
export function estaReferenciado(raiz: Element, id: string): boolean {
  const patron: RegExp = new RegExp(`url\\(\\s*["']?#${id.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}["']?\\s*\\)|^#${id}$`);
  for (const elemento of Array.from(raiz.ownerDocument.getElementsByTagName("*"))) {
    if (elemento.localName === "style" && patron.test(elemento.textContent ?? "")) {
      return true;
    }
    for (const atributo of Array.from(elemento.attributes)) {
      if (atributo.name !== "id" && patron.test(atributo.value)) {
        return true;
      }
    }
  }
  return false;
}

/** Quita la definición `id` si ya nadie la usa. */
export function quitarSiHuerfano(raiz: Element, id: string | null): void {
  if (id === null) {
    return;
  }
  const definicion: Element | null = elementoPorId(raiz, id);
  if (definicion && !estaReferenciado(raiz, id)) {
    definicion.remove();
  }
}
