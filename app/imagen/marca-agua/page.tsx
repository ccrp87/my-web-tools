import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { MarcaAgua } from "./MarcaAgua";

export const metadata: Metadata = {
  title: "Marca de agua",
  description: "Añade texto o tu logo como marca de agua a varias imágenes a la vez, directamente en el navegador.",
};

export default function MarcaAguaPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Marca de agua" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Marca de agua</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Escribe un texto o sube tu logo, elige posición y opacidad, y aplícalo a todas tus imágenes.
          </p>
        </div>
        <MarcaAgua />
      </main>
    </div>
  );
}
