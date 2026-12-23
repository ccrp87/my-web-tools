"use client";

import { useState } from "react";
import { Icono } from "../components/Iconos";
import type { NombreIcono } from "../components/Iconos";
import type { EjeDistribucion, ModoAlineacion } from "../lib/svgAlineacion";
import type { OperacionTrazados } from "../lib/svgBuscatrazos";
import type { TipoMascara } from "../lib/svgMascaras";
import { COLORES_VECTORIZADO, COLORES_VECTORIZADO_INICIAL } from "../lib/svgVectorizar";
import type { CampoMedida, EjeVolteo, Medidas } from "../lib/svgTransformacion";

/** Respecto a qué se alinea: la caja de toda la selección o el dibujo entero. */
export type ReferenciaAlineacion = "seleccion" | "lienzo";

interface PanelTransformarProps {
  medidas: Medidas;
  cantidad: number;
  /** Se pueden agrupar (dos o más elementos del mismo nivel). */
  puedeAgrupar: boolean;
  /** Hay algún grupo seleccionado. */
  puedeDesagrupar: boolean;
  onMedida: (campo: CampoMedida, valor: number, proporcional: boolean) => void;
  onVoltear: (eje: EjeVolteo) => void;
  onAlinear: (modo: ModoAlineacion, referencia: ReferenciaAlineacion) => void;
  onDistribuir: (eje: EjeDistribucion) => void;
  onAgrupar: () => void;
  onDesagrupar: () => void;
  /** Se pueden combinar (dos o más trazados o formas). */
  puedeCombinar: boolean;
  combinando: boolean;
  onCombinar: (operacion: OperacionTrazados) => void;
  /** Con qué tipos se puede recortar o enmascarar la selección (el de arriba hace de forma). */
  mascaras: Readonly<Record<TipoMascara, boolean>>;
  /** El elemento elegido tiene recorte o máscara. */
  enmascarado: boolean;
  onMascara: (tipo: TipoMascara) => void;
  onQuitarMascara: () => void;
  /** Hay una sola imagen de mapa de bits elegida. */
  vectorizable: boolean;
  vectorizando: boolean;
  onVectorizar: (colores: number) => void;
}

const OPERACIONES: readonly { operacion: OperacionTrazados; icono: NombreIcono; nombre: string }[] = [
  { operacion: "unir", icono: "unirFormas", nombre: "Unir" },
  { operacion: "restar", icono: "restarFormas", nombre: "Restar las de arriba a la de abajo" },
  { operacion: "intersecar", icono: "intersecarFormas", nombre: "Intersecar (dejar solo lo común)" },
  { operacion: "excluir", icono: "excluirFormas", nombre: "Excluir (quitar lo común)" },
];

const CLASE_ICONO: string =
  "flex h-7 w-7 items-center justify-center rounded-md text-zinc-700 hover:bg-black/[.06] disabled:cursor-not-allowed disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/[.08]";

const ALINEACIONES: readonly { modo: ModoAlineacion; icono: NombreIcono; nombre: string }[] = [
  { modo: "izquierda", icono: "alinearIzquierda", nombre: "Alinear a la izquierda" },
  { modo: "centroHorizontal", icono: "alinearCentroH", nombre: "Centrar en horizontal" },
  { modo: "derecha", icono: "alinearDerecha", nombre: "Alinear a la derecha" },
  { modo: "arriba", icono: "alinearArriba", nombre: "Alinear arriba" },
  { modo: "centroVertical", icono: "alinearCentroV", nombre: "Centrar en vertical" },
  { modo: "abajo", icono: "alinearAbajo", nombre: "Alinear abajo" },
];

/** Campo numérico compacto con su letra delante; confirma con Intro o al salir. */
function CampoMedidaNumero({
  letra,
  titulo,
  valor,
  sufijo,
  onCambiar,
}: {
  letra: string;
  titulo: string;
  valor: number;
  sufijo?: string;
  onCambiar: (valor: number) => void;
}): React.JSX.Element {
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = (): void => {
    const numero: number = Number(borrador);
    if (borrador !== null && borrador.trim() !== "" && Number.isFinite(numero) && numero !== valor) {
      onCambiar(numero);
    }
    setBorrador(null);
  };
  return (
    <label
      title={titulo}
      className="flex h-7 min-w-0 items-center gap-1 rounded-md bg-black/[.04] px-1.5 focus-within:ring-1 focus-within:ring-indigo-500 dark:bg-white/[.06]"
    >
      <span className="w-3 shrink-0 text-[11px] text-zinc-500">{letra}</span>
      <input
        type="number"
        step="any"
        aria-label={titulo}
        value={borrador ?? String(valor)}
        onChange={(evento): void => setBorrador(evento.target.value)}
        onBlur={confirmar}
        onKeyDown={(evento): void => {
          if (evento.key === "Enter") {
            confirmar();
          } else if (evento.key === "Escape") {
            setBorrador(null);
          }
        }}
        className="w-full min-w-0 bg-transparent text-[12px] tabular-nums text-black focus:outline-none dark:text-zinc-50 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
      />
      {sufijo && <span className="text-[11px] text-zinc-500">{sufijo}</span>}
    </label>
  );
}

/** Posición, tamaño, giro, volteo, alineación y agrupación de la selección. */
export function PanelTransformar({
  medidas,
  cantidad,
  puedeAgrupar,
  puedeDesagrupar,
  onMedida,
  onVoltear,
  onAlinear,
  onDistribuir,
  onAgrupar,
  onDesagrupar,
  puedeCombinar,
  combinando,
  onCombinar,
  mascaras,
  enmascarado,
  onMascara,
  onQuitarMascara,
  vectorizable,
  vectorizando,
  onVectorizar,
}: PanelTransformarProps): React.JSX.Element {
  const [proporcional, setProporcional] = useState<boolean>(false);
  const [colores, setColores] = useState<number>(COLORES_VECTORIZADO_INICIAL);
  // Con un solo elemento solo tiene sentido alinearlo con el dibujo.
  const [referenciaElegida, setReferencia] = useState<ReferenciaAlineacion>("seleccion");
  const referencia: ReferenciaAlineacion = cantidad > 1 ? referenciaElegida : "lienzo";
  const clave = (campo: CampoMedida): string => `${campo}-${medidas[campo]}`;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-[1fr_1fr_auto] items-center gap-1.5">
        <CampoMedidaNumero key={clave("x")} letra="X" titulo="Posición X" valor={medidas.x} onCambiar={(valor: number): void => onMedida("x", valor, false)} />
        <CampoMedidaNumero key={clave("y")} letra="Y" titulo="Posición Y" valor={medidas.y} onCambiar={(valor: number): void => onMedida("y", valor, false)} />
        <span />
        <CampoMedidaNumero
          key={clave("ancho")}
          letra="W"
          titulo="Ancho"
          valor={medidas.ancho}
          onCambiar={(valor: number): void => onMedida("ancho", valor, proporcional)}
        />
        <CampoMedidaNumero
          key={clave("alto")}
          letra="H"
          titulo="Alto"
          valor={medidas.alto}
          onCambiar={(valor: number): void => onMedida("alto", valor, proporcional)}
        />
        <button
          type="button"
          aria-pressed={proporcional}
          aria-label="Mantener proporción"
          title="Mantener proporción"
          onClick={(): void => setProporcional(!proporcional)}
          className={`${CLASE_ICONO} ${proporcional ? "bg-indigo-600/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300" : ""}`}
        >
          <Icono nombre={proporcional ? "candado" : "candadoAbierto"} tamano={14} />
        </button>
        <CampoMedidaNumero
          key={clave("giro")}
          letra="∠"
          titulo="Giro (grados)"
          valor={medidas.giro}
          sufijo="°"
          onCambiar={(valor: number): void => onMedida("giro", valor, false)}
        />
        <div className="col-span-2 flex justify-end gap-0.5">
          <button type="button" aria-label="Voltear en horizontal" title="Voltear en horizontal (Mayús+H)" onClick={(): void => onVoltear("horizontal")} className={CLASE_ICONO}>
            <Icono nombre="voltearH" tamano={15} />
          </button>
          <button type="button" aria-label="Voltear en vertical" title="Voltear en vertical (Mayús+V)" onClick={(): void => onVoltear("vertical")} className={CLASE_ICONO}>
            <Icono nombre="voltearV" tamano={15} />
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Alinear</span>
          <select
            aria-label="Alinear respecto a"
            value={referencia}
            disabled={cantidad < 2}
            onChange={(evento): void => setReferencia(evento.target.value as ReferenciaAlineacion)}
            className="h-6 rounded-md bg-transparent px-1 text-[11px] text-zinc-700 hover:bg-black/[.04] disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-white/[.06]"
          >
            <option value="seleccion">a la selección</option>
            <option value="lienzo">al lienzo</option>
          </select>
        </div>
        <div className="flex flex-wrap items-center gap-0.5">
          {ALINEACIONES.map(({ modo, icono, nombre }) => (
            <button key={modo} type="button" aria-label={nombre} title={nombre} onClick={(): void => onAlinear(modo, referencia)} className={CLASE_ICONO}>
              <Icono nombre={icono} tamano={15} />
            </button>
          ))}
          <span className="mx-1 h-4 w-px bg-black/[.1] dark:bg-white/[.12]" />
          <button
            type="button"
            aria-label="Repartir en horizontal"
            title="Repartir en horizontal (3 o más)"
            disabled={cantidad < 3}
            onClick={(): void => onDistribuir("horizontal")}
            className={CLASE_ICONO}
          >
            <Icono nombre="distribuirH" tamano={15} />
          </button>
          <button
            type="button"
            aria-label="Repartir en vertical"
            title="Repartir en vertical (3 o más)"
            disabled={cantidad < 3}
            onClick={(): void => onDistribuir("vertical")}
            className={CLASE_ICONO}
          >
            <Icono nombre="distribuirV" tamano={15} />
          </button>
        </div>
      </div>

      <div className="flex gap-1.5">
        <button
          type="button"
          disabled={!puedeAgrupar}
          onClick={onAgrupar}
          title="Agrupar (Ctrl+G)"
          className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md border border-black/[.1] text-[12px] text-zinc-800 hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.06]"
        >
          <Icono nombre="agrupar" tamano={14} />
          Agrupar
        </button>
        <button
          type="button"
          disabled={!puedeDesagrupar}
          onClick={onDesagrupar}
          title="Desagrupar (Ctrl+Mayús+G)"
          className="flex h-7 flex-1 items-center justify-center gap-1.5 rounded-md border border-black/[.1] text-[12px] text-zinc-800 hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.06]"
        >
          <Icono nombre="desagrupar" tamano={14} />
          Desagrupar
        </button>
      </div>

      {(cantidad > 1 || enmascarado) && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">Recorte</span>
          <div className="flex gap-0.5">
            {cantidad > 1 ? (
              <>
                <button
                  type="button"
                  aria-label="Recortar con el de arriba"
                  title="Recortar con el de arriba (clip-path)"
                  disabled={!mascaras.recorte}
                  onClick={(): void => onMascara("recorte")}
                  className={CLASE_ICONO}
                >
                  <Icono nombre="recortar" tamano={15} />
                </button>
                <button
                  type="button"
                  aria-label="Máscara con el de arriba"
                  title="Máscara con el de arriba (lo claro deja ver, lo oscuro oculta)"
                  disabled={!mascaras.mascara}
                  onClick={(): void => onMascara("mascara")}
                  className={CLASE_ICONO}
                >
                  <Icono nombre="mascara" tamano={15} />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onQuitarMascara}
                title="Quitar el recorte o la máscara (la forma vuelve a ser un elemento)"
                className="h-7 rounded-md px-2 text-[12px] text-zinc-700 hover:bg-black/[.06] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              >
                Quitar recorte
              </button>
            )}
          </div>
        </div>
      )}

      {vectorizable && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{vectorizando ? "Vectorizando…" : "Vectorizar"}</span>
          <div className="flex items-center gap-1">
            <select
              aria-label="Colores del resultado"
              title="Colores del resultado"
              value={colores}
              disabled={vectorizando}
              onChange={(evento): void => setColores(Number(evento.target.value))}
              className="h-7 rounded-md bg-transparent px-1 text-[12px] text-zinc-700 hover:bg-black/[.04] disabled:opacity-60 dark:text-zinc-300 dark:hover:bg-white/[.06]"
            >
              {COLORES_VECTORIZADO.map((cantidadColores: number) => (
                <option key={cantidadColores} value={cantidadColores}>
                  {cantidadColores} colores
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={vectorizando}
              onClick={(): void => onVectorizar(colores)}
              title="Convertir la imagen en trazados (calco), uno por color"
              className="h-7 rounded-md border border-black/[.1] px-2 text-[12px] text-zinc-800 hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.06]"
            >
              Vectorizar
            </button>
          </div>
        </div>
      )}

      {cantidad > 1 && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] text-zinc-500 dark:text-zinc-400">{combinando ? "Combinando…" : "Combinar formas"}</span>
          <div className="flex gap-0.5">
            {OPERACIONES.map(({ operacion, icono, nombre }) => (
              <button
                key={operacion}
                type="button"
                aria-label={nombre}
                title={puedeCombinar ? nombre : `${nombre} (solo trazados y formas)`}
                disabled={!puedeCombinar || combinando}
                onClick={(): void => onCombinar(operacion)}
                className={CLASE_ICONO}
              >
                <Icono nombre={icono} tamano={15} />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
