/**
 * Colores de un SVG como texto (sin DOM). Solo se tocan los valores de las
 * propiedades de color, como atributo (`fill="#f00"`) o como CSS (`fill: red`,
 * dentro de `style` o de `<style>`), para no confundir un `href="#fade"` con un color.
 */

export interface ColorSvg {
  /** Identidad del color: `#rrggbb` (o `#rrggbbaa`) si se puede normalizar; si no, el valor en minúsculas. */
  clave: string;
  /** Valor CSS tal como aparece por primera vez, para pintar la muestra. */
  css: string;
  usos: number;
}

const PATRON_PROPIEDAD: RegExp =
  /\b(fill|stroke|stop-color|flood-color|lighting-color|color)(?:(\s*=\s*)(["'])([^"']*)\3|(\s*:\s*)([^;"'}<>]+))/gi;

const PATRON_TOKEN: RegExp = /#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)|\b[a-z]+\b/gi;

/** Palabras que pueden aparecer en un valor de color pero no son colores. */
const NO_COLORES: ReadonlySet<string> = new Set<string>([
  "none",
  "currentcolor",
  "inherit",
  "initial",
  "unset",
  "revert",
  "transparent",
  "url",
  "important",
  "context",
  "fill",
  "stroke",
  "var",
  // `fill` de <animate> y <set>.
  "freeze",
  "remove",
]);

function hex2(valor: number): string {
  return Math.round(Math.min(Math.max(valor, 0), 255)).toString(16).padStart(2, "0");
}

function canal(texto: string): number {
  return texto.endsWith("%") ? (Number.parseFloat(texto) / 100) * 255 : Number.parseFloat(texto);
}

function alfa(texto: string | undefined): number {
  if (texto === undefined) {
    return 1;
  }
  return texto.endsWith("%") ? Number.parseFloat(texto) / 100 : Number.parseFloat(texto);
}

function claveHex(token: string): string | null {
  const digitos: string = token.slice(1).toLowerCase();
  if (![3, 4, 6, 8].includes(digitos.length)) {
    return null;
  }
  const largo: string = digitos.length <= 4 ? digitos.split("").map((c: string) => c + c).join("") : digitos;
  return largo.endsWith("ff") && largo.length === 8 ? `#${largo.slice(0, 6)}` : `#${largo}`;
}

function claveRgb(token: string): string | null {
  const partes: RegExpMatchArray | null = token.match(
    /^rgba?\(\s*([\d.]+%?)[\s,]+([\d.]+%?)[\s,]+([\d.]+%?)(?:[\s,/]+([\d.]+%?))?\s*\)$/i,
  );
  if (!partes) {
    return null;
  }
  const base: string = `#${hex2(canal(partes[1]))}${hex2(canal(partes[2]))}${hex2(canal(partes[3]))}`;
  const a: number = alfa(partes[4]);
  return a >= 1 ? base : `${base}${hex2(a * 255)}`;
}

/** Clave de un token de color, o `null` si el token no es un color. */
export function claveColor(token: string): string | null {
  const minusculas: string = token.toLowerCase();
  if (minusculas.startsWith("#")) {
    return claveHex(minusculas);
  }
  if (minusculas.startsWith("rgb")) {
    return claveRgb(minusculas) ?? minusculas.replace(/\s+/g, "");
  }
  if (minusculas.startsWith("hsl")) {
    return minusculas.replace(/\s+/g, "");
  }
  return NO_COLORES.has(minusculas) ? null : minusculas;
}

/** Recorre cada color del texto; `visitar` devuelve el texto que lo sustituye. */
function recorrerColores(texto: string, visitar: (token: string, clave: string) => string): string {
  const sustituirValor = (valor: string): string =>
    valor.replace(PATRON_TOKEN, (token: string, indice: number): string => {
      // Dentro de "url(#...)" o "var(--...)" no hay colores, solo referencias.
      const anterior: string = valor.slice(0, indice);
      if (/\([^)]*$|-$/.test(anterior)) {
        return token;
      }
      const clave: string | null = claveColor(token);
      return clave === null ? token : visitar(token, clave);
    });

  return texto.replace(
    PATRON_PROPIEDAD,
    (
      completo: string,
      propiedad: string,
      igual: string | undefined,
      comilla: string | undefined,
      valorAtributo: string | undefined,
      dosPuntos: string | undefined,
      valorCss: string | undefined,
    ): string => {
      if (igual !== undefined && comilla !== undefined && valorAtributo !== undefined) {
        return `${propiedad}${igual}${comilla}${sustituirValor(valorAtributo)}${comilla}`;
      }
      if (dosPuntos !== undefined && valorCss !== undefined) {
        return `${propiedad}${dosPuntos}${sustituirValor(valorCss)}`;
      }
      return completo;
    },
  );
}

/** Colores distintos del SVG, del más usado al menos usado. */
export function extraerColores(texto: string): ColorSvg[] {
  const colores: Map<string, ColorSvg> = new Map<string, ColorSvg>();
  recorrerColores(texto, (token: string, clave: string): string => {
    const existente: ColorSvg | undefined = colores.get(clave);
    if (existente) {
      existente.usos += 1;
    } else {
      colores.set(clave, { clave, css: token, usos: 1 });
    }
    return token;
  });
  return [...colores.values()].sort((a: ColorSvg, b: ColorSvg) => b.usos - a.usos);
}

/**
 * Sustituye todas las apariciones del color `clave` por `nuevoHex` (#rrggbb).
 * Si el color original tenía transparencia, se conserva.
 */
export function reemplazarColor(texto: string, clave: string, nuevoHex: string): string {
  const sufijoAlfa: string = /^#[0-9a-f]{8}$/.test(clave) ? clave.slice(7) : "";
  const nuevo: string = `${nuevoHex.toLowerCase()}${sufijoAlfa}`;
  return recorrerColores(texto, (token: string, claveToken: string): string => (claveToken === clave ? nuevo : token));
}
