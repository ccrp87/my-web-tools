"use client";

import { patronDiscontinuo, TIPOS_DISCONTINUO, tipoDiscontinuo } from "../lib/svgTrazoAvanzado";
import type { ExtremoTrazo, TipoDiscontinuo, UnionTrazo } from "../lib/svgTrazoAvanzado";
import { CampoNumero, CLASE_CAMPO, CLASE_ETIQUETA, Segmentos } from "./ControlesPanel";
import type { OpcionSegmentos } from "./ControlesPanel";
import type { EstiloSeleccion } from "./tipos";

const OPCIONES_EXTREMO: readonly OpcionSegmentos<ExtremoTrazo>[] = [
  { id: "butt", etiqueta: "Plano" },
  { id: "round", etiqueta: "Redondo" },
  { id: "square", etiqueta: "Cuadrado" },
];

const OPCIONES_UNION: readonly OpcionSegmentos<UnionTrazo>[] = [
  { id: "miter", etiqueta: "Inglete" },
  { id: "round", etiqueta: "Redonda" },
  { id: "bevel", etiqueta: "Bisel" },
];

interface PanelTrazoProps {
  estilo: EstiloSeleccion;
  onEstilo: (propiedad: string, valor: string | null, grupo: string) => void;
  onFlechas: (inicio: boolean, fin: boolean) => void;
}

/** Grosor, discontinuo, extremos, esquinas y flechas del trazo. */
export function PanelTrazo({ estilo, onEstilo, onFlechas }: PanelTrazoProps): React.JSX.Element {
  const discontinuo: TipoDiscontinuo | "personalizado" = tipoDiscontinuo(estilo.discontinuo, estilo.grosor);
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <CampoNumero
          key={`grosor-${estilo.grosor}`}
          etiqueta="Grosor"
          valor={estilo.grosor}
          min={0}
          paso={0.5}
          onCambiar={(valor: number): void => onEstilo("stroke-width", String(valor), "estilo:stroke-width")}
        />
        <label className={CLASE_ETIQUETA}>
          Línea
          <select
            value={discontinuo}
            onChange={(evento): void => {
              const tipo: TipoDiscontinuo = evento.target.value as TipoDiscontinuo;
              onEstilo("stroke-dasharray", patronDiscontinuo(tipo, estilo.grosor), "estilo:stroke-dasharray");
            }}
            className={CLASE_CAMPO}
          >
            {TIPOS_DISCONTINUO.map(({ tipo, nombre }) => (
              <option key={tipo} value={tipo}>
                {nombre}
              </option>
            ))}
            {discontinuo === "personalizado" && (
              <option value="personalizado" disabled>
                Personalizado ({estilo.discontinuo})
              </option>
            )}
          </select>
        </label>
      </div>
      <div className="grid grid-cols-[3.5rem_1fr] items-center gap-x-2 gap-y-1.5 text-[12px] text-zinc-700 dark:text-zinc-300">
        <span>Extremos</span>
        <Segmentos
          etiqueta="Extremos del trazo"
          opciones={OPCIONES_EXTREMO}
          valor={estilo.extremo}
          onCambiar={(valor: ExtremoTrazo): void => onEstilo("stroke-linecap", valor === "butt" ? null : valor, "estilo:stroke-linecap")}
        />
        <span>Esquinas</span>
        <Segmentos
          etiqueta="Esquinas del trazo"
          opciones={OPCIONES_UNION}
          valor={estilo.union}
          onCambiar={(valor: UnionTrazo): void => onEstilo("stroke-linejoin", valor === "miter" ? null : valor, "estilo:stroke-linejoin")}
        />
      </div>
      {estilo.admiteFlechas && (
        <div className="flex items-center gap-3 text-[12px] text-zinc-700 dark:text-zinc-300">
          <span className="w-14">Flechas</span>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={estilo.flechaInicio}
              onChange={(evento): void => onFlechas(evento.target.checked, estilo.flechaFin)}
            />
            inicio
          </label>
          <label className="flex items-center gap-1">
            <input
              type="checkbox"
              checked={estilo.flechaFin}
              onChange={(evento): void => onFlechas(estilo.flechaInicio, evento.target.checked)}
            />
            final
          </label>
        </div>
      )}
    </div>
  );
}
