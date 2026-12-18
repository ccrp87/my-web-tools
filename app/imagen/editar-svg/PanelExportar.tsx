"use client";

import { useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import type { OpcionSegmento } from "../components/GrupoSegmentado";
import { Icono } from "../components/Iconos";
import type { TipoImagenSalida } from "../lib/archivos";
import type { Tamano } from "../lib/recorte";
import { tamanoExportacion } from "../lib/svg";

export type FormatoExportacion = "svg" | TipoImagenSalida;
type IdEscala = "1" | "2" | "4";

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
  exportando: boolean;
  onExportar: (formato: FormatoExportacion, tamano: Tamano) => void;
}

/** Descarga como SVG o como imagen PNG/WEBP/JPG a la escala elegida. */
export function PanelExportar({ tamano, exportando, onExportar }: PanelExportarProps): React.JSX.Element {
  const [formato, setFormato] = useState<FormatoExportacion>("svg");
  const [escala, setEscala] = useState<IdEscala>("1");
  const raster: boolean = formato !== "svg";
  const destino: Tamano = raster ? tamanoExportacion(tamano, Number(escala)) : tamano;

  return (
    <div className="flex flex-col gap-3">
      <GrupoSegmentado etiqueta="Formato" opciones={FORMATOS} valor={formato} onCambio={setFormato} columnas={4} />
      {raster && (
        <div className="flex flex-col gap-2">
          <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
            Escala · {destino.ancho} × {destino.alto} px
          </span>
          <GrupoSegmentado etiqueta="Escala" opciones={ESCALAS} valor={escala} onCambio={setEscala} columnas={3} />
        </div>
      )}
      <button
        type="button"
        disabled={exportando}
        onClick={(): void => onExportar(formato, destino)}
        className="flex h-12 items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
      >
        <Icono nombre="descargar" tamano={18} />
        {exportando ? "Generando..." : "Descargar"}
      </button>
    </div>
  );
}
