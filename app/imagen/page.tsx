import type { Metadata } from "next";
import { CatalogoHerramientas } from "./CatalogoHerramientas";
import { Icono } from "./components/Iconos";
import { HERRAMIENTAS_IMAGEN } from "./herramientas";
import type { HerramientaImagen } from "./herramientas";
import { crearResolverRutas } from "./lib/rutas";

export const metadata: Metadata = {
  title: "Herramientas de imagen",
  description:
    "Comprime, recorta y quita el fondo a tus imágenes directamente en el navegador, sin subirlas a ningún servidor.",
};

interface Paso {
  titulo: string;
  texto: string;
}

const PASOS: readonly Paso[] = [
  { titulo: "Arrastra tus imágenes", texto: "Una o muchas a la vez: JPG, PNG o WEBP." },
  { titulo: "Ajusta y previsualiza", texto: "Ves el resultado y el peso final antes de descargar." },
  { titulo: "Descarga en ZIP", texto: "Una por una o todas juntas en un solo archivo." },
];

export default async function HerramientasImagenPage(): Promise<React.JSX.Element> {
  const resolver: (ruta: string) => string = await crearResolverRutas();
  const herramientas: HerramientaImagen[] = HERRAMIENTAS_IMAGEN.map(
    (herramienta: HerramientaImagen): HerramientaImagen => ({
      ...herramienta,
      ruta: herramienta.ruta ? resolver(herramienta.ruta) : null,
    }),
  );
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col items-center gap-10 px-6 py-16 sm:px-10">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1.5 text-[13px] font-medium text-green-800 dark:border-green-900 dark:bg-green-950 dark:text-green-300">
            <Icono nombre="candado" tamano={14} />
            Tus imágenes nunca salen de tu equipo
          </span>
          <h1 className="text-4xl font-bold tracking-tight text-black sm:text-5xl dark:text-zinc-50">
            Herramientas de imagen
          </h1>
          <p className="max-w-xl text-lg leading-7 text-zinc-600 dark:text-zinc-400">
            Comprime, recorta y edita varias imágenes a la vez. Todo el procesamiento ocurre en tu navegador, sin
            subir nada a un servidor.
          </p>
        </div>

        <CatalogoHerramientas herramientas={herramientas} />

        <section className="flex w-full flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-8 dark:border-white/[.145]">
          <h2 className="text-xl font-semibold text-black dark:text-zinc-50">Cómo funciona</h2>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-6">
            {PASOS.map((paso: Paso, indice: number) => (
              <li key={paso.titulo} className="flex gap-3.5">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-foreground text-sm font-semibold text-background">
                  {indice + 1}
                </span>
                <span className="flex flex-col gap-1">
                  <span className="text-[15px] font-semibold text-black dark:text-zinc-50">{paso.titulo}</span>
                  <span className="text-sm leading-5 text-zinc-600 dark:text-zinc-400">{paso.texto}</span>
                </span>
              </li>
            ))}
          </ol>
        </section>
      </main>
    </div>
  );
}
