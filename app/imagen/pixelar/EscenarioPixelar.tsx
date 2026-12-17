"use client";

import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent } from "react";
import { Icono } from "../components/Iconos";
import { esZonaValida, normalizarRect } from "../lib/pixelar";
import type { EfectoPrivacidad, Punto } from "../lib/pixelar";
import { moverRecorte } from "../lib/recorte";
import type { Rect, Tamano } from "../lib/recorte";
import { aplicarEfectos } from "./efectos";

/** Alto máximo del escenario en pantalla (px CSS). */
const ALTO_MAXIMO: number = 560;

export interface ZonaPrivacidad {
  id: string;
  rect: Rect;
  /** "auto" si la detectó el modelo de caras; "manual" si la dibujó el usuario. */
  origen: "auto" | "manual";
}

type Arrastre =
  | { modo: "crear"; inicio: Punto }
  | { modo: "mover"; id: string; inicioX: number; inicioY: number; rectInicial: Rect };

interface EscenarioPixelarProps {
  bitmap: ImageBitmap;
  zonas: readonly ZonaPrivacidad[];
  seleccionadaId: string | null;
  efecto: EfectoPrivacidad;
  intensidad: number;
  onCrear: (rect: Rect) => void;
  onCambiar: (id: string, rect: Rect) => void;
  onSeleccionar: (id: string | null) => void;
  onBorrar: (id: string) => void;
}

/**
 * Vista previa con el efecto aplicado. Arrastrar sobre la imagen crea una zona;
 * arrastrar una zona la mueve; Supr la borra.
 */
export function EscenarioPixelar({
  bitmap,
  zonas,
  seleccionadaId,
  efecto,
  intensidad,
  onCrear,
  onCambiar,
  onSeleccionar,
  onBorrar,
}: EscenarioPixelarProps): React.JSX.Element {
  const contenedorRef = useRef<HTMLDivElement>(null);
  const escenarioRef = useRef<HTMLDivElement>(null);
  const lienzoRef = useRef<HTMLCanvasElement>(null);
  const arrastreRef = useRef<Arrastre | null>(null);
  const [anchoDisponible, setAnchoDisponible] = useState<number>(720);
  const [borrador, setBorrador] = useState<Rect | null>(null);

  const tamano: Tamano = { ancho: bitmap.width, alto: bitmap.height };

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

  const escala: number = Math.min(1, anchoDisponible / bitmap.width, ALTO_MAXIMO / bitmap.height);
  const anchoPantalla: number = Math.round(bitmap.width * escala);
  const altoPantalla: number = Math.round(bitmap.height * escala);

  useEffect(() => {
    const lienzo: HTMLCanvasElement | null = lienzoRef.current;
    const contexto: CanvasRenderingContext2D | null | undefined = lienzo?.getContext("2d");
    if (!lienzo || !contexto) {
      return;
    }
    const densidad: number = window.devicePixelRatio || 1;
    lienzo.width = Math.max(1, Math.round(anchoPantalla * densidad));
    lienzo.height = Math.max(1, Math.round(altoPantalla * densidad));
    contexto.imageSmoothingQuality = "high";
    contexto.drawImage(bitmap, 0, 0, lienzo.width, lienzo.height);
    aplicarEfectos(
      lienzo,
      zonas.map((zona: ZonaPrivacidad) => zona.rect),
      efecto,
      intensidad,
      lienzo.width / bitmap.width,
    );
  }, [bitmap, zonas, efecto, intensidad, anchoPantalla, altoPantalla]);

  const puntoEnImagen = (evento: PointerEvent<HTMLElement>): Punto => {
    const caja: DOMRect | undefined = escenarioRef.current?.getBoundingClientRect();
    return {
      x: (evento.clientX - (caja?.left ?? 0)) / escala,
      y: (evento.clientY - (caja?.top ?? 0)) / escala,
    };
  };

  /** El modo viene de `data-modo` del elemento pulsado: "crear" (fondo) o "mover" (una zona). */
  const alIniciar = (evento: PointerEvent<HTMLElement>): void => {
    if (evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    escenarioRef.current?.setPointerCapture(evento.pointerId);
    const id: string | undefined = evento.currentTarget.dataset.id;
    const zona: ZonaPrivacidad | undefined = zonas.find((candidata: ZonaPrivacidad) => candidata.id === id);
    if (evento.currentTarget.dataset.modo === "mover" && zona) {
      onSeleccionar(zona.id);
      arrastreRef.current = {
        modo: "mover",
        id: zona.id,
        inicioX: evento.clientX,
        inicioY: evento.clientY,
        rectInicial: zona.rect,
      };
      return;
    }
    onSeleccionar(null);
    arrastreRef.current = { modo: "crear", inicio: puntoEnImagen(evento) };
  };

  const alMover = (evento: PointerEvent<HTMLDivElement>): void => {
    const arrastre: Arrastre | null = arrastreRef.current;
    if (!arrastre) {
      return;
    }
    if (arrastre.modo === "crear") {
      setBorrador(normalizarRect(arrastre.inicio, puntoEnImagen(evento), tamano));
      return;
    }
    const dx: number = (evento.clientX - arrastre.inicioX) / escala;
    const dy: number = (evento.clientY - arrastre.inicioY) / escala;
    onCambiar(arrastre.id, moverRecorte(arrastre.rectInicial, dx, dy, tamano));
  };

  const terminar = (evento: PointerEvent<HTMLDivElement>): void => {
    const arrastre: Arrastre | null = arrastreRef.current;
    arrastreRef.current = null;
    setBorrador(null);
    if (arrastre?.modo === "crear" && evento.type === "pointerup") {
      const rect: Rect = normalizarRect(arrastre.inicio, puntoEnImagen(evento), tamano);
      if (esZonaValida(rect)) {
        onCrear(rect);
      }
    }
  };

  const alTeclear = (evento: KeyboardEvent<HTMLDivElement>): void => {
    const id: string | undefined = evento.currentTarget.dataset.id;
    const zona: ZonaPrivacidad | undefined = zonas.find((candidata: ZonaPrivacidad) => candidata.id === id);
    if (!zona) {
      return;
    }
    if (evento.key === "Delete" || evento.key === "Backspace") {
      evento.preventDefault();
      onBorrar(zona.id);
      return;
    }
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
      onCambiar(zona.id, moverRecorte(zona.rect, desplazamiento[0], desplazamiento[1], tamano));
    }
  };

  return (
    <div ref={contenedorRef} className="w-full">
      <div
        ref={escenarioRef}
        data-modo="crear"
        onPointerDown={alIniciar}
        onPointerMove={alMover}
        onPointerUp={terminar}
        onPointerCancel={terminar}
        className="relative mx-auto cursor-crosshair touch-none select-none overflow-hidden rounded"
        style={{ width: anchoPantalla, height: altoPantalla }}
      >
        <canvas
          ref={lienzoRef}
          role="img"
          aria-label="Vista previa con las zonas ocultas"
          className="block"
          style={{ width: anchoPantalla, height: altoPantalla }}
        />
        {zonas.map((zona: ZonaPrivacidad, indice: number) => {
          const activa: boolean = zona.id === seleccionadaId;
          return (
            <div
              key={zona.id}
              role="button"
              tabIndex={0}
              aria-pressed={activa}
              aria-label={`Zona ${indice + 1} de ${zona.rect.ancho} por ${zona.rect.alto} píxeles. Flechas para mover, Supr para borrar.`}
              data-modo="mover"
              data-id={zona.id}
              onPointerDown={alIniciar}
              onKeyDown={alTeclear}
              onFocus={(): void => onSeleccionar(zona.id)}
              className={`absolute cursor-move rounded-sm outline-2 outline-offset-0 focus-visible:outline-indigo-400 ${
                activa ? "outline-indigo-400" : zona.origen === "auto" ? "outline-white/80" : "outline-amber-300/90"
              }`}
              style={{
                left: zona.rect.x * escala,
                top: zona.rect.y * escala,
                width: zona.rect.ancho * escala,
                height: zona.rect.alto * escala,
                outlineStyle: activa ? "solid" : "dashed",
              }}
            >
              <span className="pointer-events-none absolute left-1 top-1 rounded bg-zinc-950/75 px-1.5 text-[11px] font-medium text-white">
                {indice + 1}
              </span>
              {activa && (
                <button
                  type="button"
                  aria-label={`Borrar zona ${indice + 1}`}
                  onPointerDown={(evento: PointerEvent<HTMLButtonElement>): void => evento.stopPropagation()}
                  onClick={(): void => onBorrar(zona.id)}
                  className="absolute -right-3 -top-3 flex h-6 w-6 items-center justify-center rounded-full bg-white text-zinc-900 shadow hover:bg-zinc-100"
                >
                  <Icono nombre="cerrar" tamano={14} />
                </button>
              )}
            </div>
          );
        })}
        {borrador && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute border-2 border-dashed border-indigo-300 bg-indigo-400/15"
            style={{
              left: borrador.x * escala,
              top: borrador.y * escala,
              width: borrador.ancho * escala,
              height: borrador.alto * escala,
            }}
          />
        )}
      </div>
    </div>
  );
}
