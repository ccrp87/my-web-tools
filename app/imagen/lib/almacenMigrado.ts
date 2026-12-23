/** Parte de `Storage` que hace falta para mover una clave (permite probarlo sin navegador). */
export type AlmacenClaves = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/**
 * Pasa el valor de `antigua` a `nueva` si `nueva` aún no existe y borra
 * `antigua`. Sirve para conservar lo guardado cuando una herramienta cambia de
 * nombre. Si el navegador no deja usar el almacenamiento, no hace nada.
 */
export function migrarClave(almacen: AlmacenClaves, antigua: string, nueva: string): void {
  try {
    const valor: string | null = almacen.getItem(antigua);
    if (valor === null) {
      return;
    }
    if (almacen.getItem(nueva) === null) {
      almacen.setItem(nueva, valor);
    }
    almacen.removeItem(antigua);
  } catch {
    // Sin almacenamiento (modo privado, bloqueado): no hay nada que migrar.
  }
}

/** `localStorage` del navegador, o `null` si no existe o está bloqueado. */
export function almacenLocal(): AlmacenClaves | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Migra una clave de `localStorage` y devuelve la nueva, lista para usarla. */
export function claveLocalMigrada(antigua: string, nueva: string): string {
  const almacen: AlmacenClaves | null = almacenLocal();
  if (almacen) {
    migrarClave(almacen, antigua, nueva);
  }
  return nueva;
}
