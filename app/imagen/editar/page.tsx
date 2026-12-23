import type { Metadata } from "next";
import { crearResolverRutas } from "../lib/rutas";
import { EditorSvg } from "./EditorSvg";

export const metadata: Metadata = {
  title: "Editar imagen",
  description:
    "Editor de vectores e imágenes en el navegador: abre SVG o fotos, dibuja con pluma y lápiz, combina formas, añade texto, efectos y máscaras, y exporta a SVG, PNG, WEBP o JPG.",
};

export default async function EditarImagenPage(): Promise<React.JSX.Element> {
  const resolver: (ruta: string) => string = await crearResolverRutas();
  return (
    <div className="flex flex-1 flex-col bg-background font-sans">
      <main className="flex w-full flex-1 flex-col">
        <EditorSvg urlVolver={resolver("/imagen")} />
      </main>
    </div>
  );
}
