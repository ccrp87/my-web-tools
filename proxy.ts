import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  NOMBRE_COOKIE_SESION,
  verificarTokenSesion,
} from "./app/masbarato/lib/autenticacion";
import {
  leerDominiosBase,
  resolverRedireccionDesdePortada,
  resolverRutaPorSubdominio,
  rutaVisibleEnHost,
} from "./app/lib/subdominios";
import { rutaRenombrada } from "./app/lib/rutasRenombradas";

/** Rutas de MásBarato que exigen sesión (equivale al antiguo matcher). */
function requiereSesionMasBarato(pathname: string): boolean {
  if (pathname === "/masbarato") {
    return true;
  }
  if (pathname.startsWith("/masbarato/")) {
    return !pathname.startsWith("/masbarato/login");
  }
  if (pathname.startsWith("/api/masbarato/")) {
    return !/^\/api\/masbarato\/(login|logout|diagnostico)/.test(pathname);
  }
  return false;
}

function tieneSesionMasBarato(request: NextRequest): boolean {
  const secreto: string | undefined = process.env.FARMACIA_SESSION_SECRET;
  const token: string | undefined = request.cookies.get(NOMBRE_COOKIE_SESION)?.value;
  return secreto ? verificarTokenSesion(token, secreto) : false;
}

export function proxy(request: NextRequest): NextResponse {
  const host: string = request.headers.get("host") ?? request.nextUrl.host;
  const dominiosBase: string[] = leerDominiosBase(process.env.DOMINIOS_BASE);

  // apps.<dominio>/<app>/... lleva al subdominio propio de la herramienta.
  const redireccion: { host: string; pathname: string } | null = resolverRedireccionDesdePortada(
    host,
    request.nextUrl.pathname,
    dominiosBase,
  );
  if (redireccion) {
    const destino: URL = new URL(`${request.nextUrl.protocol}//${redireccion.host}${redireccion.pathname}`);
    destino.search = request.nextUrl.search;
    return NextResponse.redirect(destino);
  }

  const rutaReescrita: string | null = resolverRutaPorSubdominio(host, request.nextUrl.pathname, dominiosBase);
  const rutaEfectiva: string = rutaReescrita ?? request.nextUrl.pathname;

  // Rutas que cambiaron de nombre: redirección permanente conservando el subdominio.
  const rutaNueva: string | null = rutaRenombrada(rutaEfectiva);
  if (rutaNueva) {
    const destino: URL = new URL(`${request.nextUrl.protocol}//${host}${rutaVisibleEnHost(host, rutaNueva, dominiosBase)}`);
    destino.search = request.nextUrl.search;
    return NextResponse.redirect(destino, 308);
  }

  if (requiereSesionMasBarato(rutaEfectiva) && !tieneSesionMasBarato(request)) {
    if (rutaEfectiva.startsWith("/api/masbarato")) {
      return NextResponse.json({ error: "no autenticado" }, { status: 401 });
    }
    // Se usa el host recibido para conservar el subdominio en la redirección.
    return NextResponse.redirect(new URL("/masbarato/login", `${request.nextUrl.protocol}//${host}`));
  }

  if (rutaReescrita) {
    const destino: URL = request.nextUrl.clone();
    destino.pathname = rutaReescrita;
    return NextResponse.rewrite(destino);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    // Todo salvo los recursos estáticos de Next y los archivos con extensión (public/).
    "/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)",
  ],
};
