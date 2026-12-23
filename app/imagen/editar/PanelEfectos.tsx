"use client";

import { SOMBRA_INICIAL } from "../lib/svgFiltros";
import type { Efectos, EfectosElemento, Sombra } from "../lib/svgFiltros";
import { CLASE_BOTON, CLASE_CAMPO, CLASE_ETIQUETA, CampoNumero } from "./ControlesPanel";

interface PanelEfectosProps {
  fusion: string;
  efectos: EfectosElemento;
  onFusion: (modo: string) => void;
  /** `grupo` junta en un solo paso de historial los cambios seguidos de un mismo control. */
  onEfectos: (efectos: Efectos, grupo: string) => void;
}

interface ModoFusion {
  valor: string;
  nombre: string;
}

const MODOS_FUSION: readonly ModoFusion[] = [
  { valor: "normal", nombre: "Normal" },
  { valor: "multiply", nombre: "Multiplicar" },
  { valor: "screen", nombre: "Trama" },
  { valor: "overlay", nombre: "Superponer" },
  { valor: "darken", nombre: "Oscurecer" },
  { valor: "lighten", nombre: "Aclarar" },
  { valor: "color-dodge", nombre: "Sobreexponer color" },
  { valor: "color-burn", nombre: "Subexponer color" },
  { valor: "hard-light", nombre: "Luz fuerte" },
  { valor: "soft-light", nombre: "Luz suave" },
  { valor: "difference", nombre: "Diferencia" },
  { valor: "exclusion", nombre: "Exclusión" },
  { valor: "hue", nombre: "Tono" },
  { valor: "saturation", nombre: "Saturación" },
  { valor: "color", nombre: "Color" },
  { valor: "luminosity", nombre: "Luminosidad" },
];

const DESENFOQUE_MAXIMO: number = 20;

/** Modo de fusión, desenfoque y sombra paralela del elemento seleccionado. */
export function PanelEfectos({ fusion, efectos: leidos, onFusion, onEfectos }: PanelEfectosProps): React.JSX.Element {
  const { efectos, ajeno } = leidos;
  const sombra: Sombra | null = efectos.sombra;
  const cambiarSombra = (cambios: Partial<Sombra>, grupo: string): void =>
    onEfectos({ ...efectos, sombra: { ...(sombra ?? SOMBRA_INICIAL), ...cambios } }, grupo);

  return (
    <div className="flex flex-col gap-3">
      <label className={CLASE_ETIQUETA}>
        Fusión
        <select value={fusion} onChange={(evento): void => onFusion(evento.target.value)} className={CLASE_CAMPO}>
          {MODOS_FUSION.map(({ valor, nombre }: ModoFusion) => (
            <option key={valor} value={valor}>
              {nombre}
            </option>
          ))}
        </select>
      </label>

      {ajeno && (
        <p className="text-[12px] text-zinc-500">
          Tiene un filtro del archivo. Al cambiar los efectos se reemplaza.
        </p>
      )}

      <label className={CLASE_ETIQUETA}>
        Desenfoque {efectos.desenfoque}
        <input
          type="range"
          min={0}
          max={DESENFOQUE_MAXIMO}
          step={0.5}
          value={efectos.desenfoque}
          onChange={(evento): void => onEfectos({ ...efectos, desenfoque: Number(evento.target.value) }, "efectos:desenfoque")}
          className="h-6"
        />
      </label>

      <label className="flex items-center gap-2 text-[12px] text-zinc-700 dark:text-zinc-300">
        <input
          type="checkbox"
          checked={sombra !== null}
          onChange={(evento): void =>
            onEfectos({ ...efectos, sombra: evento.target.checked ? SOMBRA_INICIAL : null }, "efectos:sombra")
          }
        />
        Sombra paralela
      </label>

      {sombra && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-2 gap-2">
            <CampoNumero etiqueta="X" valor={sombra.dx} min={-1000} paso={1} onCambiar={(dx: number): void => cambiarSombra({ dx }, "efectos:sombra-x")} />
            <CampoNumero etiqueta="Y" valor={sombra.dy} min={-1000} paso={1} onCambiar={(dy: number): void => cambiarSombra({ dy }, "efectos:sombra-y")} />
          </div>
          <label className={CLASE_ETIQUETA}>
            Difuminado {sombra.desenfoque}
            <input
              type="range"
              min={0}
              max={DESENFOQUE_MAXIMO}
              step={0.5}
              value={sombra.desenfoque}
              onChange={(evento): void => cambiarSombra({ desenfoque: Number(evento.target.value) }, "efectos:sombra-desenfoque")}
              className="h-6"
            />
          </label>
          <div className="grid grid-cols-[auto_1fr] items-end gap-2">
            <label className={CLASE_ETIQUETA}>
              Color
              <input
                type="color"
                value={/^#[0-9a-f]{6}$/i.test(sombra.color) ? sombra.color : "#000000"}
                onChange={(evento): void => cambiarSombra({ color: evento.target.value }, "efectos:sombra-color")}
                className="h-7 w-10 cursor-pointer rounded-md border border-black/[.1] dark:border-white/[.15]"
              />
            </label>
            <label className={CLASE_ETIQUETA}>
              Opacidad {Math.round(sombra.opacidad * 100)} %
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={sombra.opacidad}
                onChange={(evento): void => cambiarSombra({ opacidad: Number(evento.target.value) }, "efectos:sombra-opacidad")}
                className="h-6"
              />
            </label>
          </div>
        </div>
      )}

      {(efectos.desenfoque > 0 || sombra !== null || ajeno) && (
        <button type="button" onClick={(): void => onEfectos({ desenfoque: 0, sombra: null }, "efectos:quitar")} className={CLASE_BOTON}>
          Quitar efectos
        </button>
      )}
    </div>
  );
}
