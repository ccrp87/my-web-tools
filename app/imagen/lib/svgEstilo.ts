import { claveColor } from "./svgColores";

/** Lectura y escritura del atributo `style` en línea (sin DOM). */

interface Declaracion {
  propiedad: string;
  valor: string;
}

/** Parte por ";" sin cortar dentro de paréntesis (p. ej. `url(data:...;base64,...)`). */
function partirDeclaraciones(estilo: string): string[] {
  const partes: string[] = [];
  let profundidad: number = 0;
  let inicio: number = 0;
  for (let indice: number = 0; indice < estilo.length; indice += 1) {
    const caracter: string = estilo.charAt(indice);
    if (caracter === "(") {
      profundidad += 1;
    } else if (caracter === ")") {
      profundidad = Math.max(0, profundidad - 1);
    } else if (caracter === ";" && profundidad === 0) {
      partes.push(estilo.slice(inicio, indice));
      inicio = indice + 1;
    }
  }
  partes.push(estilo.slice(inicio));
  return partes;
}

function leerDeclaraciones(estilo: string | null): Declaracion[] {
  if (!estilo) {
    return [];
  }
  return partirDeclaraciones(estilo).flatMap((parte: string): Declaracion[] => {
    const separador: number = parte.indexOf(":");
    if (separador < 0) {
      return [];
    }
    const propiedad: string = parte.slice(0, separador).trim().toLowerCase();
    const valor: string = parte.slice(separador + 1).trim();
    return propiedad === "" ? [] : [{ propiedad, valor }];
  });
}

export function leerPropiedadEstilo(estilo: string | null, propiedad: string): string | null {
  const encontrada: Declaracion | undefined = leerDeclaraciones(estilo).findLast(
    (declaracion: Declaracion) => declaracion.propiedad === propiedad,
  );
  return encontrada?.valor ?? null;
}

/** Devuelve el `style` con la propiedad cambiada (o quitada si `valor` es `null`). */
export function fijarPropiedadEstilo(estilo: string | null, propiedad: string, valor: string | null): string {
  const resto: Declaracion[] = leerDeclaraciones(estilo).filter(
    (declaracion: Declaracion) => declaracion.propiedad !== propiedad,
  );
  const declaraciones: Declaracion[] = valor === null ? resto : [...resto, { propiedad, valor }];
  return declaraciones.map((declaracion: Declaracion) => `${declaracion.propiedad}:${declaracion.valor}`).join(";");
}

/** `#rrggbb` de un color CSS calculado ("rgb(…)", "#abc"...), o `null` si no es un color plano. */
export function hexDeColor(valor: string | null): string | null {
  if (!valor) {
    return null;
  }
  const clave: string | null = claveColor(valor.trim());
  return clave !== null && clave.startsWith("#") ? clave.slice(0, 7) : null;
}
