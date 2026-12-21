import { hexDeColor } from "./svgEstilo";

/** Cuentagotas: qué propiedades de estilo se copian de un elemento a otros. */

export const PROPIEDADES_FORMA: readonly string[] = [
  "fill",
  "fill-opacity",
  "stroke",
  "stroke-opacity",
  "stroke-width",
  "stroke-dasharray",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
];

/** Solo se copian si origen y destino son textos. */
export const PROPIEDADES_TEXTO: readonly string[] = ["font-family", "font-size", "font-weight", "font-style", "text-anchor"];

/** Valores iniciales: copiarlos es quitar la propiedad (así no se llena el SVG de atributos inútiles). */
const VALORES_INICIALES: Readonly<Record<string, string>> = {
  "fill-opacity": "1",
  "stroke-opacity": "1",
  opacity: "1",
  "stroke-dasharray": "none",
  "stroke-linecap": "butt",
  "stroke-linejoin": "miter",
  "font-weight": "400",
  "font-style": "normal",
  "text-anchor": "start",
};

/**
 * Valor listo para escribir: colores en `#rrggbb` (los calculados vienen en
 * `rgb()`), longitudes sin `px` y `null` si es el valor inicial.
 */
export function valorCopiable(propiedad: string, valor: string): string | null {
  const limpio: string = valor.trim();
  if (VALORES_INICIALES[propiedad] === limpio) {
    return null;
  }
  if ((propiedad === "fill" || propiedad === "stroke") && limpio.startsWith("rgb")) {
    return hexDeColor(limpio) ?? limpio;
  }
  if (propiedad === "stroke-width" || propiedad === "font-size") {
    return limpio.replace(/px$/, "");
  }
  if (propiedad === "stroke-dasharray") {
    return limpio.replace(/px/g, "").replace(/\s*,\s*/g, " ");
  }
  return limpio;
}

/** Estilo a copiar leído de una declaración calculada (o cualquier lector de propiedades). */
export function estiloParaCopiar(
  leer: (propiedad: string) => string,
  esTexto: boolean,
): Record<string, string | null> {
  const propiedades: readonly string[] = esTexto ? [...PROPIEDADES_FORMA, ...PROPIEDADES_TEXTO] : PROPIEDADES_FORMA;
  const resultado: Record<string, string | null> = {};
  for (const propiedad of propiedades) {
    const valor: string = leer(propiedad);
    if (valor.trim() !== "") {
      resultado[propiedad] = valorCopiable(propiedad, valor);
    }
  }
  return resultado;
}
