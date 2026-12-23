"use client";

import { Icono } from "../components/Iconos";
import { FUENTES, fuenteDe } from "../lib/svgTexto";
import type { AlineacionTexto, FuenteDisponible } from "../lib/svgTexto";
import { CampoNumero, CLASE_CAMPO, CLASE_ETIQUETA, Segmentos } from "./ControlesPanel";
import type { OpcionSegmentos } from "./ControlesPanel";
import type { FuenteSeleccion } from "./tipos";

const OPCIONES_ALINEACION: readonly OpcionSegmentos<AlineacionTexto>[] = [
  { id: "start", etiqueta: "Alinear a la izquierda", contenido: <Icono nombre="textoIzquierda" tamano={14} /> },
  { id: "middle", etiqueta: "Centrar", contenido: <Icono nombre="textoCentro" tamano={14} /> },
  { id: "end", etiqueta: "Alinear a la derecha", contenido: <Icono nombre="textoDerecha" tamano={14} /> },
];

/** Peso a partir del cual se considera negrita. */
const PESO_NEGRITA: number = 600;

interface PanelTextoProps {
  fuente: FuenteSeleccion;
  /** Contenido editable (líneas separadas por saltos); `null` si el texto tiene otra estructura. */
  texto: string | null;
  /** Fuente que se está descargando, si hay. */
  cargandoFuente: string | null;
  onEstilo: (propiedad: string, valor: string | null, grupo: string) => void;
  onFuente: (fuente: FuenteDisponible) => void;
  onTexto: (contenido: string) => void;
}

/** Contenido, familia, tamaño, negrita, cursiva y alineación de un texto. */
export function PanelTexto({ fuente, texto, cargandoFuente, onEstilo, onFuente, onTexto }: PanelTextoProps): React.JSX.Element {
  const actual: FuenteDisponible | null = fuenteDe(fuente.familia);
  const negrita: boolean = fuente.peso >= PESO_NEGRITA;
  return (
    <div className="flex flex-col gap-2">
      {texto !== null && (
        <label className={CLASE_ETIQUETA}>
          Texto
          <textarea
            value={texto}
            rows={Math.min(6, Math.max(2, texto.split("\n").length))}
            onChange={(evento): void => onTexto(evento.target.value)}
            className={`${CLASE_CAMPO} h-auto resize-y py-1`}
          />
        </label>
      )}
      <div className="grid grid-cols-[1fr_5rem] gap-2">
        <label className={CLASE_ETIQUETA}>
          Fuente {cargandoFuente && <span className="text-zinc-500">(cargando {cargandoFuente}…)</span>}
          <select
            value={actual?.familia ?? ""}
            onChange={(evento): void => {
              const elegida: FuenteDisponible | undefined = FUENTES.find(
                (opcion: FuenteDisponible) => opcion.familia === evento.target.value,
              );
              if (elegida) {
                onFuente(elegida);
              }
            }}
            className={CLASE_CAMPO}
          >
            {!actual && (
              <option value="" disabled>
                {fuente.familia}
              </option>
            )}
            <optgroup label="Genéricas y del sistema">
              {FUENTES.filter((opcion: FuenteDisponible) => !opcion.google).map((opcion: FuenteDisponible) => (
                <option key={opcion.familia} value={opcion.familia}>
                  {opcion.nombre}
                </option>
              ))}
            </optgroup>
            <optgroup label="Google Fonts (se incrustan)">
              {FUENTES.filter((opcion: FuenteDisponible) => opcion.google).map((opcion: FuenteDisponible) => (
                <option key={opcion.familia} value={opcion.familia}>
                  {opcion.nombre}
                </option>
              ))}
            </optgroup>
          </select>
        </label>
        <CampoNumero
          key={`fuente-${fuente.tamano}`}
          etiqueta="Tamaño"
          valor={fuente.tamano}
          min={0.1}
          paso={1}
          onCambiar={(valor: number): void => onEstilo("font-size", String(valor), "estilo:font-size")}
        />
      </div>
      <div className="flex items-center gap-2">
        <div className="flex rounded-md border border-black/[.1] p-0.5 dark:border-white/[.15]">
          <button
            type="button"
            aria-pressed={negrita}
            title="Negrita"
            onClick={(): void => onEstilo("font-weight", negrita ? null : "700", "estilo:font-weight")}
            className={`h-6 w-7 rounded text-[12px] font-bold ${negrita ? "bg-foreground text-background" : "hover:bg-black/[.05] dark:hover:bg-white/[.08]"}`}
          >
            N
          </button>
          <button
            type="button"
            aria-pressed={fuente.cursiva}
            title="Cursiva"
            onClick={(): void => onEstilo("font-style", fuente.cursiva ? null : "italic", "estilo:font-style")}
            className={`h-6 w-7 rounded font-serif text-[13px] italic ${fuente.cursiva ? "bg-foreground text-background" : "hover:bg-black/[.05] dark:hover:bg-white/[.08]"}`}
          >
            K
          </button>
        </div>
        <div className="flex-1">
          <Segmentos
            etiqueta="Alineación del texto"
            opciones={OPCIONES_ALINEACION}
            valor={fuente.alineacion}
            onCambiar={(valor: AlineacionTexto): void => onEstilo("text-anchor", valor === "start" ? null : valor, "estilo:text-anchor")}
          />
        </div>
      </div>
    </div>
  );
}
