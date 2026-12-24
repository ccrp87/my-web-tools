/** Mueve el elemento `indice` una posición (`-1` arriba, `1` abajo). */
export function mover<T>(lista: readonly T[], indice: number, sentido: -1 | 1): T[] {
  const destino: number = indice + sentido;
  const copia: T[] = [...lista];
  if (destino >= 0 && destino < lista.length) {
    [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  }
  return copia;
}

/** Siguiente id libre: uno más que el mayor de la lista (o `minimo`). */
export function siguienteId(lista: readonly { id: number }[], minimo: number): number {
  return Math.max(minimo, ...lista.map((elemento: { id: number }): number => elemento.id + 1));
}
