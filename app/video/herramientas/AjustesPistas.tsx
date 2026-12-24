"use client";

import { useRef } from "react";
import { BotonArchivo, Ajuste, CLASE_BOTON, CLASE_BOTON_ICONO, Interruptor, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { ACCEPT_AUDIO, esArchivoAudio, formatearTiempoPreciso } from "../lib/archivos";
import { leerDuracion } from "../lib/duracionVideo";
import type { Edicion, PistaAudio } from "../lib/edicion";
import { mover, siguienteId } from "../lib/lista";
import { RecortePista } from "./RecortePista";
import type { ContextoHerramienta } from "./tipos";

const VOLUMENES_PISTA: readonly OpcionSegmento<string>[] = [
  { id: "0.25", etiqueta: "25 %" },
  { id: "0.5", etiqueta: "50 %" },
  { id: "1", etiqueta: "100 %" },
  { id: "1.5", etiqueta: "150 %" },
  { id: "2", etiqueta: "200 %" },
];

export function AjustesPistas({ estado, leerCabezal, buscar }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar, actualizar } = estado;
  const siguienteIdRef = useRef<number>(1);
  const pistas: readonly PistaAudio[] = edicion.pistasAudio;

  const modificar = (id: number, cambios: Partial<PistaAudio>): void => {
    cambiar({ pistasAudio: pistas.map((pista: PistaAudio): PistaAudio => (pista.id === id ? { ...pista, ...cambios } : pista)) });
  };

  const anadir = (archivos: File[]): void => {
    const posicion: number = leerCabezal();
    siguienteIdRef.current = siguienteId(pistas, siguienteIdRef.current);
    // Un mismo evento repetido trae los mismos objetos File: no se añaden dos veces.
    // Elegir otra vez el archivo en el disco crea un File nuevo y sí se añade.
    const yaAnadidos: ReadonlySet<File> = new Set<File>(pistas.map((pista: PistaAudio): File => pista.archivo));
    const nuevas: PistaAudio[] = archivos.filter((archivo: File): boolean => esArchivoAudio(archivo) && !yaAnadidos.has(archivo)).map(
      (archivo: File): PistaAudio => ({
        id: siguienteIdRef.current++,
        archivo,
        duracion: null,
        posicion,
        volumen: 1,
        atenuarOriginal: true,
        recorteInicio: 0,
        recorteFin: null,
      }),
    );
    if (nuevas.length === 0) {
      return;
    }
    cambiar({ pistasAudio: [...pistas, ...nuevas] });
    for (const nueva of nuevas) {
      void leerDuracion(nueva.archivo).then((duracion: number | null): void =>
        actualizar(
          (actual: Edicion): Edicion => ({
            ...actual,
            pistasAudio: actual.pistasAudio.map((pista: PistaAudio): PistaAudio => (pista.id === nueva.id ? { ...pista, duracion } : pista)),
          }),
        ),
      );
    }
  };

  return (
    <Ajuste
      titulo="Pistas de audio"
      nota="Música o voz que suena sobre el video desde el segundo indicado. En la onda eliges qué parte del audio suena (arrastra sus bordes, marca otra parte o arrastra la resaltada para moverla; un clic escucha desde ahí). En la línea de tiempo cada pista es una barra verde desde donde empieza hasta donde acaba; arrástrala para moverla o tira de sus bordes para recortarla. Al añadirlas empiezan en el cabezal. No cambian con la velocidad y se cortan al terminar el video."
    >
      {pistas.length > 0 && (
        <ol className="flex flex-col gap-1">
          {pistas.map((pista: PistaAudio, indice: number) => (
            <li key={pista.id} className="flex flex-col gap-1 rounded-md border border-black/[.08] py-1 pr-0.5 pl-2 dark:border-white/[.1]">
              <div className="flex items-center gap-1">
                <span className="w-4 shrink-0 text-[11px] font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">♪{indice + 1}</span>
                <span className="min-w-0 flex-1 truncate text-[12px]" title={pista.archivo.name}>
                  {pista.archivo.name}
                </span>
                <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">
                  {pista.duracion === null ? "…" : formatearTiempoPreciso(pista.duracion)}
                </span>
                <button
                  type="button"
                  aria-label={`Subir ${pista.archivo.name}`}
                  disabled={indice === 0}
                  onClick={(): void => cambiar({ pistasAudio: mover(pistas, indice, -1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${pista.archivo.name}`}
                  disabled={indice === pistas.length - 1}
                  onClick={(): void => cambiar({ pistasAudio: mover(pistas, indice, 1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↓</span>
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${pista.archivo.name}`}
                  onClick={(): void => cambiar({ pistasAudio: pistas.filter((otra: PistaAudio): boolean => otra.id !== pista.id) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <IconoVideo nombre="cerrar" tamano={12} />
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
                <span>Empieza:</span>
                <button
                  type="button"
                  title="Llevar el cabezal a este punto"
                  onClick={(): void => buscar(pista.posicion)}
                  className="rounded px-1 font-semibold tabular-nums hover:bg-black/[.04] dark:hover:bg-white/[.06]"
                >
                  en {formatearTiempoPreciso(pista.posicion)}
                </button>
                <button
                  type="button"
                  onClick={(): void => modificar(pista.id, { posicion: leerCabezal() })}
                  className={`${CLASE_BOTON} ml-auto h-6 px-1.5 text-[11px]`}
                >
                  Cabezal
                </button>
              </div>
              <RecortePista
                pista={pista}
                onCambiar={(desde: number, hasta: number | null): void => modificar(pista.id, { recorteInicio: desde, recorteFin: hasta })}
              />
              <Segmentos
                etiqueta={`Volumen de ${pista.archivo.name}`}
                opciones={VOLUMENES_PISTA}
                valor={String(pista.volumen)}
                onCambio={(valor: string): void => modificar(pista.id, { volumen: Number(valor) })}
              />
              <Interruptor
                etiqueta="Bajar el audio original mientras suena"
                activo={pista.atenuarOriginal}
                onCambio={(activo: boolean): void => modificar(pista.id, { atenuarOriginal: activo })}
              >
                <span className="text-[11px]">Bajar el original mientras suena</span>
              </Interruptor>
            </li>
          ))}
        </ol>
      )}
      <BotonArchivo accept={ACCEPT_AUDIO} multiple onArchivos={anadir}>
        <IconoVideo nombre="subir" tamano={14} />
        Añadir audio…
      </BotonArchivo>
    </Ajuste>
  );
}
