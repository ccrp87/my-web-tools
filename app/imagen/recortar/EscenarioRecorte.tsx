"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { pintarOrientado } from "../lib/lienzo";
import { moverRecorte, redimensionarDesdeEsquina } from "../lib/recorte";
import type { Esquina, Rect, Tamano, Transformacion } from "../lib/recorte";

/** Alto máximo del escenario en pantalla (px CSS). */
const ALTO_MAXIMO: number = 560;

const ESQUINAS: readonly { esquina: Esquina; clase: string; cursor: string; etiqueta: string }[] = [
  { esquina: "no", clase: "-left-2 -top-2", cursor: "cursor-nwse-resize", etiqueta: "superior izquierda" },
  { esquina: "ne", clase: "-right-2 -top-2", cursor: "cursor-nesw-resize", etiqueta: "superior derecha" },
  { esquina: "so", clase: "-left-2 -bottom-2", cursor: "cursor-nesw-resize", etiqueta: "inferior izquierda" },
  { esquina: "se", clase: "-right-2 -bottom-2", cursor: "cursor-nwse-resize", etiqueta: "inferior derecha" },
];

interface Arrastre {
  modo: "mover" | Esquina;
  inicioX: number;
  inicioY: number;
  recorteInicial: Rect;
}

interface EscenarioRecorteProps {
  bitmap: ImageBitmap;
  transformacion: Transformacion;
  tamano: Tamano;
  recorte: Rect;
  proporcion: number | null;
  onCambio: (recorte: Rect) => void;
}

/** Imagen orientada con el marco de recorte arrastrable encima. */
export function EscenarioRecorte({
  bitmap,
  transformacion,
  tamano,
  recorte,
  proporcion,
  onCambio,
}: EscenarioRecorteProps): React.JSX.Element {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const escenarioRef = useRef<HTMLDivElement>(null);
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const arrastreRef = useRef<Arrastre | null>(null);
  const [anchoDisponible, setAnchoDisponible] = useState<number>(720);

  useEffect(() => {
    const contenedor: HTMLDivElement | null = contenedorRef.current;
    if (!contenedor) {
      return;
    }
    const observador: ResizeObserver = new ResizeObserver((entradas: ResizeObserverEntry[]): void => {
      setAnchoDisponible(entradas[0].contentRect.width);
    });
    observador.observe(contenedor);
    return (): void => observador.disconnect();
  }, []);

  const escala: number = Math.min(1, anchoDisponible / tamano.ancho, ALTO_MAXIMO / tamano.alto);
  const anchoPantalla: number = Math.round(tamano.ancho * escala);
  const altoPantalla: number = Math.round(tamano.alto * escala);

  useEffect(() => {
    const lienzo: HTMLCanvasElement | null = lienzoRef.current;
    if (!lienzo) {
      return;
    }
    const densidad: number = window.devicePixelRatio || 1;
    lienzo.width = Math.max(1, Math.round(anchoPantalla * densidad));
    lienzo.height = Math.max(1, Math.round(altoPantalla * densidad));
    pintarOrientado(lienzo, bitmap, transformacion, (anchoPantalla * densidad) / tamano.ancho);
  }, [bitmap, transformacion, anchoPantalla, altoPantalla, tamano.ancho]);

  /** El modo de arrastre viene de `data-modo` del elemento pulsado ("mover" o una esquina). */
  const alIniciar = (evento: PointerEvent<HTMLElement>): void => {
    evento.stopPropagation();
    const modo: Arrastre["modo"] = (evento.currentTarget.dataset.modo ?? "mover") as Arrastre["modo"];
    escenarioRef.current?.setPointerCapture(evento.pointerId);
    arrastreRef.current = { modo, inicioX: evento.clientX, inicioY: evento.clientY, recorteInicial: recorte };
  };

  const alMover = (evento: PointerEvent<HTMLDivElement>): void => {
    const arrastre: Arrastre | null = arrastreRef.current;
    const escenario: HTMLDivElement | null = escenarioRef.current;
    if (!arrastre || !escenario) {
      return;
    }
    if (arrastre.modo === "mover") {
      const dx: number = (evento.clientX - arrastre.inicioX) / escala;
      const dy: number = (evento.clientY - arrastre.inicioY) / escala;
      onCambio(moverRecorte(arrastre.recorteInicial, dx, dy, tamano));
      return;
    }
    const caja: DOMRect = escenario.getBoundingClientRect();
    const punto: { x: number; y: number } = {
      x: (evento.clientX - caja.left) / escala,
      y: (evento.clientY - caja.top) / escala,
    };
    onCambio(redimensionarDesdeEsquina(arrastre.recorteInicial, arrastre.modo, punto, tamano, proporcion));
  };

  const terminar = (): void => {
    arrastreRef.current = null;
  };

  const alTeclear = (evento: KeyboardEvent<HTMLDivElement>): void => {
    const paso: number = (evento.shiftKey ? 10 : 1) / escala;
    const desplazamientos: Readonly<Record<string, [number, number]>> = {
      ArrowLeft: [-paso, 0],
      ArrowRight: [paso, 0],
      ArrowUp: [0, -paso],
      ArrowDown: [0, paso],
    };
    const desplazamiento: [number, number] | undefined = desplazamientos[evento.key];
    if (desplazamiento) {
      evento.preventDefault();
      onCambio(moverRecorte(recorte, desplazamiento[0], desplazamiento[1], tamano));
    }
  };

  return (
    <div ref={contenedorRef} className="w-full">
      <div
        ref={escenarioRef}
        onPointerMove={alMover}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        className="relative mx-auto touch-none select-none overflow-hidden rounded"
        style={{ width: anchoPantalla, height: altoPantalla }}
      >
        <canvas
          ref={lienzoRef}
          role="img"
          aria-label="Imagen a recortar"
          className="block"
          style={{ width: anchoPantalla, height: altoPantalla }}
        />
        <div
          role="group"
          tabIndex={0}
          aria-label={`Zona de recorte de ${recorte.ancho} por ${recorte.alto} píxeles. Usa las flechas para moverla.`}
          data-modo="mover"
          onPointerDown={alIniciar}
          onKeyDown={alTeclear}
          className="absolute cursor-move outline-2 outline-white focus-visible:outline-indigo-400"
          style={{
            left: recorte.x * escala,
            top: recorte.y * escala,
            width: recorte.ancho * escala,
            height: recorte.alto * escala,
            boxShadow: "0 0 0 9999px rgba(9, 9, 11, 0.6)",
            outlineStyle: "solid",
          }}
        >
          <span aria-hidden="true" className="absolute inset-y-0 left-1/3 w-px bg-white/50" />
          <span aria-hidden="true" className="absolute inset-y-0 left-2/3 w-px bg-white/50" />
          <span aria-hidden="true" className="absolute inset-x-0 top-1/3 h-px bg-white/50" />
          <span aria-hidden="true" className="absolute inset-x-0 top-2/3 h-px bg-white/50" />
          {ESQUINAS.map(({ esquina, clase, cursor, etiqueta }) => (
            <span
              key={esquina}
              title={`Redimensionar desde la esquina ${etiqueta}`}
              aria-hidden="true"
              data-modo={esquina}
              onPointerDown={alIniciar}
              className={`absolute h-4 w-4 rounded-[3px] bg-white shadow ${clase} ${cursor}`}
            />
          ))}
          <span className="pointer-events-none absolute left-2 top-2 rounded-md bg-zinc-950/75 px-2 py-0.5 text-xs font-medium text-white">
            {recorte.ancho} × {recorte.alto} px
          </span>
        </div>
      </div>
    </div>
  );
}
