"use client";

import { useRef } from "react";
import { Ajuste, BotonArchivo, CLASE_BOTON, CLASE_BOTON_ICONO, Interruptor, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { ACCEPT_VIDEO, formatearTiempoPreciso } from "../lib/archivos";
import { ajustarCapa, DURACION_CAPA_NUEVA, nombreCapa, TAMANO_TEXTO_INICIAL } from "../lib/capas";
import type { AjusteCapa, Capa, CapaImagen, CapaTexto, CapaVideo } from "../lib/capas";
import { leerDuracion } from "../lib/duracionVideo";
import type { Edicion, Tramo } from "../lib/edicion";
import { mover, siguienteId } from "../lib/lista";
import { leerProporcionImagen, leerProporcionVideo } from "../lib/renderCapas";
import type { ContextoHerramienta } from "./tipos";

const TAMANOS_TEXTO: readonly OpcionSegmento<string>[] = [
  { id: "0.05", etiqueta: "S" },
  { id: "0.08", etiqueta: "M" },
  { id: "0.12", etiqueta: "L" },
  { id: "0.18", etiqueta: "XL" },
];

const ANCHOS_ARCHIVO: readonly OpcionSegmento<string>[] = [
  { id: "0.2", etiqueta: "20 %" },
  { id: "0.35", etiqueta: "35 %" },
  { id: "0.5", etiqueta: "50 %" },
  { id: "0.75", etiqueta: "75 %" },
  { id: "1", etiqueta: "100 %" },
];

const COLORES_TEXTO: readonly string[] = ["#ffffff", "#000000", "#facc15", "#ef4444", "#38bdf8", "#22c55e"];

const ICONO_TIPO: Record<Capa["tipo"], string> = { texto: "T", imagen: "▣", video: "▶" };

/** Datos propios de cada tipo de capa nueva, sin id ni intervalo. */
type DatosNuevos = Omit<CapaTexto, "id" | "inicio" | "fin"> | Omit<CapaImagen, "id" | "inicio" | "fin"> | Omit<CapaVideo, "id" | "inicio" | "fin">;

/** Valor de un segmento que más se acerca a `valor`, para marcar el activo aunque se haya cambiado arrastrando. */
function opcionCercana(opciones: readonly OpcionSegmento<string>[], valor: number): string {
  let mejor: string = opciones[0].id;
  for (const opcion of opciones) {
    if (Math.abs(Number(opcion.id) - valor) < Math.abs(Number(mejor) - valor)) {
      mejor = opcion.id;
    }
  }
  return Math.abs(Number(mejor) - valor) < 0.005 ? mejor : "";
}

export function AjustesCapas({ estado, duracion, leerCabezal, usarSeleccion, buscar, capaActiva, elegirCapa }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar, actualizar } = estado;
  const siguienteIdRef = useRef<number>(1);
  const capas: readonly Capa[] = edicion.capas;
  const activa: Capa | undefined = capas.find((capa: Capa): boolean => capa.id === capaActiva);

  const modificar = (id: number, cambios: AjusteCapa): void => {
    cambiar({ capas: capas.map((capa: Capa): Capa => (capa.id === id ? ajustarCapa(capa, cambios, duracion) : capa)) });
  };

  const completarAsincrono = (id: number, leer: Promise<AjusteCapa>): void => {
    void leer.then((cambios: AjusteCapa): void =>
      actualizar(
        (actual: Edicion): Edicion => ({
          ...actual,
          capas: actual.capas.map((capa: Capa): Capa => (capa.id === id ? ({ ...capa, ...cambios } as Capa) : capa)),
        }),
      ),
    );
  };

  /** Añade una capa en la selección (I/O) o, si no hay, en el cabezal durante unos segundos. */
  const anadir = (datos: DatosNuevos): number => {
    siguienteIdRef.current = siguienteId(capas, siguienteIdRef.current);
    const id: number = siguienteIdRef.current++;
    const crear = (intervalo: Tramo): Capa => ajustarCapa({ ...datos, id, inicio: intervalo.inicio, fin: intervalo.fin } as Capa, {}, duracion);
    if (usarSeleccion) {
      usarSeleccion((seleccion: Tramo, actual: Edicion): Partial<Edicion> => ({ capas: [...actual.capas, crear(seleccion)] }), "capa");
    } else {
      const inicio: number = Math.min(leerCabezal(), Math.max(0, duracion - DURACION_CAPA_NUEVA));
      cambiar({ capas: [...capas, crear({ inicio, fin: inicio + DURACION_CAPA_NUEVA })] });
    }
    elegirCapa(id);
    return id;
  };

  const anadirTexto = (): void => {
    anadir({ tipo: "texto", texto: "Texto", tamano: TAMANO_TEXTO_INICIAL, color: "#ffffff", fondo: true, x: 0.05, y: 0.75 });
  };

  const anadirImagen = (archivos: File[]): void => {
    const archivo: File | undefined = archivos[0];
    if (archivo) {
      const id: number = anadir({ tipo: "imagen", archivo, ancho: 0.3, proporcion: null, x: 0.65, y: 0.05 });
      completarAsincrono(id, leerProporcionImagen(archivo).then((proporcion: number | null): AjusteCapa => ({ proporcion })));
    }
  };

  const anadirVideo = (archivos: File[]): void => {
    const archivo: File | undefined = archivos[0];
    if (archivo) {
      const id: number = anadir({ tipo: "video", archivo, ancho: 0.35, proporcion: null, duracion: null, x: 0.6, y: 0.6 });
      completarAsincrono(
        id,
        Promise.all([leerProporcionVideo(archivo), leerDuracion(archivo)]).then(
          ([proporcion, largo]: [number | null, number | null]): AjusteCapa => ({ proporcion, duracion: largo }),
        ),
      );
    }
  };

  const quitar = (id: number): void => {
    cambiar({ capas: capas.filter((capa: Capa): boolean => capa.id !== id) });
    if (capaActiva === id) {
      elegirCapa(null);
    }
  };

  return (
    <Ajuste
      titulo="Capas superpuestas"
      nota="Texto, imagen o video encima del resultado durante un intervalo. Se añaden en la selección (I/O) o en el cabezal durante 3 s. En la vista previa arrastra una capa para moverla o su esquina para cambiar el tamaño; en la línea de tiempo arrastra su barra o sus bordes. Las de abajo en la lista quedan encima. El video de una capa va sin sonido."
    >
      <div className="grid grid-cols-3 gap-1">
        <button type="button" onClick={anadirTexto} className={CLASE_BOTON}>
          Texto
        </button>
        <BotonArchivo accept="image/*" onArchivos={anadirImagen}>
          Imagen…
        </BotonArchivo>
        <BotonArchivo accept={ACCEPT_VIDEO} onArchivos={anadirVideo}>
          Video…
        </BotonArchivo>
      </div>
      {capas.length > 0 && (
        <ol className="flex flex-col gap-1">
          {capas.map((capa: Capa, indice: number) => {
            const nombre: string = nombreCapa(capa);
            const elegida: boolean = capa.id === capaActiva;
            return (
              <li
                key={capa.id}
                className={`flex items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-1 ${
                  elegida ? "border-violet-500 bg-violet-50 dark:border-violet-400 dark:bg-violet-500/15" : "border-black/[.08] dark:border-white/[.1]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={elegida}
                  title="Elegir y llevar el cabezal a su inicio"
                  onClick={(): void => {
                    elegirCapa(capa.id);
                    buscar(capa.inicio);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-black/[.04] dark:hover:bg-white/[.06]"
                >
                  <span className="w-3 shrink-0 text-center text-[11px] font-semibold text-violet-700 dark:text-violet-300">{ICONO_TIPO[capa.tipo]}</span>
                  <span className="min-w-0 flex-1 truncate text-[12px]" title={nombre}>
                    {nombre}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-zinc-500">
                    {formatearTiempoPreciso(capa.inicio)}–{formatearTiempoPreciso(capa.fin)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${nombre} (queda detrás)`}
                  disabled={indice === 0}
                  onClick={(): void => cambiar({ capas: mover(capas, indice, -1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  aria-label={`Subir ${nombre} (queda delante)`}
                  disabled={indice === capas.length - 1}
                  onClick={(): void => cambiar({ capas: mover(capas, indice, 1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↓</span>
                </button>
                <button type="button" aria-label={`Quitar ${nombre}`} onClick={(): void => quitar(capa.id)} className={`${CLASE_BOTON_ICONO} h-6 w-6`}>
                  <IconoVideo nombre="cerrar" tamano={12} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {activa && <EditorCapa capa={activa} leerCabezal={leerCabezal} onCambiar={(cambios: AjusteCapa): void => modificar(activa.id, cambios)} />}
    </Ajuste>
  );
}

interface EditorCapaProps {
  capa: Capa;
  leerCabezal: () => number;
  onCambiar: (cambios: AjusteCapa) => void;
}

/** Ajustes de la capa elegida: contenido, tamaño y momento en que aparece y desaparece. */
function EditorCapa({ capa, leerCabezal, onCambiar }: EditorCapaProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-violet-500/40 p-2">
      {capa.tipo === "texto" ? (
        <>
          <textarea
            aria-label="Texto de la capa"
            value={capa.texto}
            rows={2}
            onChange={(evento: React.ChangeEvent<HTMLTextAreaElement>): void => onCambiar({ texto: evento.target.value })}
            className="w-full resize-y rounded-md border border-black/[.1] bg-transparent px-2 py-1 text-[12px] dark:border-white/[.15]"
          />
          <Segmentos
            etiqueta="Tamaño del texto"
            opciones={TAMANOS_TEXTO}
            valor={opcionCercana(TAMANOS_TEXTO, capa.tamano)}
            onCambio={(valor: string): void => onCambiar({ tamano: Number(valor) })}
          />
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Color del texto">
            {COLORES_TEXTO.map((color: string) => (
              <button
                key={color}
                type="button"
                aria-label={`Color ${color}`}
                aria-pressed={capa.color === color}
                onClick={(): void => onCambiar({ color })}
                className={`h-6 w-6 rounded-full border ${capa.color === color ? "ring-2 ring-violet-500 ring-offset-1" : "border-black/20 dark:border-white/30"}`}
                style={{ backgroundColor: color }}
              />
            ))}
            <input
              type="color"
              aria-label="Otro color"
              value={capa.color}
              onChange={(evento: React.ChangeEvent<HTMLInputElement>): void => onCambiar({ color: evento.target.value })}
              className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
            />
            <span className="ml-auto">
              <Interruptor etiqueta="Recuadro oscuro detrás del texto" activo={capa.fondo} onCambio={(fondo: boolean): void => onCambiar({ fondo })}>
                <span className="text-[11px]">Fondo</span>
              </Interruptor>
            </span>
          </div>
        </>
      ) : (
        <Segmentos
          etiqueta="Ancho de la capa"
          opciones={ANCHOS_ARCHIVO}
          valor={opcionCercana(ANCHOS_ARCHIVO, capa.ancho)}
          onCambio={(valor: string): void => onCambiar({ ancho: Number(valor) })}
        />
      )}
      {(["inicio", "fin"] as const).map((borde: "inicio" | "fin") => (
        <div key={borde} className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
          <span className="w-10">{borde === "inicio" ? "Desde" : "Hasta"}</span>
          <span className="font-semibold tabular-nums">{formatearTiempoPreciso(capa[borde])}</span>
          <button
            type="button"
            onClick={(): void => onCambiar(borde === "inicio" ? { inicio: leerCabezal() } : { fin: leerCabezal() })}
            className={`${CLASE_BOTON} ml-auto h-6 px-1.5 text-[11px]`}
          >
            Cabezal
          </button>
        </div>
      ))}
    </div>
  );
}
