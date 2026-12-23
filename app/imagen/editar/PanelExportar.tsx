"use client";

import { useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import type { OpcionSegmento } from "../components/GrupoSegmentado";
import { Icono } from "../components/Iconos";
import type { TipoImagenSalida } from "../lib/archivos";
import type { Tamano } from "../lib/recorte";
import { tamanoExportacion } from "../lib/svg";
import type { Mesa } from "../lib/svgMesas";

export type FormatoExportacion = "svg" | TipoImagenSalida;
type IdEscala = "1" | "2" | "4";

/** Qué se exporta: el dibujo entero, una mesa (por índice) o todas las mesas en un ZIP. */
export type AreaExportacion =
  | { tipo: "dibujo" }
  | { tipo: "seleccion" }
  | { tipo: "mesa"; indice: number }
  | { tipo: "todas" };

const AREA_DIBUJO: string = "dibujo";
const AREA_SELECCION: string = "seleccion";
const AREA_TODAS: string = "todas";

const FORMATOS: readonly OpcionSegmento<FormatoExportacion>[] = [
  { id: "svg", etiqueta: "SVG" },
  { id: "image/png", etiqueta: "PNG" },
  { id: "image/webp", etiqueta: "WEBP" },
  { id: "image/jpeg", etiqueta: "JPG" },
];

const ESCALAS: readonly OpcionSegmento<IdEscala>[] = [
  { id: "1", etiqueta: "1×" },
  { id: "2", etiqueta: "2×" },
  { id: "4", etiqueta: "4×" },
];

interface PanelExportarProps {
  tamano: Tamano;
  mesas: readonly Mesa[];
  /** Tamaño en píxeles de cada mesa. */
  tamanosMesas: readonly Tamano[];
  haySeleccion: boolean;
  exportando: boolean;
  /** `nativo`: SVG sin datos del editor (solo con formato SVG). */
  onExportar: (formato: FormatoExportacion, escala: number, area: AreaExportacion, nativo: boolean) => void;
}

function leerArea(valor: string, mesas: number, haySeleccion: boolean): AreaExportacion {
  if (valor === AREA_TODAS && mesas > 0) {
    return { tipo: "todas" };
  }
  if (valor === AREA_SELECCION && haySeleccion) {
    return { tipo: "seleccion" };
  }
  const indice: number = Number(valor);
  return Number.isInteger(indice) && indice >= 0 && indice < mesas ? { tipo: "mesa", indice } : { tipo: "dibujo" };
}

/** Descarga como SVG o como imagen PNG/WEBP/JPG a la escala elegida. */
export function PanelExportar({
  tamano,
  mesas,
  tamanosMesas,
  haySeleccion,
  exportando,
  onExportar,
}: PanelExportarProps): React.JSX.Element {
  const [formato, setFormato] = useState<FormatoExportacion>("svg");
  const [escala, setEscala] = useState<IdEscala>("1");
  const [valorArea, setValorArea] = useState<string>(AREA_DIBUJO);
  const [nativo, setNativo] = useState<boolean>(false);
  const area: AreaExportacion = leerArea(valorArea, mesas.length, haySeleccion);
  const raster: boolean = formato !== "svg";
  const base: Tamano = area.tipo === "mesa" ? (tamanosMesas[area.indice] ?? tamano) : tamano;
  const destino: Tamano = raster ? tamanoExportacion(base, Number(escala)) : base;

  return (
    <div className="flex flex-col gap-3">
      {(mesas.length > 0 || haySeleccion) && (
        <label className="flex flex-col gap-1.5 text-[13px] text-zinc-600 dark:text-zinc-400">
          Área
          <select
            value={area.tipo === "mesa" ? String(area.indice) : area.tipo}
            onChange={(evento): void => setValorArea(evento.target.value)}
            className="h-7 rounded-md border border-black/[.1] bg-background px-2 text-[12px] font-medium text-black dark:border-white/[.15] dark:text-zinc-50"
          >
            <option value={AREA_DIBUJO}>Todo el dibujo</option>
            {haySeleccion && <option value={AREA_SELECCION}>Solo lo seleccionado</option>}
            {mesas.map((mesa: Mesa, indice: number) => (
              <option key={indice} value={String(indice)}>
                {mesa.nombre}
              </option>
            ))}
            {mesas.length > 0 && <option value={AREA_TODAS}>Todas las mesas (ZIP)</option>}
          </select>
        </label>
      )}
      <GrupoSegmentado etiqueta="Formato" opciones={FORMATOS} valor={formato} onCambio={setFormato} columnas={4} />
      {!raster && (
        <label
          className="flex items-start gap-2 text-[12px] text-zinc-700 dark:text-zinc-300"
          title="Sin datos del editor (objetos, mesas, nombres de capa) y con cada símbolo convertido en copia normal: para usarlo en otros programas o en la web."
        >
          <input
            type="checkbox"
            checked={nativo}
            onChange={(evento): void => setNativo(evento.target.checked)}
            className="mt-0.5 accent-indigo-600"
          />
          <span>
            SVG nativo
            <span className="block text-[11px] text-zinc-500 dark:text-zinc-400">Sin datos del editor; no se puede volver a editar igual.</span>
          </span>
        </label>
      )}
      {raster && (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
            {area.tipo === "todas"
              ? `Escala · ${escala}× cada mesa`
              : area.tipo === "seleccion"
                ? `Escala · ${escala}× la selección`
                : `Escala · ${destino.ancho} × ${destino.alto} px`}
          </span>
          <GrupoSegmentado etiqueta="Escala" opciones={ESCALAS} valor={escala} onCambio={setEscala} columnas={3} />
        </div>
      )}
      <button
        type="button"
        disabled={exportando}
        onClick={(): void => onExportar(formato, raster ? Number(escala) : 1, area, !raster && nativo)}
        className="flex h-8 items-center justify-center gap-2 rounded-md bg-foreground text-[12px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
      >
        <Icono nombre="descargar" tamano={18} />
        {exportando ? "Generando..." : "Descargar"}
      </button>
    </div>
  );
}
