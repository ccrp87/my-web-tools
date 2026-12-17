import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { CreadorMeme } from "./CreadorMeme";

export const metadata: Metadata = {
  title: "Crear meme",
  description: "Pon texto arriba y abajo con el estilo clásico de meme sobre tu propia imagen, en el navegador.",
};

export default function CrearMemePage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Crear meme" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Crear meme</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Sube una imagen, escribe el texto de arriba y de abajo, y descarga tu meme.
          </p>
        </div>
        <CreadorMeme />
      </main>
    </div>
  );
}
