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
