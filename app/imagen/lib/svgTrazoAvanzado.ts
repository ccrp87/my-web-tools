import { asegurarDefs, elementoPorId, idDeReferencia, idLibre, leerPropiedad, quitarSiHuerfano } from "./svgDefiniciones";
import { ESPACIO_SVG, fijarEstilo } from "./svgEdicion";
import { numeroCorto } from "./svgLimpieza";

/** Trazo discontinuo, extremos, esquinas y flechas. */

export type TipoDiscontinuo = "continuo" | "guiones" | "puntos" | "guionPunto";

export const TIPOS_DISCONTINUO: readonly { tipo: TipoDiscontinuo; nombre: string }[] = [
  { tipo: "continuo", nombre: "Continuo" },
  { tipo: "guiones", nombre: "Guiones" },
  { tipo: "puntos", nombre: "Puntos" },
  { tipo: "guionPunto", nombre: "Guion y punto" },
];

export type ExtremoTrazo = "butt" | "round" | "square";
export type UnionTrazo = "miter" | "round" | "bevel";

/** Elementos con principio y final, donde tienen sentido las flechas. */
export const ADMITEN_FLECHAS: ReadonlySet<string> = new Set<string>(["line", "path", "polyline"]);

/** Atributo que marca las flechas creadas por el editor (llevan el color en el valor). */
const ATRIBUTO_FLECHA: string = "data-flecha";

function numero(valor: number): string {
  return numeroCorto(valor, 2);
}

/** `stroke-dasharray` del tipo para el grosor dado; `null` es continuo. */
export function patronDiscontinuo(tipo: TipoDiscontinuo, grosor: number): string | null {
  const base: number = grosor > 0 ? grosor : 1;
  switch (tipo) {
    case "guiones":
      return `${numero(base * 3)} ${numero(base * 2)}`;
    case "puntos":
      return `0 ${numero(base * 2)}`;
    case "guionPunto":
      return `${numero(base * 4)} ${numero(base * 2)} 0 ${numero(base * 2)}`;
    default:
      return null;
  }
}

/** `6px, 4px` → `6 4`; `none` o vacío → `null`. */
export function normalizarPatron(valor: string | null): string | null {
  if (valor === null) {
    return null;
  }
  const numeros: number[] = valor
    .split(/[\s,]+/)
    .map((parte: string) => parseFloat(parte))
    .filter((parte: number) => Number.isFinite(parte));
  return numeros.length === 0 || numeros.every((parte: number) => parte === 0) ? null : numeros.map(numero).join(" ");
}

/** Qué tipo de los conocidos es el patrón (para el desplegable); si no encaja, «personalizado». */
export function tipoDiscontinuo(valor: string | null, grosor: number): TipoDiscontinuo | "personalizado" {
  const patron: string | null = normalizarPatron(valor);
  const encontrado = TIPOS_DISCONTINUO.find(({ tipo }) => patronDiscontinuo(tipo, grosor) === patron);
  return encontrado ? encontrado.tipo : "personalizado";
}

// ── En el navegador ──────────────────────────────────────────────

/** Flecha (punta triangular) del color dado; se reutiliza si ya existe. */
function flechaDeColor(raiz: Element, color: string): string {
  const existente: Element | undefined = Array.from(raiz.ownerDocument.getElementsByTagName("marker")).find(
    (marcador: Element) => marcador.getAttribute(ATRIBUTO_FLECHA) === color && marcador.hasAttribute("id"),
  );
  if (existente) {
    return existente.getAttribute("id") ?? "";
  }
  const documento: Document = raiz.ownerDocument;
  const id: string = idLibre(raiz, "flecha");
  const marcador: Element = documento.createElementNS(ESPACIO_SVG, "marker");
  Object.entries({
    id,
    [ATRIBUTO_FLECHA]: color,
    viewBox: "0 0 10 10",
    refX: "8",
    refY: "5",
    markerWidth: "4",
    markerHeight: "4",
    markerUnits: "strokeWidth",
    orient: "auto-start-reverse",
  }).forEach(([nombre, valor]: [string, string]) => marcador.setAttribute(nombre, valor));
  const punta: Element = documento.createElementNS(ESPACIO_SVG, "path");
  punta.setAttribute("d", "M0 0 10 5 0 10z");
  punta.setAttribute("fill", color);
  marcador.appendChild(punta);
  asegurarDefs(raiz).appendChild(marcador);
  return id;
}

/** ¿Tiene el elemento flecha (o cualquier marcador) en ese extremo? */
export function tieneMarcador(elemento: Element, propiedad: "marker-start" | "marker-end"): boolean {
  return idDeReferencia(leerPropiedad(elemento, propiedad)) !== null;
}

/** ¿Usa el elemento alguna flecha creada por el editor? */
export function tieneFlechasDelEditor(raiz: Element, elemento: Element): boolean {
  return (["marker-start", "marker-end"] as const).some((propiedad) => {
    const id: string | null = idDeReferencia(leerPropiedad(elemento, propiedad));
    return id !== null && elementoPorId(raiz, id)?.hasAttribute(ATRIBUTO_FLECHA) === true;
  });
}

/** Tras cambiar el color del trazo, las flechas del editor pasan a ese color. */
export function recolorearFlechas(raiz: Element, elemento: Element, color: string): void {
  if (tieneFlechasDelEditor(raiz, elemento)) {
    fijarFlechas(raiz, elemento, tieneMarcador(elemento, "marker-start"), tieneMarcador(elemento, "marker-end"), color);
  }
}

/**
 * Pone o quita las flechas de inicio y fin con el color del trazo. Las flechas
 * del editor que dejan de usarse se borran de `<defs>`.
 */
export function fijarFlechas(raiz: Element, elemento: Element, inicio: boolean, fin: boolean, color: string): void {
  const anteriores: (string | null)[] = (["marker-start", "marker-end"] as const).map((propiedad) =>
    idDeReferencia(leerPropiedad(elemento, propiedad)),
  );
  const id: string | null = inicio || fin ? flechaDeColor(raiz, color) : null;
  fijarEstilo(raiz, elemento, "marker-start", inicio && id ? `url(#${id})` : null);
  fijarEstilo(raiz, elemento, "marker-end", fin && id ? `url(#${id})` : null);
  for (const anterior of anteriores) {
    if (anterior !== null && elementoPorId(raiz, anterior)?.hasAttribute(ATRIBUTO_FLECHA)) {
      quitarSiHuerfano(raiz, anterior);
    }
  }
}
