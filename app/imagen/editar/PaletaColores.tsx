"use client";

import type { ColorSvg } from "../lib/svgColores";

interface PaletaColoresProps {
  colores: readonly ColorSvg[];
  /** Sustituye el color `clave` por `nuevoHex`; `grupo` agrupa el arrastre del selector en un paso. */
  onCambiar: (clave: string, nuevoHex: string, grupo: string) => void;
}

let contextoColor: CanvasRenderingContext2D | null = null;

/** Convierte cualquier color CSS ("red", "hsl(...)") a #rrggbb con ayuda del canvas. */
function hexDeCss(css: string): string {
  contextoColor ??= document.createElement("canvas").getContext("2d");
  if (!contextoColor) {
    return "#000000";
  }
  contextoColor.fillStyle = "#000000";
  contextoColor.fillStyle = css;
  const normalizado: string = contextoColor.fillStyle;
  if (normalizado.startsWith("#")) {
    return normalizado;
  }
  const canales: number[] = (normalizado.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
  return `#${canales.map((canal: number) => Math.round(canal).toString(16).padStart(2, "0")).join("")}`;
}

function hexDeColor(color: ColorSvg): string {
  return color.clave.startsWith("#") ? color.clave.slice(0, 7) : hexDeCss(color.css);
}

/** Colores del SVG; al elegir uno nuevo se sustituye en todo el archivo. */
export function PaletaColores({ colores, onCambiar }: PaletaColoresProps): React.JSX.Element {
  if (colores.length === 0) {
    return <p className="text-[13px] text-zinc-600 dark:text-zinc-400">El SVG no declara colores de relleno ni de trazo.</p>;
  }
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(64px,1fr))] gap-2">
      {colores.map((color: ColorSvg, indice: number) => (
        // La posición es estable mientras se arrastra el selector; la clave cambia con cada color.
        <li key={indice}>
          <label
            title={`${color.clave} · ${color.usos} ${color.usos === 1 ? "uso" : "usos"}`}
            className="relative flex cursor-pointer flex-col items-center gap-1 rounded-lg p-1.5 hover:bg-black/[.04] dark:hover:bg-white/[.06]"
          >
            <span
              className="h-9 w-full rounded-md border border-black/[.15] dark:border-white/[.2]"
              style={{ background: color.clave.startsWith("#") ? color.clave : color.css }}
            />
            <span className="w-full truncate text-center font-mono text-[11px] text-zinc-600 dark:text-zinc-400">
              {color.clave}
            </span>
            <input
              type="color"
              aria-label={`Cambiar el color ${color.clave}`}
              value={hexDeColor(color)}
              onChange={(evento): void => onCambiar(color.clave, evento.target.value, `color:${indice}`)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
        </li>
      ))}
    </ul>
  );
}
