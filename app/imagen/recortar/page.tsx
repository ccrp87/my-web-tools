import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Recortador } from "./Recortador";

export const metadata: Metadata = {
  title: "Recortar imagen",
  description: "Recorta, gira y voltea imágenes en lote con proporciones fijas, directamente en el navegador.",
};

export default function RecortarImagenPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Recortar" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Recortar imagen</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Elige una proporción, ajusta el marco y descarga. Puedes aplicar el mismo recorte a varias imágenes.
          </p>
        </div>
        <Recortador />
      </main>
    </div>
  );
}
