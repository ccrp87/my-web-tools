import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { EditorSvg } from "./EditorSvg";

export const metadata: Metadata = {
  title: "Editar SVG",
  description: "Cambia colores y tamaño de un SVG, limpia su código y expórtalo a PNG, WEBP o JPG, en el navegador.",
};

export default function EditarSvgPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Editar SVG" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Editar SVG</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Cambia los colores, ajusta el tamaño, limpia el código y descárgalo como SVG o como imagen.
          </p>
        </div>
        <EditorSvg />
      </main>
    </div>
  );
}
