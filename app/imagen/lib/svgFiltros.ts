import { asegurarDefs, estaReferenciado, idDeReferencia, idLibre, leerPropiedad } from "./svgDefiniciones";
import { ESPACIO_SVG, fijarEstilo } from "./svgEdicion";

/**
 * Efectos de un elemento: desenfoque y sombra paralela, hechos con un
 * `<filter>` propio en `<defs>` (`feGaussianBlur` y `feDropShadow`).
 * La parte pura traduce efectos ⇄ primitivas; la otra toca el DOM.
 */

export interface Sombra {
  dx: number;
  dy: number;
  desenfoque: number;
  color: string;
  opacidad: number;
}

export interface Efectos {
  /** Desviación del desenfoque gaussiano; 0 es sin desenfoque. */
  desenfoque: number;
  sombra: Sombra | null;
}

/** Efectos de un elemento tal como los ve el panel. */
export interface EfectosElemento {
  efectos: Efectos;
  /** El filtro es del archivo y tiene primitivas que el editor no sabe editar. */
  ajeno: boolean;
}

/** Una primitiva de filtro como datos: etiqueta y atributos. */
export interface Primitiva {
  etiqueta: "feGaussianBlur" | "feDropShadow";
  atributos: Readonly<Record<string, string>>;
}

export const SIN_EFECTOS: Efectos = { desenfoque: 0, sombra: null };

export const SOMBRA_INICIAL: Sombra = { dx: 4, dy: 4, desenfoque: 4, color: "#000000", opacidad: 0.5 };

const RESULTADO_DESENFOQUE: string = "desenfocado";

function numero(valor: string | undefined, porDefecto: number): number {
  const leido: number = parseFloat(valor ?? "");
  return Number.isFinite(leido) ? leido : porDefecto;
}

function noNegativo(valor: number): number {
  return Number.isFinite(valor) ? Math.max(0, valor) : 0;
}

/** Efectos con valores válidos (desenfoques ≥ 0, opacidad 0…1). */
export function normalizarEfectos(efectos: Efectos): Efectos {
  const { sombra } = efectos;
  return {
    desenfoque: noNegativo(efectos.desenfoque),
    sombra: sombra
      ? {
          dx: Number.isFinite(sombra.dx) ? sombra.dx : 0,
          dy: Number.isFinite(sombra.dy) ? sombra.dy : 0,
          desenfoque: noNegativo(sombra.desenfoque),
          color: sombra.color,
          opacidad: Math.min(1, noNegativo(sombra.opacidad)),
        }
      : null,
  };
}

export function sinEfectos(efectos: Efectos): boolean {
  return efectos.desenfoque <= 0 && efectos.sombra === null;
}

/** Primitivas del filtro: primero el desenfoque y, sobre su resultado, la sombra. */
export function primitivasDeEfectos(efectos: Efectos): Primitiva[] {
  const { desenfoque, sombra } = normalizarEfectos(efectos);
  const primitivas: Primitiva[] = [];
  if (desenfoque > 0) {
    primitivas.push({
      etiqueta: "feGaussianBlur",
      atributos: sombra
        ? { in: "SourceGraphic", stdDeviation: String(desenfoque), result: RESULTADO_DESENFOQUE }
        : { stdDeviation: String(desenfoque) },
    });
  }
  if (sombra) {
    primitivas.push({
      etiqueta: "feDropShadow",
      atributos: {
        ...(desenfoque > 0 ? { in: RESULTADO_DESENFOQUE } : {}),
        dx: String(sombra.dx),
        dy: String(sombra.dy),
        stdDeviation: String(sombra.desenfoque),
        "flood-color": sombra.color,
        "flood-opacity": String(sombra.opacidad),
      },
    });
  }
  return primitivas;
}

/** Efectos de una lista de primitivas; `null` si hay alguna que no es de las nuestras. */
export function efectosDePrimitivas(primitivas: readonly { etiqueta: string; atributos: Readonly<Record<string, string>> }[]): Efectos | null {
  let efectos: Efectos = SIN_EFECTOS;
  for (const { etiqueta, atributos } of primitivas) {
    if (etiqueta === "feGaussianBlur" && efectos.desenfoque === 0 && efectos.sombra === null) {
      efectos = { ...efectos, desenfoque: noNegativo(numero(atributos.stdDeviation, 0)) };
    } else if (etiqueta === "feDropShadow" && efectos.sombra === null) {
      efectos = {
        ...efectos,
        sombra: {
          dx: numero(atributos.dx, 2),
          dy: numero(atributos.dy, 2),
          desenfoque: noNegativo(numero(atributos.stdDeviation, 2)),
          color: atributos["flood-color"] ?? "#000000",
          opacidad: Math.min(1, noNegativo(numero(atributos["flood-opacity"], 1))),
        },
      };
    } else {
      return null;
    }
  }
  return efectos;
}

/** Filtro al que apunta el elemento, buscado dentro de `ambito` (sirve también en un shadow DOM). */
function filtroDe(ambito: ParentNode, elemento: Element): Element | null {
  const id: string | null = idDeReferencia(leerPropiedad(elemento, "filter"));
  return id === null
    ? null
    : (Array.from(ambito.querySelectorAll("filter")).find((filtro: Element) => filtro.getAttribute("id") === id) ?? null);
}

function primitivasDe(filtro: Element): Primitiva[] {
  return Array.from(filtro.children).map((hijo: Element) => ({
    etiqueta: hijo.localName as Primitiva["etiqueta"],
    atributos: Object.fromEntries(Array.from(hijo.attributes).map((atributo: Attr) => [atributo.name, atributo.value])),
  }));
}

/** Efectos del elemento (sin filtro, sin efectos). `ambito` es el documento o el shadow root. */
export function leerEfectos(ambito: ParentNode, elemento: Element): EfectosElemento {
  const valor: string | null = leerPropiedad(elemento, "filter");
  if (valor === null || valor.trim() === "none") {
    return { efectos: SIN_EFECTOS, ajeno: false };
  }
  const filtro: Element | null = filtroDe(ambito, elemento);
  const efectos: Efectos | null = filtro ? efectosDePrimitivas(primitivasDe(filtro)) : null;
  return efectos ? { efectos, ajeno: false } : { efectos: SIN_EFECTOS, ajeno: true };
}

/**
 * Aplica los efectos al elemento. Reescribe su filtro si solo lo usa él; si no,
 * crea uno nuevo. Sin efectos, quita la referencia y el filtro huérfano.
 */
export function escribirEfectos(raiz: Element, elemento: Element, efectos: Efectos): void {
  const anterior: Element | null = filtroDe(raiz, elemento);
  const idAnterior: string | null = anterior?.getAttribute("id") ?? null;
  fijarEstilo(raiz, elemento, "filter", null);
  const compartido: boolean = idAnterior !== null && estaReferenciado(raiz, idAnterior);
  if (sinEfectos(normalizarEfectos(efectos))) {
    if (anterior && !compartido) {
      anterior.remove();
    }
    return;
  }
  let filtro: Element;
  if (anterior && !compartido) {
    filtro = anterior;
    filtro.replaceChildren();
  } else {
    filtro = raiz.ownerDocument.createElementNS(ESPACIO_SVG, "filter");
    filtro.setAttribute("id", idLibre(raiz, "efecto"));
    asegurarDefs(raiz).appendChild(filtro);
  }
  // Región amplia: la región por defecto (−10 %…120 %) corta sombras y desenfoques grandes.
  filtro.setAttribute("x", "-50%");
  filtro.setAttribute("y", "-50%");
  filtro.setAttribute("width", "200%");
  filtro.setAttribute("height", "200%");
  filtro.setAttribute("color-interpolation-filters", "sRGB");
  for (const { etiqueta, atributos } of primitivasDeEfectos(efectos)) {
    const primitiva: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, etiqueta);
    Object.entries(atributos).forEach(([nombre, valor]: [string, string]) => primitiva.setAttribute(nombre, valor));
    filtro.appendChild(primitiva);
  }
  fijarEstilo(raiz, elemento, "filter", `url(#${filtro.getAttribute("id") ?? ""})`);
}
