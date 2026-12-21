/** Reglas puras de limpieza de SVG (sin DOM). */

/** Atributos geométricos cuyos decimales se pueden redondear sin cambiar el dibujo a simple vista. */
export const ATRIBUTOS_NUMERICOS: ReadonlySet<string> = new Set<string>([
  "d",
  "points",
  "viewBox",
  "transform",
  "x",
  "y",
  "x1",
  "y1",
  "x2",
  "y2",
  "cx",
  "cy",
  "fx",
  "fy",
  "r",
  "rx",
  "ry",
  "dx",
  "dy",
  "width",
  "height",
  "stroke-width",
  "font-size",
]);

/**
 * Inicios de los espacios de nombres de editores (Inkscape, Illustrator, Sketch...)
 * y de metadatos RDF: sus elementos y atributos no afectan al dibujo.
 */
const ESPACIOS_EDITOR: readonly string[] = [
  "http://www.inkscape.org/",
  "http://sodipodi.sourceforge.net/",
  "http://www.bohemiancoding.com/sketch/",
  "http://www.serif.com/",
  "http://ns.adobe.com/",
  "adobe:ns:",
  "http://www.w3.org/1999/02/22-rdf-syntax-ns#",
  "http://creativecommons.org/ns#",
  "http://purl.org/dc/elements/1.1/",
  "https://www.figma.com/",
];

export function esEspacioEditor(uri: string | null): boolean {
  return uri !== null && ESPACIOS_EDITOR.some((inicio: string) => uri.startsWith(inicio));
}

/** Elementos cuyo texto interior importa y no se debe sangrar ni compactar. */
export const ELEMENTOS_CON_TEXTO: ReadonlySet<string> = new Set<string>([
  "text",
  "tspan",
  "textPath",
  "style",
  "script",
  "title",
  "desc",
]);

export const OPCIONES_DECIMALES: readonly number[] = [1, 2, 3];

const PATRON_DECIMAL: RegExp = /-?(?:\d+\.\d*|\.\d+)(?:e[-+]?\d+)?/gi;

/** Número con como mucho `decimales` decimales y sin ceros ni "0" inicial sobrantes. */
export function numeroCorto(valor: number, decimales: number): string {
  const redondeado: number = Number(valor.toFixed(decimales));
  // "0.5" → ".5" y "-0.5" → "-.5": SVG lo admite y ocupa menos.
  return Object.is(redondeado, -0) ? "0" : String(redondeado).replace(/^(-?)0\./, "$1.");
}

/**
 * Redondea los números con decimales de un valor (p. ej. el `d` de un path).
 * Añade un espacio si al quitar el punto dos números quedarían pegados
 * ("1.5.5" → "2 .5" y no "2.5").
 */
export function redondearNumeros(valor: string, decimales: number): string {
  return valor.replace(PATRON_DECIMAL, (numero: string, indice: number, original: string): string => {
    const resultado: string = numeroCorto(Number(numero), decimales);
    const siguiente: string = original.charAt(indice + numero.length);
    return siguiente === "." && !resultado.includes(".") ? `${resultado} ` : resultado;
  });
}

/** `true` si el atributo es un manejador de eventos (`onload`, `onclick`...). */
export function esAtributoEvento(nombre: string): boolean {
  return /^on/i.test(nombre);
}

/** `true` si el valor es un enlace que ejecutaría código. */
export function esEnlaceScript(valor: string): boolean {
  return /^\s*javascript:/i.test(valor);
}

/** Peso en bytes del texto codificado en UTF-8. */
export function bytesDeTexto(texto: string): number {
  return new TextEncoder().encode(texto).length;
}
