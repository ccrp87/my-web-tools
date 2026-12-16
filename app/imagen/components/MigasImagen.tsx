import Link from "next/link";
import { crearResolverRutas } from "../lib/rutas";

interface MigasImagenProps {
  herramienta: string;
}

/** Ruta de navegación "Imagen / <herramienta>" con enlace de vuelta al catálogo. */
export async function MigasImagen({ herramienta }: MigasImagenProps): Promise<React.JSX.Element> {
  const resolver: (ruta: string) => string = await crearResolverRutas();
  return (
    <nav aria-label="Ruta de navegación" className="flex items-center gap-2 text-sm">
      <Link
        href={resolver("/imagen")}
        className="font-medium text-zinc-600 underline-offset-4 hover:text-black hover:underline dark:text-zinc-400 dark:hover:text-zinc-50"
      >
        Imagen
      </Link>
      <span aria-hidden="true" className="text-zinc-400">
        /
      </span>
      <span aria-current="page" className="text-zinc-900 dark:text-zinc-100">
        {herramienta}
      </span>
    </nav>
  );
}
