import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Redimensionador } from "./Redimensionador";

export const metadata: Metadata = {
  title: "Redimensionar imagen",
  description: "Cambia el tamaño de varias imágenes por porcentaje o por píxeles, directamente en el navegador.",
};

export default function RedimensionarImagenPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Redimensionar" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Redimensionar imagen</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Elige un porcentaje o unas medidas en píxeles y aplícalas a todas tus imágenes a la vez.
          </p>
        </div>
        <Redimensionador />
      </main>
    </div>
  );
}
