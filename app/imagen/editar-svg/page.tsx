import type { Metadata } from "next";
import { crearResolverRutas } from "../lib/rutas";
import { EditorSvg } from "./EditorSvg";

export const metadata: Metadata = {
  title: "Editar SVG",
  description: "Edita un SVG en el navegador: mueve y transforma elementos, dibuja, edita nodos y colores, limpia el código y expórtalo a PNG, WEBP o JPG.",
};

export default async function EditarSvgPage(): Promise<React.JSX.Element> {
  const resolver: (ruta: string) => string = await crearResolverRutas();
  return (
    <div className="flex flex-1 flex-col bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full flex-1 flex-col px-3 py-3 sm:px-4">
        <EditorSvg urlVolver={resolver("/imagen")} />
      </main>
    </div>
  );
}
