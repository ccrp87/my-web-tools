"use client";

import { useState } from "react";
import { Ajuste, CLASE_BOTON, CLASE_BOTON_ICONO, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { EfectoTramo } from "../lib/efectos";
import { textoEfecto } from "../lib/efectos";
import type { Edicion, Tramo } from "../lib/edicion";
import { siguienteId } from "../lib/lista";
import type { ContextoHerramienta } from "./tipos";

const VELOCIDADES_TRAMO: readonly OpcionSegmento<string>[] = [
  { id: "0.25", etiqueta: "0,25×" },
  { id: "0.5", etiqueta: "0,5×" },
  { id: "1", etiqueta: "1×" },
  { id: "1.5", etiqueta: "1,5×" },
  { id: "2", etiqueta: "2×" },
  { id: "4", etiqueta: "4×" },
];

const VOLUMENES_TRAMO: readonly OpcionSegmento<string>[] = [
  { id: "0", etiqueta: "Silencio" },
  { id: "0.5", etiqueta: "50 %" },
  { id: "1", etiqueta: "100 %" },
  { id: "1.5", etiqueta: "150 %" },
  { id: "2", etiqueta: "200 %" },
];

interface ValoresEfecto {
  velocidad: number;
  volumen: number;
}

const VALORES_INICIALES: ValoresEfecto = { velocidad: 2, volumen: 1 };

/** Controles de velocidad y volumen de un efecto (el nuevo o uno de la lista). */
function ControlesEfecto({
  valores,
  nombre,
  onCambiar,
}: {
  valores: ValoresEfecto;
  nombre: string;
  onCambiar: (cambios: Partial<ValoresEfecto>) => void;
}): React.JSX.Element {
  return (
    <>
      <Segmentos
        etiqueta={`Velocidad de ${nombre}`}
        opciones={VELOCIDADES_TRAMO}
        valor={String(valores.velocidad)}
        onCambio={(valor: string): void => onCambiar({ velocidad: Number(valor) })}
      />
      <Segmentos
        etiqueta={`Volumen de ${nombre}`}
        opciones={VOLUMENES_TRAMO}
        valor={String(valores.volumen)}
        onCambio={(valor: string): void => onCambiar({ volumen: Number(valor) })}
      />
    </>
  );
}

export function AjustesEfectos({ estado, usarSeleccion, buscar }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar } = estado;
  const [nuevo, setNuevo] = useState<ValoresEfecto>(VALORES_INICIALES);
  const efectos: readonly EfectoTramo[] = edicion.efectosTramo;
  const sinCambio: boolean = nuevo.velocidad === 1 && nuevo.volumen === 1;

  const modificar = (id: number, cambios: Partial<ValoresEfecto>): void => {
    cambiar({ efectosTramo: efectos.map((efecto: EfectoTramo): EfectoTramo => (efecto.id === id ? { ...efecto, ...cambios } : efecto)) });
  };

  const aplicar = (): void => {
    usarSeleccion?.(
      (seleccion: Tramo, actual: Edicion): Partial<Edicion> => ({
        efectosTramo: [
          ...actual.efectosTramo,
          { id: siguienteId(actual.efectosTramo, 1), inicio: seleccion.inicio, fin: seleccion.fin, ...nuevo },
        ],
      }),
      "efecto",
    );
  };

  return (
    <>
      <Ajuste
        titulo="Nuevo tramo"
        nota="Marca con I y O la parte del video, elige su velocidad y su volumen y pulsa «Aplicar a la selección». Se suma a la velocidad y al volumen generales; si dos tramos se pisan, manda el último de la lista."
      >
        <ControlesEfecto valores={nuevo} nombre="la selección" onCambiar={(cambios: Partial<ValoresEfecto>): void => setNuevo({ ...nuevo, ...cambios })} />
        <button type="button" disabled={usarSeleccion === null || sinCambio} onClick={aplicar} className={CLASE_BOTON}>
          <IconoVideo nombre="tramos" tamano={14} />
          Aplicar a la selección
        </button>
        {usarSeleccion === null && (
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Primero marca la parte con I y O (o con las asas amarillas).</p>
        )}
      </Ajuste>
      {efectos.length > 0 && (
        <Ajuste titulo="Tramos" nota="En la línea de tiempo cada tramo es una franja azul con su efecto.">
          <ol className="flex flex-col gap-1">
            {efectos.map((efecto: EfectoTramo) => {
              const rangoTexto: string = `${formatearTiempoPreciso(efecto.inicio)} – ${formatearTiempoPreciso(efecto.fin)}`;
              return (
                <li key={efecto.id} className="flex flex-col gap-1 rounded-md border border-sky-500/30 py-1 pr-0.5 pl-2">
                  <div className="flex items-center gap-1 text-[12px]">
                    <button
                      type="button"
                      title="Llevar el cabezal a este tramo"
                      onClick={(): void => buscar(efecto.inicio)}
                      className="min-w-0 flex-1 rounded px-1 text-left tabular-nums hover:bg-black/[.04] dark:hover:bg-white/[.06]"
                    >
                      {rangoTexto} <span className="text-sky-700 dark:text-sky-400">{textoEfecto(efecto)}</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Quitar el tramo ${rangoTexto}`}
                      title="Quitar este tramo"
                      onClick={(): void => cambiar({ efectosTramo: efectos.filter((otro: EfectoTramo): boolean => otro.id !== efecto.id) })}
                      className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                    >
                      <IconoVideo nombre="cerrar" tamano={12} />
                    </button>
                  </div>
                  <ControlesEfecto valores={efecto} nombre={`el tramo ${rangoTexto}`} onCambiar={(cambios: Partial<ValoresEfecto>): void => modificar(efecto.id, cambios)} />
                </li>
              );
            })}
          </ol>
        </Ajuste>
      )}
    </>
  );
}
