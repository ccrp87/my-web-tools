/**
 * Enrutado por subdominio: `<app>.<dominio base>` sirve la carpeta `app/<app>/`
 * sin cambiar la URL visible. Añadir una herramienta no requiere tocar código:
 * basta con crear su carpeta y apuntar el subdominio al despliegue.
 */

/** Dominio que siempre se acepta para probar en local: `pizarra.localhost:3000`. */
const DOMINIO_LOCAL: string = "localhost";

/** Subdominios que sirven la portada en lugar de una herramienta. */
const SUBDOMINIOS_RESERVADOS: ReadonlySet<string> = new Set<string>(["www"]);

/** Prefijos que se sirven igual en cualquier subdominio (recursos compartidos). */
const PREFIJOS_COMPARTIDOS: readonly string[] = ["/_next", "/api", "/iconos-nube"];

/** Un segmento de ruta válido como nombre de carpeta de herramienta. */
const PATRON_SUBDOMINIO: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function quitarPuerto(host: string): string {
  return host.replace(/:\d+$/, "").toLowerCase();
}

function esPrefijoDeRuta(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

/**
 * Extrae el subdominio de herramienta del host, o `null` si el host es el
 * dominio raíz, un subdominio reservado o un dominio ajeno (p. ej. *.vercel.app).
 */
export function obtenerSubdominio(host: string, dominiosBase: readonly string[]): string | null {
  const hostname: string = quitarPuerto(host);
  for (const dominio of [...dominiosBase, DOMINIO_LOCAL]) {
    const sufijo: string = `.${dominio.toLowerCase()}`;
    if (!hostname.endsWith(sufijo)) {
      continue;
    }
    const subdominio: string = hostname.slice(0, -sufijo.length);
    if (!PATRON_SUBDOMINIO.test(subdominio) || SUBDOMINIOS_RESERVADOS.has(subdominio)) {
      return null;
    }
    return subdominio;
  }
  return null;
}

/**
 * Devuelve la ruta interna a la que reescribir la petición, o `null` si no
 * hace falta reescribir (sin subdominio, recurso compartido o ruta ya prefijada).
 */
export function resolverRutaPorSubdominio(
  host: string,
  pathname: string,
  dominiosBase: readonly string[],
): string | null {
  const subdominio: string | null = obtenerSubdominio(host, dominiosBase);
  if (!subdominio) {
    return null;
  }
  const prefijo: string = `/${subdominio}`;
  if (esPrefijoDeRuta(pathname, prefijo) || PREFIJOS_COMPARTIDOS.some((compartido) => esPrefijoDeRuta(pathname, compartido))) {
    return null;
  }
  return pathname === "/" ? prefijo : `${prefijo}${pathname}`;
}

/** Lee `DOMINIOS_BASE` (lista separada por comas, p. ej. "ccrp87.dev"). */
export function leerDominiosBase(valor: string | undefined): string[] {
  return (valor ?? "")
    .split(",")
    .map((dominio: string) => dominio.trim())
    .filter((dominio: string) => dominio.length > 0);
}
