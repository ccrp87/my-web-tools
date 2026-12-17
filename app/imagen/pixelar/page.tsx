import type { Metadata } from "next";
import { MigasImagen } from "../components/MigasImagen";
import { Pixelador } from "./Pixelador";

export const metadata: Metadata = {
  title: "Pixelar caras",
  description: "Detecta caras y pixélalas o difumínalas, o tapa zonas a mano, directamente en el navegador.",
};

export default function PixelarCarasPage(): React.JSX.Element {
  return (
    <div className="flex flex-1 flex-col items-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex w-full max-w-6xl flex-1 flex-col gap-6 px-6 py-12 sm:px-10">
        <MigasImagen herramienta="Pixelar caras" />
        <div className="flex flex-col gap-1.5">
          <h1 className="text-3xl font-bold tracking-tight text-black dark:text-zinc-50">Pixelar caras</h1>
          <p className="text-base leading-6 text-zinc-600 dark:text-zinc-400">
            Detecta las caras automáticamente o marca zonas a mano, y elige pixelar o difuminar. La imagen no sale de tu
            equipo.
          </p>
        </div>
        <Pixelador />
      </main>
    </div>
  );
}
