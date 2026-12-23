"use client";

import { useState } from "react";
import { anguloReparto, MAXIMO_COPIAS } from "../lib/svgRepetir";
import type { ModoRepeticion, OpcionesRepeticion } from "../lib/svgRepetir";
import type { EjeVolteo } from "../lib/svgTransformacion";
import { CLASE_BOTON, CLASE_CAMPO, CLASE_ETIQUETA, CampoNumero } from "./ControlesPanel";

/** Punto alrededor del que se giran o reflejan las copias (el punto, en unidades del dibujo). */
export type Pivote = { tipo: "seleccion" } | { tipo: "dibujo" } | { tipo: "punto"; x: number; y: number };

type TipoPivote = Pivote["tipo"];

interface PanelRepetirProps {
  onRepetir: (opciones: OpcionesRepeticion, pivote: Pivote) => void;
}

const COPIAS_INICIALES: number = 5;

/** Copias giradas alrededor de un punto o reflejadas en un eje que pasa por él. */
export function PanelRepetir({ onRepetir }: PanelRepetirProps): React.JSX.Element {
  const [modo, setModo] = useState<ModoRepeticion>("girar");
  const [copias, setCopias] = useState<number>(COPIAS_INICIALES);
  const [angulo, setAngulo] = useState<number>(anguloReparto(COPIAS_INICIALES));
  const [eje, setEje] = useState<EjeVolteo>("horizontal");
  const [tipoPivote, setTipoPivote] = useState<TipoPivote>("seleccion");
  const [punto, setPunto] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const pivote: Pivote = tipoPivote === "punto" ? { tipo: "punto", ...punto } : { tipo: tipoPivote };

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-2 gap-2">
        <label className={CLASE_ETIQUETA}>
          Copias
          <select value={modo} onChange={(evento): void => setModo(evento.target.value as ModoRepeticion)} className={CLASE_CAMPO}>
            <option value="girar">Girar</option>
            <option value="reflejar">Reflejar</option>
          </select>
        </label>
        <label className={CLASE_ETIQUETA}>
          Alrededor de
          <select value={tipoPivote} onChange={(evento): void => setTipoPivote(evento.target.value as TipoPivote)} className={CLASE_CAMPO}>
            <option value="seleccion">Centro de la selección</option>
            <option value="dibujo">Centro del dibujo</option>
            <option value="punto">Un punto</option>
          </select>
        </label>
      </div>

      {tipoPivote === "punto" && (
        <div className="grid grid-cols-2 gap-2">
          <CampoNumero etiqueta="X" valor={punto.x} min={-100000} paso={1} onCambiar={(x: number): void => setPunto({ ...punto, x })} />
          <CampoNumero etiqueta="Y" valor={punto.y} min={-100000} paso={1} onCambiar={(y: number): void => setPunto({ ...punto, y })} />
        </div>
      )}

      {modo === "girar" ? (
        <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <CampoNumero
            etiqueta="Número"
            valor={copias}
            min={1}
            max={MAXIMO_COPIAS}
            paso={1}
            onCambiar={(valor: number): void => setCopias(Math.round(valor))}
          />
          <CampoNumero etiqueta="Ángulo °" valor={angulo} min={-360} max={360} paso={1} onCambiar={setAngulo} />
          <button
            type="button"
            title="Repartir las copias en una vuelta completa"
            onClick={(): void => setAngulo(anguloReparto(copias))}
            className={CLASE_BOTON}
          >
            360°
          </button>
        </div>
      ) : (
        <label className={CLASE_ETIQUETA}>
          Eje
          <select value={eje} onChange={(evento): void => setEje(evento.target.value as EjeVolteo)} className={CLASE_CAMPO}>
            <option value="horizontal">Vertical (izquierda ⇄ derecha)</option>
            <option value="vertical">Horizontal (arriba ⇄ abajo)</option>
          </select>
        </label>
      )}

      <button type="button" onClick={(): void => onRepetir({ modo, copias, angulo, eje }, pivote)} className={CLASE_BOTON}>
        {modo === "girar" ? `Crear ${copias} ${copias === 1 ? "copia" : "copias"}` : "Crear copia reflejada"}
      </button>
    </div>
  );
}
