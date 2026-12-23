import { headers } from "next/headers";
import Link from "next/link";
import { construirEnlaceApp, leerDominiosBase } from "./lib/subdominios";

interface Tool {
  href: string;
  name: string;
  description: string;
}

const TOOLS: readonly Tool[] = [
  {
    href: "/imagen",
    name: "Herramientas de imagen",
    description:
      "Comprime, recorta y quita el fondo a tus imágenes en lote, sin subirlas a ningún servidor.",
  },
  {
    href: "/transcribir",
    name: "Transcribir audio a texto",
    description:
      "Sube un audio o grábalo con tu micrófono y obtén su transcripción en texto editable.",
  },
  {
    href: "/video",
    name: "Editor de video",
    description:
      "Recorta, comprime, convierte a GIF, captura fotogramas, extrae el audio o cambia el formato de tus videos.",
  },
  {
    href: "/vacaciones",
    name: "Calculadora de vacaciones",
    description:
      "Calcula tu fecha de reintegro, aprovecha los festivos de Colombia y genera el texto para tu solicitud.",
  },
  {
    href: "/mermaid",
    name: "Editor de diagramas Mermaid",
    description:
      "Escribe código Mermaid y visualiza el diagrama en tiempo real, con ejemplos y exportación a SVG o PNG.",
  },
  {
    href: "/dbml",
    name: "Editor de diagramas DBML",
    description:
      "Escribe un esquema en DBML y visualiza su diagrama entidad-relación en tiempo real, al estilo dbdiagram.io.",
  },
  {
    href: "/pizarra",
    name: "Pizarra de dibujo",
    description:
      "Lienzo infinito al estilo Excalidraw para bocetar diagramas a mano alzada, con formas, texto y exportación a PNG o SVG.",
  },
];

/** En `apps.<dominio>` los enlaces van al subdominio de cada herramienta. */
async function crearResolverEnlaces(): Promise<(ruta: string) => string> {
  const cabeceras: Headers = await headers();
  const host: string = cabeceras.get("host") ?? "";
  const protocolo: string = `${cabeceras.get("x-forwarded-proto") ?? "http"}:`;
  const dominiosBase: string[] = leerDominiosBase(process.env.DOMINIOS_BASE);
  return (ruta: string): string => construirEnlaceApp(host, ruta, dominiosBase, protocolo);
}

export default async function Home(): Promise<React.JSX.Element> {
  const enlaceApp: (ruta: string) => string = await crearResolverEnlaces();
  return (
    <div className="flex flex-col flex-1 items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center gap-8 py-16 px-6 sm:px-16">
        <div className="flex flex-col items-center gap-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight text-black dark:text-zinc-50">
            App de Herramientas
          </h1>
          <p className="max-w-md text-base leading-7 text-zinc-600 dark:text-zinc-400">
            Herramientas independientes que se ejecutan en tu navegador, sin
            backend.
          </p>
        </div>

        <div className="flex w-full flex-col gap-4">
          {TOOLS.map((tool) => (
            <Link
              key={tool.href}
              href={enlaceApp(tool.href)}
              className="flex flex-col gap-1 rounded-2xl border border-black/[.08] px-6 py-5 transition-colors hover:bg-black/[.02] dark:border-white/[.145] dark:hover:bg-white/[.04]"
            >
              <span className="text-lg font-medium text-black dark:text-zinc-50">
                {tool.name}
              </span>
              <span className="text-sm text-zinc-600 dark:text-zinc-400">
                {tool.description}
              </span>
            </Link>
          ))}
        </div>

        <footer className="flex gap-4 text-sm text-zinc-500 dark:text-zinc-400">
          <Link href="/privacidad" className="underline hover:no-underline">
            Política de privacidad
          </Link>
          <Link href="/terminos" className="underline hover:no-underline">
            Condiciones del servicio
          </Link>
        </footer>
      </main>
    </div>
  );
}
