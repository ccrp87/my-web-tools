/**
 * Rutas internas de una app que cambiaron de nombre. Se resuelven en el proxy
 * (no en `next.config.ts`) para que también funcionen con subdominio
 * (`imagen.<dominio>/editar-svg`), donde la ruta solo se conoce tras reescribirla.
 */
export const RUTAS_RENOMBRADAS_EN_APPS: ReadonlyArray<readonly [string, string]> = [
  ["/imagen/editar-svg", "/imagen/editar"],
];

/** Ruta nueva (conservando lo que sigue al prefijo) o `null` si no cambió de nombre. */
export function rutaRenombrada(
  pathname: string,
  renombradas: ReadonlyArray<readonly [string, string]> = RUTAS_RENOMBRADAS_EN_APPS,
): string | null {
  for (const [antigua, nueva] of renombradas) {
    if (pathname === antigua || pathname.startsWith(`${antigua}/`)) {
      return `${nueva}${pathname.slice(antigua.length)}`;
    }
  }
  return null;
}
