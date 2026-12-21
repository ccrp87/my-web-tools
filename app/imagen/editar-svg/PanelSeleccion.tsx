"use client";

import { useState } from "react";
import { Icono } from "../components/Iconos";
import type { EstiloSeleccion } from "./tipos";

export type AccionNodo = "eliminar" | "dividir" | "curva" | "recta";

/** Qué acciones admite el nodo elegido; `null` si no hay ninguno. */
export type AccionesNodo = Readonly<Record<AccionNodo, boolean>>;

interface PanelSeleccionProps {
  estilo: EstiloSeleccion;
  modoNodos: boolean;
  accionesNodo: AccionesNodo | null;
  /** Cambia una propiedad de presentación; `null` la deja sin valor («none» se pasa como texto). */
  onEstilo: (propiedad: string, valor: string | null, grupo: string) => void;
  onTexto: (contenido: string) => void;
  onDuplicar: () => void;
  onEliminar: () => void;
  onConvertir: () => void;
  onNodo: (accion: AccionNodo) => void;
}

const CLASE_BOTON: string =
  "flex h-7 items-center justify-center gap-1.5 rounded-md border border-black/[.1] px-2.5 text-[12px] font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

const CLASE_CAMPO: string =
  "h-7 w-full rounded-md border border-black/[.1] bg-background px-2 text-[12px] tabular-nums text-black dark:border-white/[.15] dark:text-zinc-50";

const FUENTES: readonly string[] = ["sans-serif", "serif", "monospace", "cursive"];

const ETIQUETAS_NODO: Readonly<Record<AccionNodo, string>> = {
  eliminar: "Quitar nodo",
  dividir: "Añadir nodo",
  curva: "A curva",
  recta: "A recta",
};

interface FilaColorProps {
  etiqueta: string;
  propiedad: "fill" | "stroke";
  valor: string | null;
  sin: boolean;
  onEstilo: PanelSeleccionProps["onEstilo"];
}

function FilaColor({ etiqueta, propiedad, valor, sin, onEstilo }: FilaColorProps): React.JSX.Element {
  return (
    <div className="flex items-center gap-2 text-[12px] text-zinc-700 dark:text-zinc-300">
      <span className="w-14">{etiqueta}</span>
      <input
        type="color"
        aria-label={etiqueta}
        value={valor ?? "#000000"}
        onChange={(evento): void => onEstilo(propiedad, evento.target.value, `estilo:${propiedad}`)}
        className="h-6 w-8 cursor-pointer rounded border border-black/[.1] bg-transparent dark:border-white/[.15]"
      />
      {!sin && valor === null && <span className="text-zinc-500">degradado u otro</span>}
      <label className="ml-auto flex items-center gap-1">
        <input
          type="checkbox"
          checked={sin}
          onChange={(evento): void =>
            onEstilo(propiedad, evento.target.checked ? "none" : (valor ?? "#000000"), `estilo:${propiedad}:sin`)
          }
        />
        sin {etiqueta.toLowerCase()}
      </label>
    </div>
  );
}

/** Campo numérico que confirma al salir o con Intro (así no se crea un paso de historial por tecla). */
function CampoNumero({
  etiqueta,
  valor,
  min,
  max,
  paso,
  onCambiar,
}: {
  etiqueta: string;
  valor: number;
  min: number;
  max?: number;
  paso: number;
  onCambiar: (valor: number) => void;
}): React.JSX.Element {
  const redondeado: string = String(Math.round(valor * 1000) / 1000);
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = (): void => {
    const numero: number = Number(borrador);
    if (borrador !== null && borrador.trim() !== "" && Number.isFinite(numero) && numero >= min && (max === undefined || numero <= max)) {
      onCambiar(numero);
    }
    setBorrador(null);
  };
  return (
    <label className="flex flex-col gap-1 text-[12px] text-zinc-700 dark:text-zinc-300">
      {etiqueta}
      <input
        type="number"
        min={min}
        max={max}
        step={paso}
        value={borrador ?? redondeado}
        onChange={(evento): void => setBorrador(evento.target.value)}
        onBlur={confirmar}
        onKeyDown={(evento): void => {
          if (evento.key === "Enter") {
            confirmar();
          }
        }}
        className={CLASE_CAMPO}
      />
    </label>
  );
}

/** Estilo, texto y acciones del elemento seleccionado (y de su nodo en modo nodos). */
export function PanelSeleccion({
  estilo,
  modoNodos,
  accionesNodo,
  onEstilo,
  onTexto,
  onDuplicar,
  onEliminar,
  onConvertir,
  onNodo,
}: PanelSeleccionProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <FilaColor etiqueta="Relleno" propiedad="fill" valor={estilo.relleno} sin={estilo.sinRelleno} onEstilo={onEstilo} />
      <FilaColor etiqueta="Trazo" propiedad="stroke" valor={estilo.trazo} sin={estilo.sinTrazo} onEstilo={onEstilo} />
      <div className="grid grid-cols-2 gap-2">
        <CampoNumero
          key={`grosor-${estilo.grosor}`}
          etiqueta="Grosor del trazo"
          valor={estilo.grosor}
          min={0}
          paso={0.5}
          onCambiar={(valor: number): void => onEstilo("stroke-width", String(valor), "estilo:stroke-width")}
        />
        <label className="flex flex-col gap-1 text-[12px] text-zinc-700 dark:text-zinc-300">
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
            className="h-8"
          />
        </label>
      </div>

      {estilo.fuente && (
        <div className="grid grid-cols-2 gap-2">
          <CampoNumero
            key={`fuente-${estilo.fuente.tamano}`}
            etiqueta="Tamaño de letra"
            valor={estilo.fuente.tamano}
            min={0.1}
            paso={1}
            onCambiar={(valor: number): void => onEstilo("font-size", String(valor), "estilo:font-size")}
          />
          <label className="flex flex-col gap-1 text-[12px] text-zinc-700 dark:text-zinc-300">
            Fuente
            <select
              value={FUENTES.includes(estilo.fuente.familia) ? estilo.fuente.familia : ""}
              onChange={(evento): void => onEstilo("font-family", evento.target.value, "estilo:font-family")}
              className={CLASE_CAMPO}
            >
              {!FUENTES.includes(estilo.fuente.familia) && (
                <option value="" disabled>
                  {estilo.fuente.familia}
                </option>
              )}
              <option value="sans-serif">Sans serif</option>
              <option value="serif">Serif</option>
              <option value="monospace">Monoespaciada</option>
              <option value="cursive">Cursiva</option>
            </select>
          </label>
        </div>
      )}

      {estilo.texto !== null && (
        <label className="flex flex-col gap-1 text-[12px] text-zinc-700 dark:text-zinc-300">
          Texto
          <input
            type="text"
            value={estilo.texto}
            onChange={(evento): void => onTexto(evento.target.value)}
            className={CLASE_CAMPO}
          />
        </label>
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
