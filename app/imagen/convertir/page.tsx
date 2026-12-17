import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Convertidor } from "./Convertidor";

export const metadata: Metadata = {
  title: "Convertir formato de imagen",
  description: "Convierte imágenes a JPG, PNG o WEBP, incluidas las HEIC del iPhone, directamente en el navegador.",
};

export default function ConvertirImagenPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Convertir formato" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Convertir formato</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Pasa tus imágenes a JPG, PNG o WEBP. También acepta HEIC del iPhone, GIF, BMP y AVIF.
          </p>
        </div>
        <Convertidor />
      </main>
    </div>
  );
}
