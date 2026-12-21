import { asegurarDefs, elementoPorId, idDeReferencia, idLibre } from "./svgDefiniciones";
import { ESPACIO_SVG } from "./svgEdicion";
import { hexDeColor } from "./svgEstilo";

/** Degradados lineales y radiales de relleno o trazo. */

export type TipoDegradado = "lineal" | "radial";

export interface ParadaDegradado {
  /** Posición de 0 a 1. */
  posicion: number;
  /** Color en `#rrggbb`. */
  color: string;
  /** Opacidad de 0 a 1. */
  opacidad: number;
}

export interface Degradado {
  id: string;
  tipo: TipoDegradado;
  /** Dirección del lineal en grados (0: de izquierda a derecha, 90: de arriba abajo). */
  angulo: number;
  paradas: ParadaDegradado[];
}

export interface Extremos {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const ETIQUETA_DEGRADADO: Readonly<Record<TipoDegradado, string>> = {
  lineal: "linearGradient",
  radial: "radialGradient",
};

const DECIMALES: number = 10000;
const COLOR_FINAL_INICIAL: string = "#ffffff";
/** Saltos de `href` que se siguen para leer paradas heredadas (degradados de Inkscape). */
const MAXIMO_SALTOS: number = 4;

function redondear(valor: number): number {
  return Math.round(valor * DECIMALES) / DECIMALES;
}

function limitar(valor: number): number {
  return Math.min(1, Math.max(0, valor));
}

/** Extremos del lineal en unidades de la caja del objeto (0..1) para que recorra toda la caja. */
export function extremosDeAngulo(angulo: number): Extremos {
  const radianes: number = (angulo * Math.PI) / 180;
  const dx: number = Math.cos(radianes);
  const dy: number = Math.sin(radianes);
  const escala: number = 0.5 / Math.max(Math.abs(dx), Math.abs(dy));
  return {
    x1: redondear(0.5 - dx * escala),
    y1: redondear(0.5 - dy * escala),
    x2: redondear(0.5 + dx * escala),
    y2: redondear(0.5 + dy * escala),
  };
}

/** Ángulo (0 a 360, con un decimal) del vector de un degradado lineal. */
export function anguloDeExtremos({ x1, y1, x2, y2 }: Extremos): number {
  if (x1 === x2 && y1 === y2) {
    return 0;
  }
  const grados: number = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
  return Math.round((((grados % 360) + 360) % 360) * 10) / 10;
}

/** Coordenada de degradado: `50%` → 0.5; `0.3` → 0.3; vacía → `porDefecto`. */
export function fraccion(valor: string | null, porDefecto: number): number {
  if (valor === null || valor.trim() === "") {
    return porDefecto;
  }
  const numero: number = parseFloat(valor);
  if (!Number.isFinite(numero)) {
    return porDefecto;
  }
  return valor.trim().endsWith("%") ? numero / 100 : numero;
}

function canales(hex: string): [number, number, number] {
  const limpio: string = hex.replace("#", "");
  return [0, 2, 4].map((inicio: number) => parseInt(limpio.slice(inicio, inicio + 2), 16) || 0) as [number, number, number];
}

function hexDeCanales(valores: readonly number[]): string {
  return `#${valores.map((valor: number) => Math.round(valor).toString(16).padStart(2, "0")).join("")}`;
}

export function interpolarColor(desde: string, hasta: string, t: number): string {
  const a: [number, number, number] = canales(desde);
  const b: [number, number, number] = canales(hasta);
  return hexDeCanales(a.map((valor: number, indice: number) => valor + (b[indice] - valor) * limitar(t)));
}

export function ordenarParadas(paradas: readonly ParadaDegradado[]): ParadaDegradado[] {
  return [...paradas].sort((a: ParadaDegradado, b: ParadaDegradado) => a.posicion - b.posicion);
}

/** Color y opacidad que tiene el degradado en `posicion` (para añadir una parada sin cambiar el aspecto). */
export function paradaEn(paradas: readonly ParadaDegradado[], posicion: number): ParadaDegradado {
  const ordenadas: ParadaDegradado[] = ordenarParadas(paradas);
  const destino: number = limitar(posicion);
  const despues: number = ordenadas.findIndex((parada: ParadaDegradado) => parada.posicion >= destino);
  if (ordenadas.length === 0) {
    return { posicion: destino, color: "#000000", opacidad: 1 };
  }
  if (despues <= 0) {
    return { ...ordenadas[despues === 0 ? 0 : ordenadas.length - 1], posicion: destino };
  }
  const a: ParadaDegradado = ordenadas[despues - 1];
  const b: ParadaDegradado = ordenadas[despues];
  const t: number = b.posicion === a.posicion ? 0 : (destino - a.posicion) / (b.posicion - a.posicion);
  return {
    posicion: redondear(destino),
    color: interpolarColor(a.color, b.color, t),
    opacidad: redondear(a.opacidad + (b.opacidad - a.opacidad) * t),
  };
}

/** Paradas de un degradado nuevo: del color actual a blanco. */
export function paradasIniciales(color: string | null): ParadaDegradado[] {
  return [
    { posicion: 0, color: color ?? "#000000", opacidad: 1 },
    { posicion: 1, color: COLOR_FINAL_INICIAL, opacidad: 1 },
  ];
}

/** CSS para ver las paradas en una barra horizontal. */
export function cssDeParadas(paradas: readonly ParadaDegradado[]): string {
  const partes: string[] = ordenarParadas(paradas).map((parada: ParadaDegradado) => {
    const [r, g, b] = canales(parada.color);
    return `rgba(${r}, ${g}, ${b}, ${parada.opacidad}) ${redondear(parada.posicion * 100)}%`;
  });
  return `linear-gradient(90deg, ${partes.length === 1 ? `${partes[0]}, ${partes[0]}` : partes.join(", ")})`;
}

// ── En el navegador ──────────────────────────────────────────────

function enlaceDe(elemento: Element): string | null {
  return elemento.getAttribute("href") ?? elemento.getAttributeNS("http://www.w3.org/1999/xlink", "href");
}

/** Busca por id en el mismo árbol (el shadow DOM del lienzo o el documento del texto). */
function buscarEnArbol(desde: Element, id: string): Element | null {
  const raiz: Node = desde.getRootNode();
  return raiz instanceof ShadowRoot ? raiz.getElementById(id) : elementoPorId(desde.ownerDocument.documentElement, id);
}

/** Cadena del degradado y los que hereda por `href` (el propio primero). */
function cadena(gradiente: Element): Element[] {
  const resultado: Element[] = [gradiente];
  let actual: Element = gradiente;
  for (let salto: number = 0; salto < MAXIMO_SALTOS; salto += 1) {
    const id: string | null = enlaceDe(actual)?.replace(/^#/, "") ?? null;
    const siguiente: Element | null = id ? buscarEnArbol(actual, id) : null;
    if (!siguiente || resultado.includes(siguiente)) {
      break;
    }
    resultado.push(siguiente);
    actual = siguiente;
  }
  return resultado;
}

function esDegradado(elemento: Element | null): elemento is Element {
  return elemento !== null && (elemento.localName === "linearGradient" || elemento.localName === "radialGradient");
}

/**
 * Degradado que pinta `propiedad` (fill o stroke) del elemento ya dibujado,
 * leído con los estilos calculados; `null` si es un color plano.
 */
export function leerDegradadoVivo(elemento: Element, propiedad: "fill" | "stroke"): Degradado | null {
  const id: string | null = idDeReferencia(getComputedStyle(elemento).getPropertyValue(propiedad));
  const gradiente: Element | null = id ? buscarEnArbol(elemento, id) : null;
  if (!esDegradado(gradiente) || id === null) {
    return null;
  }
  const eslabones: Element[] = cadena(gradiente);
  const conParadas: Element | undefined = eslabones.find((eslabon: Element) =>
    Array.from(eslabon.children).some((hijo: Element) => hijo.localName === "stop"),
  );
  const paradas: ParadaDegradado[] = conParadas
    ? Array.from(conParadas.children)
        .filter((hijo: Element) => hijo.localName === "stop")
        .map((parada: Element): ParadaDegradado => {
          const estilo: CSSStyleDeclaration = getComputedStyle(parada);
          const opacidad: number = parseFloat(estilo.getPropertyValue("stop-opacity"));
          return {
            posicion: redondear(limitar(fraccion(parada.getAttribute("offset"), 0))),
            color: hexDeColor(estilo.getPropertyValue("stop-color")) ?? "#000000",
            opacidad: Number.isFinite(opacidad) ? opacidad : 1,
          };
        })
    : [];
  const atributo = (nombre: string): string | null =>
    eslabones.map((eslabon: Element) => eslabon.getAttribute(nombre)).find((valor: string | null) => valor !== null) ?? null;
  return {
    id,
    tipo: gradiente.localName === "radialGradient" ? "radial" : "lineal",
    angulo: anguloDeExtremos({
      x1: fraccion(atributo("x1"), 0),
      y1: fraccion(atributo("y1"), 0),
      x2: fraccion(atributo("x2"), 1),
      y2: fraccion(atributo("y2"), 0),
    }),
    paradas,
  };
}

function escribirParadas(gradiente: Element, paradas: readonly ParadaDegradado[]): void {
  Array.from(gradiente.children)
    .filter((hijo: Element) => hijo.localName === "stop")
    .forEach((hijo: Element) => hijo.remove());
  for (const parada of ordenarParadas(paradas)) {
    const elemento: Element = gradiente.ownerDocument.createElementNS(ESPACIO_SVG, "stop");
    elemento.setAttribute("offset", String(redondear(parada.posicion)));
    elemento.setAttribute("stop-color", parada.color);
    if (parada.opacidad < 1) {
      elemento.setAttribute("stop-opacity", String(redondear(parada.opacidad)));
    }
    gradiente.appendChild(elemento);
  }
}

/** Dirección del lineal en la caja del objeto (quita unidades y transformaciones anteriores). */
function escribirAngulo(gradiente: Element, angulo: number): void {
  const extremos: Extremos = extremosDeAngulo(angulo);
  gradiente.removeAttribute("gradientUnits");
  gradiente.removeAttribute("gradientTransform");
  (Object.keys(extremos) as (keyof Extremos)[]).forEach((clave: keyof Extremos) =>
    gradiente.setAttribute(clave, String(extremos[clave])),
  );
}

/** Crea un degradado en `<defs>` y devuelve su id. */
export function crearDegradado(raiz: Element, tipo: TipoDegradado, paradas: readonly ParadaDegradado[], angulo: number): string {
  const id: string = idLibre(raiz, "degradado");
  const gradiente: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, ETIQUETA_DEGRADADO[tipo]);
  gradiente.setAttribute("id", id);
  if (tipo === "lineal") {
    escribirAngulo(gradiente, angulo);
  }
  escribirParadas(gradiente, paradas);
  asegurarDefs(raiz).appendChild(gradiente);
  return id;
}

/**
 * Reescribe el degradado `degradado.id`: paradas siempre; la dirección solo si
 * `geometria` (así no se pierden los degradados posicionados de otros editores).
 * Cambiar de tipo sustituye el elemento conservando el id.
 */
export function escribirDegradado(raiz: Element, degradado: Degradado, geometria: boolean): void {
  let gradiente: Element | null = elementoPorId(raiz, degradado.id);
  if (!esDegradado(gradiente)) {
    return;
  }
  if (gradiente.localName !== ETIQUETA_DEGRADADO[degradado.tipo]) {
    const nuevo: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, ETIQUETA_DEGRADADO[degradado.tipo]);
    nuevo.setAttribute("id", degradado.id);
    gradiente.replaceWith(nuevo);
    gradiente = nuevo;
    geometria = true;
  }
  if (geometria && degradado.tipo === "lineal") {
    escribirAngulo(gradiente, degradado.angulo);
  }
  escribirParadas(gradiente, degradado.paradas);
}
