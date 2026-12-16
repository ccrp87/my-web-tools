import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Compresor } from "./Compresor";

export const metadata: Metadata = {
  title: "Comprimir imágenes",
  description: "Reduce el peso de imágenes JPG, PNG y WEBP en lote, directamente en el navegador.",
};

export default function ComprimirImagenesPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Comprimir" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Comprimir imágenes</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Reduce el peso de tus imágenes sin perder calidad visible. Se procesan en tu navegador.
          </p>
        </div>
        <Compresor />
      </main>
    </div>
  );
}
