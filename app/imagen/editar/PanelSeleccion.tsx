"use client";

import { Icono } from "../components/Iconos";
import type { PropiedadPintura, TipoPintura } from "../lib/svgApariencia";
import type { Degradado } from "../lib/svgDegradados";
import type { FuenteDisponible } from "../lib/svgTexto";
import { CLASE_BOTON, CLASE_ETIQUETA } from "./ControlesPanel";
import { EditorPintura } from "./EditorPintura";
import { PanelTexto } from "./PanelTexto";
import { PanelTrazo } from "./PanelTrazo";
import type { EstiloSeleccion } from "./tipos";

export type AccionNodo = "eliminar" | "dividir" | "curva" | "recta";

/** Qué acciones admite el nodo elegido; `null` si no hay ninguno. */
export type AccionesNodo = Readonly<Record<AccionNodo, boolean>>;

interface PanelSeleccionProps {
  estilo: EstiloSeleccion;
  modoNodos: boolean;
  accionesNodo: AccionesNodo | null;
  cargandoFuente: string | null;
  /** Cambia una propiedad de presentación; `null` la deja sin valor («none» se pasa como texto). */
  onEstilo: (propiedad: string, valor: string | null, grupo: string) => void;
  onPintura: (propiedad: PropiedadPintura, tipo: TipoPintura) => void;
  onDegradado: (degradado: Degradado, geometria: boolean, grupo: string) => void;
  onFlechas: (inicio: boolean, fin: boolean) => void;
  onFuente: (fuente: FuenteDisponible) => void;
  onTexto: (contenido: string) => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onConvertir: () => void;
  onNodo: (accion: AccionNodo) => void;
}

const ETIQUETAS_NODO: Readonly<Record<AccionNodo, string>> = {
  eliminar: "Quitar nodo",
  dividir: "Añadir nodo",
  curva: "A curva",
  recta: "A recta",
};

/** Estilo, texto y acciones del elemento seleccionado (y de su nodo en modo nodos). */
export function PanelSeleccion({
  estilo,
  modoNodos,
  accionesNodo,
  cargandoFuente,
  onEstilo,
  onPintura,
  onDegradado,
  onFlechas,
  onFuente,
  onTexto,
  onDuplicar,
  onEliminar,
  onConvertir,
  onNodo,
}: PanelSeleccionProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <EditorPintura
        key={`relleno-${estilo.degradadoRelleno?.id ?? ""}`}
        etiqueta="Relleno"
        color={estilo.relleno}
        sin={estilo.sinRelleno}
        degradado={estilo.degradadoRelleno}
        onColor={(color: string): void => onEstilo("fill", color, "estilo:fill")}
        onTipo={(tipo: TipoPintura): void => onPintura("fill", tipo)}
        onDegradado={onDegradado}
      />
      <EditorPintura
        key={`trazo-${estilo.degradadoTrazo?.id ?? ""}`}
        etiqueta="Trazo"
        color={estilo.trazo}
        sin={estilo.sinTrazo}
        degradado={estilo.degradadoTrazo}
        onColor={(color: string): void => onEstilo("stroke", color, "estilo:stroke")}
        onTipo={(tipo: TipoPintura): void => onPintura("stroke", tipo)}
        onDegradado={onDegradado}
      />
      {!estilo.sinTrazo && <PanelTrazo estilo={estilo} onEstilo={onEstilo} onFlechas={onFlechas} />}
      <label className={CLASE_ETIQUETA}>
        Opacidad {Math.round(estilo.opacidad * 100)} %
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={estilo.opacidad}
          onChange={(evento): void => {
            const valor: number = Number(evento.target.value);
            onEstilo("opacity", valor >= 1 ? null : String(valor), "estilo:opacity");
          }}
          className="h-6"
        />
      </label>

      {estilo.fuente && (
        <PanelTexto
          fuente={estilo.fuente}
          texto={estilo.texto}
          cargandoFuente={cargandoFuente}
          onEstilo={onEstilo}
          onFuente={onFuente}
          onTexto={onTexto}
        />
      )}

      {modoNodos && (
        <div className="flex flex-col gap-2 rounded-lg bg-zinc-50 p-3 dark:bg-zinc-900">
          {estilo.editableEnNodos ? (
            <>
              <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
                {accionesNodo ? "Arrastra el nodo o sus manijas." : "Elige un nodo para cambiarlo."}
              </p>
              <div className="grid grid-cols-2 gap-2">
                {(Object.keys(ETIQUETAS_NODO) as AccionNodo[]).map((accion: AccionNodo) => (
                  <button
                    key={accion}
                    type="button"
                    disabled={!accionesNodo?.[accion]}
                    onClick={(): void => onNodo(accion)}
                    className={CLASE_BOTON}
                  >
                    {ETIQUETAS_NODO[accion]}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
              {estilo.convertible
                ? "Para mover sus nodos, conviértelo antes en trazado."
                : "Este elemento no tiene nodos editables."}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {estilo.convertible && estilo.etiqueta !== "path" && (
          <button type="button" onClick={onConvertir} className={CLASE_BOTON}>
            Convertir en trazado
          </button>
        )}
        <button type="button" onClick={onDuplicar} className={CLASE_BOTON} title="Duplicar (Ctrl+D)">
          <Icono nombre="duplicar" tamano={15} />
          Duplicar
        </button>
        <button type="button" onClick={onEliminar} className={CLASE_BOTON} title="Eliminar (Supr)">
          <Icono nombre="papelera" tamano={15} />
          Eliminar
        </button>
      </div>
    </div>
  );
}
