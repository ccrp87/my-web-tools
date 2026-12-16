import { headers } from "next/headers";
import { leerDominiosBase, rutaVisibleEnHost } from "../../lib/subdominios";

/** Convierte rutas internas (`/imagen/...`) a como se ven en el host de la petición. */
export async function crearResolverRutas(): Promise<(ruta: string) => string> {
  const cabeceras: Headers = await headers();
  const host: string = cabeceras.get("host") ?? "";
  const dominiosBase: string[] = leerDominiosBase(process.env.DOMINIOS_BASE);
  return (ruta: string): string => rutaVisibleEnHost(host, ruta, dominiosBase);
}
