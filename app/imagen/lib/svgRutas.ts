/**
 * Rutas de elementos dentro de un SVG: índices de hijos elemento separados por "/"
 * desde la raíz ("" es la raíz, "2/0" el primer hijo del tercer hijo).
 * Sirven para encontrar el mismo elemento en cada nueva lectura del texto.
 */

export const RUTA_RAIZ: string = "";

export function partesRuta(ruta: string): number[] {
  return ruta === RUTA_RAIZ ? [] : ruta.split("/").map(Number);
}

export function unirRuta(partes: readonly number[]): string {
  return partes.join("/");
}

export function rutaPadre(ruta: string): string | null {
  if (ruta === RUTA_RAIZ) {
    return null;
  }
  return unirRuta(partesRuta(ruta).slice(0, -1));
}

/** `true` si `ancestro` contiene a `ruta` (sin contar la propia ruta). */
export function contiene(ancestro: string, ruta: string): boolean {
  if (ancestro === ruta) {
    return false;
  }
  return ancestro === RUTA_RAIZ || ruta.startsWith(`${ancestro}/`);
}

/** Hijo directo de `base` en el camino hacia `profunda`. */
export function hijoHacia(base: string, profunda: string): string {
  const nivel: number = partesRuta(base).length;
  return unirRuta(partesRuta(profunda).slice(0, nivel + 1));
}

/**
 * Elemento a seleccionar al pulsar sobre `profunda` (el elemento más interno bajo el puntero).
 * Se selecciona el hijo de primer nivel, salvo que ya haya una selección dentro de un grupo
 * que contenga lo pulsado: entonces se elige el hermano a esa misma profundidad.
 */
export function rutaAlPulsar(profunda: string, seleccion: string | null): string {
  const contexto: string | null = seleccion === null ? null : rutaPadre(seleccion);
  const base: string = contexto !== null && contiene(contexto, profunda) ? contexto : RUTA_RAIZ;
  return hijoHacia(base, profunda);
}

/** Al hacer doble clic dentro de un grupo seleccionado se entra un nivel hacia lo pulsado. */
export function rutaAlEntrar(profunda: string, seleccion: string | null): string | null {
  return seleccion !== null && contiene(seleccion, profunda) ? hijoHacia(seleccion, profunda) : null;
}

/** Orden del documento: compara índice a índice (un ancestro va antes que sus descendientes). */
export function compararRutas(a: string, b: string): number {
  const partesA: number[] = partesRuta(a);
  const partesB: number[] = partesRuta(b);
  for (let indice: number = 0; indice < Math.min(partesA.length, partesB.length); indice += 1) {
    if (partesA[indice] !== partesB[indice]) {
      return partesA[indice] - partesB[indice];
    }
  }
  return partesA.length - partesB.length;
}

/** Quita repetidos y elementos que ya están dentro de otro seleccionado (se queda el de fuera). */
export function normalizarSeleccion(rutas: readonly string[]): string[] {
  const unicas: string[] = [...new Set<string>(rutas)];
  return unicas.filter((ruta: string) => !unicas.some((otra: string) => contiene(otra, ruta)));
}

/**
 * Mayús+clic: añade la ruta a la selección o la quita si ya estaba. Si había seleccionado
 * un ancestro o un descendiente suyo, lo sustituye (no se seleccionan anidados).
 */
export function alternarEnSeleccion(seleccion: readonly string[], ruta: string): string[] {
  if (seleccion.includes(ruta)) {
    return seleccion.filter((otra: string) => otra !== ruta);
  }
  return [...seleccion.filter((otra: string) => !contiene(otra, ruta) && !contiene(ruta, otra)), ruta];
}

/** `true` si todas las rutas cuelgan del mismo padre. */
export function sonHermanas(rutas: readonly string[]): boolean {
  const padres: Set<string | null> = new Set<string | null>(rutas.map(rutaPadre));
  return rutas.length > 0 && padres.size === 1 && !padres.has(null);
}
