"use client";

import { useRef, useState } from "react";
import type { PointerEvent as EventoPuntero } from "react";
import { cssDeParadas, ordenarParadas, paradaEn } from "../lib/svgDegradados";
import type { TipoPintura } from "../lib/svgApariencia";
import type { Degradado, ParadaDegradado } from "../lib/svgDegradados";
import { CampoNumero, CLASE_BOTON, Segmentos } from "./ControlesPanel";
import type { OpcionSegmentos } from "./ControlesPanel";

const OPCIONES_PINTURA: readonly OpcionSegmentos<TipoPintura>[] = [
  { id: "sin", etiqueta: "Sin" },
  { id: "plano", etiqueta: "Plano" },
  { id: "lineal", etiqueta: "Lineal" },
  { id: "radial", etiqueta: "Radial" },
];

/** Fondo a cuadros para ver la transparencia de las paradas. */
const FONDO_CUADROS: string = "repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%) 0 0 / 10px 10px";

const DECIMALES: number = 1000;

export interface EditorPinturaProps {
  etiqueta: string;
  color: string | null;
  sin: boolean;
  degradado: Degradado | null;
  /** Color plano. */
  onColor: (color: string) => void;
  onTipo: (tipo: TipoPintura) => void;
  /** `geometria`: cambió la dirección (no solo las paradas). */
  onDegradado: (degradado: Degradado, geometria: boolean, grupo: string) => void;
}

function tipoActual(sin: boolean, degradado: Degradado | null): TipoPintura {
  if (degradado) {
    return degradado.tipo;
  }
  return sin ? "sin" : "plano";
}

interface Arrastre {
  base: ParadaDegradado[];
  indice: number;
}

/** Barra con las paradas: clic en la barra añade una, arrastrar una la mueve. */
function BarraParadas({
  degradado,
  elegida,
  onElegir,
  onParadas,
}: {
  degradado: Degradado;
  elegida: number;
  onElegir: (indice: number) => void;
  onParadas: (paradas: ParadaDegradado[], elegida: number, grupo: string) => void;
}): React.JSX.Element {
  const barraRef = useRef<HTMLDivElement>(null);
  const arrastreRef = useRef<Arrastre | null>(null);
  const paradas: ParadaDegradado[] = ordenarParadas(degradado.paradas);

  const posicionDe = (clientX: number): number => {
    const caja: DOMRect | undefined = barraRef.current?.getBoundingClientRect();
    if (!caja || caja.width === 0) {
      return 0;
    }
    return Math.round(Math.min(1, Math.max(0, (clientX - caja.left) / caja.width)) * DECIMALES) / DECIMALES;
  };

  const moverA = (clientX: number): void => {
    const arrastre: Arrastre | null = arrastreRef.current;
    if (!arrastre) {
      return;
    }
    const movida: ParadaDegradado = { ...arrastre.base[arrastre.indice], posicion: posicionDe(clientX) };
    const nuevas: ParadaDegradado[] = arrastre.base.map((parada: ParadaDegradado, indice: number) =>
      indice === arrastre.indice ? movida : parada,
    );
    const ordenadas: ParadaDegradado[] = ordenarParadas(nuevas);
    onParadas(ordenadas, ordenadas.indexOf(movida), `degradado:${degradado.id}:mover`);
  };

  const pulsarBarra = (evento: EventoPuntero<HTMLDivElement>): void => {
    if (evento.target !== evento.currentTarget) {
      return;
    }
    const nueva: ParadaDegradado = paradaEn(paradas, posicionDe(evento.clientX));
    const ordenadas: ParadaDegradado[] = ordenarParadas([...paradas, nueva]);
    onParadas(ordenadas, ordenadas.indexOf(nueva), `degradado:${degradado.id}:anadir`);
  };

  const soltar = (): void => {
    arrastreRef.current = null;
  };

  return (
    <div className="px-1.5">
      <div
        ref={barraRef}
        onPointerDown={pulsarBarra}
        title="Clic para añadir una parada"
        className="relative h-5 cursor-copy rounded border border-black/[.15] dark:border-white/[.2]"
        style={{ background: `${cssDeParadas(paradas)}, ${FONDO_CUADROS}` }}
      >
        {paradas.map((parada: ParadaDegradado, indice: number) => (
          <button
            key={indice}
            type="button"
            aria-label={`Parada ${indice + 1} (${Math.round(parada.posicion * 100)} %)`}
            aria-pressed={indice === elegida}
            onPointerDown={(evento): void => {
              evento.currentTarget.setPointerCapture(evento.pointerId);
              arrastreRef.current = { base: paradas, indice };
              onElegir(indice);
            }}
            onPointerMove={(evento): void => moverA(evento.clientX)}
            onPointerUp={soltar}
            onPointerCancel={soltar}
            className={`absolute top-1/2 h-6 w-3 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize rounded-sm border-2 shadow ${
              indice === elegida ? "border-indigo-600" : "border-white dark:border-zinc-200"
            }`}
            style={{ left: `${parada.posicion * 100}%`, backgroundColor: parada.color }}
          />
        ))}
      </div>
    </div>
  );
}

/** Relleno o trazo: sin, color plano, o degradado lineal/radial con sus paradas. */
export function EditorPintura({ etiqueta, color, sin, degradado, onColor, onTipo, onDegradado }: EditorPinturaProps): React.JSX.Element {
  const [elegidaPedida, setElegida] = useState<number>(0);
  const tipo: TipoPintura = tipoActual(sin, degradado);
  const paradas: ParadaDegradado[] = degradado ? ordenarParadas(degradado.paradas) : [];
  const elegida: number = Math.min(elegidaPedida, Math.max(0, paradas.length - 1));
  const parada: ParadaDegradado | undefined = paradas[elegida];

  const cambiarParadas = (nuevas: ParadaDegradado[], indice: number, grupo: string): void => {
    if (degradado) {
      setElegida(Math.max(0, indice));
      onDegradado({ ...degradado, paradas: nuevas }, false, grupo);
    }
  };

  const cambiarParada = (cambios: Partial<ParadaDegradado>, grupo: string): void => {
    cambiarParadas(
      paradas.map((actual: ParadaDegradado, indice: number) => (indice === elegida ? { ...actual, ...cambios } : actual)),
      elegida,
      grupo,
    );
  };

  return (
    <div className="flex flex-col gap-2 text-[12px] text-zinc-700 dark:text-zinc-300">
      <div className="flex items-center gap-2">
        <span className="w-14 shrink-0">{etiqueta}</span>
        <div className="flex-1">
          <Segmentos etiqueta={`Tipo de ${etiqueta.toLowerCase()}`} opciones={OPCIONES_PINTURA} valor={tipo} onCambiar={onTipo} />
        </div>
      </div>

      {tipo === "plano" && (
        <div className="flex items-center gap-2 pl-16">
          <input
            type="color"
            aria-label={`Color de ${etiqueta.toLowerCase()}`}
            value={color ?? "#000000"}
            onChange={(evento): void => onColor(evento.target.value)}
            className="h-6 w-10 cursor-pointer rounded border border-black/[.1] bg-transparent dark:border-white/[.15]"
          />
          <span className="tabular-nums text-zinc-500">{color ?? "color no plano"}</span>
        </div>
      )}

      {degradado && (
        <div className="flex flex-col gap-2 rounded-lg bg-zinc-50 p-2 dark:bg-zinc-900">
          <BarraParadas degradado={degradado} elegida={elegida} onElegir={setElegida} onParadas={cambiarParadas} />
          {parada && (
            <div className="flex items-center gap-2">
              <input
                type="color"
                aria-label="Color de la parada"
                value={parada.color}
                onChange={(evento): void => cambiarParada({ color: evento.target.value }, `degradado:${degradado.id}:color`)}
                className="h-6 w-8 shrink-0 cursor-pointer rounded border border-black/[.1] bg-transparent dark:border-white/[.15]"
              />
              <label className="flex min-w-0 flex-1 items-center gap-1.5" title="Opacidad de la parada">
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  aria-label="Opacidad de la parada"
                  value={parada.opacidad}
                  onChange={(evento): void =>
                    cambiarParada({ opacidad: Number(evento.target.value) }, `degradado:${degradado.id}:opacidad`)
                  }
                  className="min-w-0 flex-1"
                />
                <span className="w-8 text-right tabular-nums">{Math.round(parada.opacidad * 100)}%</span>
              </label>
              <button
                type="button"
                disabled={paradas.length <= 2}
                title="Quitar la parada"
                onClick={(): void =>
                  cambiarParadas(
                    paradas.filter((_: ParadaDegradado, indice: number) => indice !== elegida),
                    Math.max(0, elegida - 1),
                    `degradado:${degradado.id}:quitar`,
                  )
                }
                className={CLASE_BOTON}
              >
                Quitar
              </button>
            </div>
          )}
          {degradado.tipo === "lineal" && (
            <CampoNumero
              key={`angulo-${degradado.id}-${degradado.angulo}`}
              etiqueta="Ángulo (grados)"
              valor={degradado.angulo}
              min={-360}
              max={360}
              paso={15}
              onCambiar={(angulo: number): void =>
                onDegradado({ ...degradado, angulo: ((angulo % 360) + 360) % 360 }, true, `degradado:${degradado.id}:angulo`)
              }
            />
          )}
        </div>
      )}
    </div>
  );
}
