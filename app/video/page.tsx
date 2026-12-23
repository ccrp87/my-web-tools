import type { Metadata } from "next";
import { crearResolverRutas } from "../imagen/lib/rutas";
import { EditorVideo } from "./EditorVideo";

export const metadata: Metadata = {
  title: "Editor de video",
  description:
    "Recorta, comprime, convierte a GIF, captura fotogramas, extrae el audio o cambia el formato de un video directamente en el navegador.",
};

export default async function EditorVideoPage(): Promise<React.JSX.Element> {
  const resolver: (ruta: string) => string = await crearResolverRutas();
  // En el subdominio de video, «/» es el propio editor: no hay portada a la que volver.
  const enSubdominioVideo: boolean = resolver("/video") === "/";
  return (
    <div className="flex flex-1 flex-col bg-background font-sans">
      <main className="flex w-full flex-1 flex-col">
        <EditorVideo urlVolver={enSubdominioVideo ? null : resolver("/")} />
      </main>
    </div>
  );
}
