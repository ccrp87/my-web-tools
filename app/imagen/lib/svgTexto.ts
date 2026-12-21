import { asegurarDefs } from "./svgDefiniciones";
import { ATRIBUTO_FUENTE, ESPACIO_SVG } from "./svgEdicion";

/** Texto en varias líneas, familias tipográficas y fuentes de Google incrustadas. */

export interface FuenteDisponible {
  /** Familia tal como se escribe en `font-family` (sin la genérica de reserva). */
  familia: string;
  nombre: string;
  /** Familia genérica de reserva. */
  generica: string;
  /** Pesos que se incrustan desde Google Fonts; sin él, es una fuente del sistema. */
  google?: readonly number[];
}

export type AlineacionTexto = "start" | "middle" | "end";

export const ALINEACIONES_TEXTO: readonly AlineacionTexto[] = ["start", "middle", "end"];

export const FUENTES: readonly FuenteDisponible[] = [
  { familia: "sans-serif", nombre: "Sans serif", generica: "" },
  { familia: "serif", nombre: "Serif", generica: "" },
  { familia: "monospace", nombre: "Monoespaciada", generica: "" },
  { familia: "cursive", nombre: "Cursiva", generica: "" },
  { familia: "Arial", nombre: "Arial", generica: "sans-serif" },
  { familia: "Verdana", nombre: "Verdana", generica: "sans-serif" },
  { familia: "Georgia", nombre: "Georgia", generica: "serif" },
  { familia: "Times New Roman", nombre: "Times New Roman", generica: "serif" },
  { familia: "Courier New", nombre: "Courier New", generica: "monospace" },
  { familia: "Impact", nombre: "Impact", generica: "sans-serif" },
  { familia: "Roboto", nombre: "Roboto", generica: "sans-serif", google: [400, 700] },
  { familia: "Open Sans", nombre: "Open Sans", generica: "sans-serif", google: [400, 700] },
  { familia: "Montserrat", nombre: "Montserrat", generica: "sans-serif", google: [400, 700] },
  { familia: "Lato", nombre: "Lato", generica: "sans-serif", google: [400, 700] },
  { familia: "Oswald", nombre: "Oswald", generica: "sans-serif", google: [400, 700] },
  { familia: "Bebas Neue", nombre: "Bebas Neue", generica: "sans-serif", google: [400] },
  { familia: "Playfair Display", nombre: "Playfair Display", generica: "serif", google: [400, 700] },
  { familia: "Merriweather", nombre: "Merriweather", generica: "serif", google: [400, 700] },
  { familia: "Pacifico", nombre: "Pacifico", generica: "cursive", google: [400] },
  { familia: "Lobster", nombre: "Lobster", generica: "cursive", google: [400] },
];

/** Interlineado de las líneas nuevas, en `em`. */
const INTERLINEADO: string = "1.2em";

/** Valor de `font-family` para la fuente: con comillas si hace falta y con su genérica. */
export function valorFamilia(fuente: FuenteDisponible): string {
  const nombre: string = /\s/.test(fuente.familia) ? `'${fuente.familia}'` : fuente.familia;
  return fuente.generica ? `${nombre}, ${fuente.generica}` : nombre;
}

/** Primera familia de un `font-family`, sin comillas. */
export function familiaPrincipal(valor: string): string {
  return (valor.split(",")[0] ?? "").trim().replace(/^["']|["']$/g, "");
}

export function fuenteDe(valor: string): FuenteDisponible | null {
  const principal: string = familiaPrincipal(valor).toLowerCase();
  return FUENTES.find((fuente: FuenteDisponible) => fuente.familia.toLowerCase() === principal) ?? null;
}

/** Bloques `@font-face` del subconjunto latino (o todos si la hoja no los marca). */
export function bloquesLatinos(css: string): string[] {
  const marcados: string[] = Array.from(css.matchAll(/\/\*\s*([\w-]+)\s*\*\/\s*(@font-face\s*\{[^}]*\})/g))
    .filter((coincidencia: RegExpMatchArray) => coincidencia[1] === "latin")
    .map((coincidencia: RegExpMatchArray) => coincidencia[2]);
  return marcados.length > 0 ? marcados : Array.from(css.matchAll(/@font-face\s*\{[^}]*\}/g), (c: RegExpMatchArray) => c[0]);
}

export function urlHojaGoogle(fuente: FuenteDisponible): string {
  const familia: string = fuente.familia.replace(/ /g, "+");
  return `https://fonts.googleapis.com/css2?family=${familia}:wght@${(fuente.google ?? [400]).join(";")}&display=swap`;
}

// ── En el navegador ──────────────────────────────────────────────

function aDataUrl(blob: Blob): Promise<string> {
  return new Promise<string>((resolver: (valor: string) => void, rechazar: (error: unknown) => void): void => {
    const lector: FileReader = new FileReader();
    lector.onload = (): void => resolver(String(lector.result));
    lector.onerror = (): void => rechazar(lector.error);
    lector.readAsDataURL(blob);
  });
}

/**
 * Descarga la fuente de Google Fonts y devuelve sus `@font-face` con los
 * archivos dentro (data URL), para que el SVG se vea igual en cualquier sitio.
 */
export async function cssIncrustadoGoogle(fuente: FuenteDisponible): Promise<string> {
  const respuesta: Response = await fetch(urlHojaGoogle(fuente));
  if (!respuesta.ok) {
    throw new Error(`No se pudo descargar la fuente ${fuente.nombre}.`);
  }
  const bloques: string[] = bloquesLatinos(await respuesta.text());
  const incrustados: string[] = await Promise.all(
    bloques.map(async (bloque: string): Promise<string> => {
      const url: string | undefined = bloque.match(/url\(([^)]+)\)/)?.[1]?.replace(/["']/g, "");
      if (!url) {
        return bloque;
      }
      const archivo: Response = await fetch(url);
      if (!archivo.ok) {
        throw new Error(`No se pudo descargar la fuente ${fuente.nombre}.`);
      }
      return bloque.replace(/url\([^)]+\)/, `url(${await aDataUrl(await archivo.blob())})`);
    }),
  );
  return incrustados.join("\n");
}

/** Guarda los `@font-face` de la familia en `<defs>` (sustituye los anteriores de la misma). */
export function incrustarFuente(raiz: Element, familia: string, css: string): void {
  const existente: Element | undefined = Array.from(raiz.ownerDocument.getElementsByTagName("style")).find(
    (estilo: Element) => estilo.getAttribute(ATRIBUTO_FUENTE) === familia,
  );
  const estilo: Element = existente ?? raiz.ownerDocument.createElementNS(ESPACIO_SVG, "style");
  estilo.setAttribute(ATRIBUTO_FUENTE, familia);
  estilo.textContent = css;
  if (!existente) {
    asegurarDefs(raiz).appendChild(estilo);
  }
}

/** Atributo de los `<style>` de la página que copian las fuentes del dibujo. */
const ATRIBUTO_FUENTE_PAGINA: string = "data-fuente-svg";

/**
 * Las reglas `@font-face` dentro de un shadow DOM no cargan la fuente: se copian
 * a la cabeza de la página para que el lienzo la dibuje.
 */
export function registrarFuentesEnPagina(raiz: Element): void {
  for (const estilo of Array.from(raiz.getElementsByTagName("style"))) {
    const familia: string | null = estilo.getAttribute(ATRIBUTO_FUENTE);
    const css: string = estilo.textContent ?? "";
    if (!familia || css === "") {
      continue;
    }
    const existente: Element | undefined = Array.from(document.head.querySelectorAll(`style[${ATRIBUTO_FUENTE_PAGINA}]`)).find(
      (copia: Element) => copia.getAttribute(ATRIBUTO_FUENTE_PAGINA) === familia,
    );
    if (existente?.textContent === css) {
      continue;
    }
    const copia: Element = existente ?? document.createElement("style");
    copia.setAttribute(ATRIBUTO_FUENTE_PAGINA, familia);
    copia.textContent = css;
    if (!existente) {
      document.head.appendChild(copia);
    }
  }
}

function esLineaSimple(hijo: Element): boolean {
  return hijo.localName === "tspan" && hijo.children.length === 0;
}

/**
 * Contenido de un `<text>` como líneas separadas por saltos: texto suelto, o
 * `<tspan>` simples (uno por línea). `null` si tiene otra estructura.
 */
export function leerLineas(elemento: Element): string | null {
  if (elemento.localName !== "text") {
    return null;
  }
  const hijos: Element[] = Array.from(elemento.children);
  if (hijos.length === 0) {
    return elemento.textContent ?? "";
  }
  const sueltos: boolean = Array.from(elemento.childNodes).some(
    (nodo: ChildNode) => nodo.nodeType === 3 && (nodo.textContent ?? "").trim() !== "",
  );
  return !sueltos && hijos.every(esLineaSimple) ? hijos.map((hijo: Element) => hijo.textContent ?? "").join("\n") : null;
}

/** Escribe las líneas: una sola como texto, varias como `<tspan>` alineados a la `x` del texto. */
export function fijarLineas(elemento: Element, contenido: string): void {
  const lineas: string[] = contenido.split(/\r?\n/);
  if (lineas.length <= 1) {
    elemento.textContent = contenido;
    return;
  }
  const x: string = (elemento.getAttribute("x") ?? "0").trim().split(/[\s,]+/)[0] || "0";
  elemento.textContent = "";
  lineas.forEach((linea: string, indice: number) => {
    const tspan: Element = elemento.ownerDocument.createElementNS(ESPACIO_SVG, "tspan");
    tspan.setAttribute("x", x);
    if (indice > 0) {
      tspan.setAttribute("dy", INTERLINEADO);
    }
    // Una línea vacía necesita contenido para ocupar su altura.
    tspan.textContent = linea === "" ? " " : linea;
    elemento.appendChild(tspan);
  });
}
