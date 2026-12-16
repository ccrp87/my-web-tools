/**
 * Enrutado por subdominio: `<app>.<dominio base>` sirve la carpeta `app/<app>/`
 * sin cambiar la URL visible. Añadir una herramienta no requiere tocar código:
 * basta con crear su carpeta y apuntar el subdominio al despliegue.
 */

/** Dominio que siempre se acepta para probar en local: `pizarra.localhost:3000`. */
const DOMINIO_LOCAL: string = "localhost";

/** Subdominio de la portada: lista las herramientas y enlaza a sus subdominios. */
export const SUBDOMINIO_PORTADA: string = "apps";

/** Subdominios que sirven la portada en lugar de una herramienta. */
const SUBDOMINIOS_RESERVADOS: ReadonlySet<string> = new Set<string>(["www", SUBDOMINIO_PORTADA]);

/** Prefijos que se sirven igual en cualquier subdominio (recursos compartidos). */
const PREFIJOS_COMPARTIDOS: readonly string[] = ["/_next", "/api", "/iconos-nube"];

/** Un segmento de ruta válido como nombre de carpeta de herramienta. */
const PATRON_SUBDOMINIO: RegExp = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface HostAnalizado {
  subdominio: string;
  dominio: string;
  /** Incluye los dos puntos (":3000") o queda vacío. */
  puerto: string;
}

/** Separa `<subdominio>.<dominio base>[:puerto]`, o `null` si el host no es de un dominio base. */
function analizarHost(host: string, dominiosBase: readonly string[]): HostAnalizado | null {
  const coincidenciaPuerto: RegExpMatchArray | null = host.match(/:\d+$/);
  const puerto: string = coincidenciaPuerto ? coincidenciaPuerto[0] : "";
  const hostname: string = host.slice(0, host.length - puerto.length).toLowerCase();
  for (const dominio of [...dominiosBase, DOMINIO_LOCAL]) {
    const sufijo: string = `.${dominio.toLowerCase()}`;
    if (hostname.endsWith(sufijo)) {
      return { subdominio: hostname.slice(0, -sufijo.length), dominio: dominio.toLowerCase(), puerto };
    }
  }
  return null;
}

function esPortada(analizado: HostAnalizado | null): analizado is HostAnalizado {
  return analizado !== null && analizado.subdominio === SUBDOMINIO_PORTADA;
}

function esPrefijoDeRuta(pathname: string, prefijo: string): boolean {
  return pathname === prefijo || pathname.startsWith(`${prefijo}/`);
}

/**
 * Extrae el subdominio de herramienta del host, o `null` si el host es el
 * dominio raíz, un subdominio reservado o un dominio ajeno (p. ej. *.vercel.app).
 */
export function obtenerSubdominio(host: string, dominiosBase: readonly string[]): string | null {
  const analizado: HostAnalizado | null = analizarHost(host, dominiosBase);
  if (!analizado || !PATRON_SUBDOMINIO.test(analizado.subdominio) || SUBDOMINIOS_RESERVADOS.has(analizado.subdominio)) {
    return null;
  }
  return analizado.subdominio;
}

function primerSegmento(pathname: string): string {
  return pathname.split("/")[1] ?? "";
}

/**
 * En la portada, `/<app>/resto` se redirige a `<app>.<dominio>/resto`.
 * Devuelve el host y la ruta de destino, o `null` si no aplica.
 */
export function resolverRedireccionDesdePortada(
  host: string,
  pathname: string,
  dominiosBase: readonly string[],
): { host: string; pathname: string } | null {
  const analizado: HostAnalizado | null = analizarHost(host, dominiosBase);
  if (!esPortada(analizado) || PREFIJOS_COMPARTIDOS.some((compartido) => esPrefijoDeRuta(pathname, compartido))) {
    return null;
  }
  const app: string = primerSegmento(pathname);
  if (!PATRON_SUBDOMINIO.test(app) || SUBDOMINIOS_RESERVADOS.has(app)) {
    return null;
  }
  const resto: string = pathname.slice(app.length + 1);
  return { host: `${app}.${analizado.dominio}${analizado.puerto}`, pathname: resto || "/" };
}

/**
 * Enlace a una herramienta desde la portada: en `apps.<dominio>` apunta a su
 * subdominio; en cualquier otro host, a la ruta normal (`/pizarra`).
 */
export function construirEnlaceApp(
  host: string,
  rutaApp: string,
  dominiosBase: readonly string[],
  protocolo: string,
): string {
  const analizado: HostAnalizado | null = analizarHost(host, dominiosBase);
  const app: string = primerSegmento(rutaApp);
  if (!esPortada(analizado) || !PATRON_SUBDOMINIO.test(app)) {
    return rutaApp;
  }
  return `${protocolo}//${app}.${analizado.dominio}${analizado.puerto}/`;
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

/**
 * Ruta interna (`/imagen/comprimir`) tal como debe verse en el host actual:
 * en el subdominio de esa herramienta se quita el prefijo (`/comprimir`).
 */
export function rutaVisibleEnHost(host: string, ruta: string, dominiosBase: readonly string[]): string {
  const subdominio: string | null = obtenerSubdominio(host, dominiosBase);
  if (!subdominio || primerSegmento(ruta) !== subdominio) {
    return ruta;
  }
  return ruta.slice(subdominio.length + 1) || "/";
}

/** Lee `DOMINIOS_BASE` (lista separada por comas, p. ej. "ccrp87.dev"). */
export function leerDominiosBase(valor: string | undefined): string[] {
  return (valor ?? "")
    .split(",")
    .map((dominio: string) => dominio.trim())
    .filter((dominio: string) => dominio.length > 0);
}
