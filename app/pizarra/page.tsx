import type { Metadata } from "next";
import { Whiteboard } from "./Whiteboard";

export const metadata: Metadata = {
  title: "Pizarra de dibujo",
  description:
    "Lienzo infinito para dibujar diagramas y bocetos a mano alzada, con formas, texto, flechas y exportación a PNG o SVG.",
};

export default function PizarraPage(): React.JSX.Element {
  return (
    <div className="h-screen w-screen overflow-hidden font-sans">
      <Whiteboard />
    </div>
  );
}
