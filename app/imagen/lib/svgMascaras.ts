import { asegurarDefs, elementoPorId, estaReferenciado, idDeReferencia, idLibre, leerPropiedad } from "./svgDefiniciones";
import { agrupar, elementoEnRuta, ESPACIO_SVG, fijarEstilo, fijarTransform, leerTransform, rutaDe } from "./svgEdicion";
import { multiplicar } from "./svgMatriz";

/**
 * Recortes (`<clipPath>`) y máscaras (`<mask>`): la forma de arriba de la
 * selección recorta o enmascara a las demás, que quedan en un grupo.
 */

export type TipoMascara = "recorte" | "mascara";

interface DefinicionMascara {
  etiqueta: string;
  propiedad: string;
  prefijo: string;
}

const DEFINICIONES: Readonly<Record<TipoMascara, DefinicionMascara>> = {
  recorte: { etiqueta: "clipPath", propiedad: "clip-path", prefijo: "recorte" },
  mascara: { etiqueta: "mask", propiedad: "mask", prefijo: "mascara" },
};

export const TIPOS_MASCARA: readonly TipoMascara[] = ["recorte", "mascara"];

/** Lo que puede ir dentro de un `<clipPath>` (formas, trazados, textos y `<use>`). */
const FORMAS_RECORTE: ReadonlySet<string> = new Set<string>([
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "use",
]);

/** ¿Esta etiqueta puede hacer de forma de la máscara o del recorte? */
export function puedeEnmascararCon(etiqueta: string, tipo: TipoMascara): boolean {
  return tipo === "mascara" ? etiqueta !== "defs" : FORMAS_RECORTE.has(etiqueta);
}

/** ¿El elemento tiene recorte o máscara? */
export function tieneMascara(elemento: Element): boolean {
  return TIPOS_MASCARA.some((tipo: TipoMascara) => leerPropiedad(elemento, DEFINICIONES[tipo].propiedad) !== null);
}

/**
 * Agrupa los elementos (hermanos) salvo el de arriba y aplica a ese grupo un
 * recorte o máscara hecho con el de arriba. Devuelve la ruta del grupo.
 */
export function crearMascara(raiz: Element, elementos: readonly Element[], tipo: TipoMascara): string {
  const padre: Element | null = elementos[0]?.parentElement ?? null;
  if (elementos.length < 2 || !padre || elementos.some((elemento: Element) => elemento.parentElement !== padre)) {
    throw new Error("Elige dos o más elementos del mismo nivel: el de arriba hará de forma.");
  }
  const ordenados: Element[] = Array.from(padre.children).filter((hijo: Element) => elementos.includes(hijo));
  const forma: Element = ordenados[ordenados.length - 1];
  if (!puedeEnmascararCon(forma.localName, tipo)) {
    throw new Error("Para recortar, el elemento de arriba debe ser una forma, un trazado o un texto.");
  }
  const { etiqueta, propiedad, prefijo } = DEFINICIONES[tipo];
  const grupo: Element | null = elementoEnRuta(raiz, agrupar(raiz, ordenados.slice(0, -1)));
  if (!grupo) {
    throw new Error("No se pudo agrupar la selección.");
  }
  const definicion: Element = raiz.ownerDocument.createElementNS(ESPACIO_SVG, etiqueta);
  definicion.setAttribute("id", idLibre(raiz, prefijo));
  if (tipo === "mascara") {
    // Medida en el sistema del dibujo: la región por defecto (−10 %…120 % de la caja) puede cortar.
    definicion.setAttribute("maskUnits", "userSpaceOnUse");
  }
  definicion.appendChild(forma);
  asegurarDefs(raiz).appendChild(definicion);
  fijarEstilo(raiz, grupo, propiedad, `url(#${definicion.getAttribute("id") ?? ""})`);
  return rutaDe(raiz, grupo);
}

/**
 * Quita el recorte y la máscara del elemento: su forma vuelve como último hijo
 * (si es un grupo) o justo encima. La definición se borra si nadie más la usa.
 * Devuelve la ruta del elemento y, si no es un grupo, las de las formas recuperadas.
 */
export function quitarMascara(raiz: Element, elemento: Element): string[] {
  const recuperadas: Element[] = [];
  for (const tipo of TIPOS_MASCARA) {
    const { etiqueta, propiedad } = DEFINICIONES[tipo];
    const id: string | null = idDeReferencia(leerPropiedad(elemento, propiedad));
    fijarEstilo(raiz, elemento, propiedad, null);
    elemento.removeAttribute(propiedad);
    const definicion: Element | null = id === null ? null : elementoPorId(raiz, id);
    if (!definicion || definicion.localName !== etiqueta) {
      continue;
    }
    const compartida: boolean = id !== null && estaReferenciado(raiz, id);
    const formas: Element[] = Array.from(definicion.children).map((hijo: Element) =>
      compartida ? (hijo.cloneNode(true) as Element) : hijo,
    );
    if (compartida) {
      formas.forEach((forma: Element) => forma.removeAttribute("id"));
    }
    if (elemento.localName === "g") {
      formas.forEach((forma: Element) => elemento.appendChild(forma));
    } else {
      // La forma estaba en el sistema del elemento: fuera de él necesita su `transform`.
      formas.forEach((forma: Element) => fijarTransform(forma, multiplicar(leerTransform(elemento), leerTransform(forma))));
      elemento.after(...formas);
      recuperadas.push(...formas);
    }
    if (!compartida) {
      const defs: Element | null = definicion.parentElement;
      definicion.remove();
      if (defs?.localName === "defs" && defs.childElementCount === 0) {
        defs.remove();
      }
    }
  }
  return [elemento, ...recuperadas].map((actual: Element) => rutaDe(raiz, actual));
}
