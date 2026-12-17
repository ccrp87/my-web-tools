import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Ampliador } from "./Ampliador";

export const metadata: Metadata = {
  title: "Ampliar imagen",
  description: "Amplía imágenes ×2 o ×4 con un modelo de super-resolución, directamente en el navegador.",
};

export default function AmpliarImagenPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Ampliar" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Ampliar imagen</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Escala ×2 o ×4 con inteligencia artificial para ganar resolución sin que se vea pixelada.
          </p>
        </div>
        <Ampliador />
      </main>
    </div>
  );
}
