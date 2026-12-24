"use client";

import { useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { formatearTiempoPreciso } from "../lib/archivos";
import { desplazarTramo } from "../lib/edicion";
import type { Tramo } from "../lib/edicion";
import type { Rango } from "./useRango";

type Arrastre = "cabezal" | "inicio" | "fin" | "tramo" | "clip" | "eliminado" | "eliminadoInicio" | "eliminadoFin" | "zona";

type ArrastreEliminado = "eliminado" | "eliminadoInicio" | "eliminadoFin";

/** Duración mínima de una parte eliminada al estirarla o marcarla. */
const LARGO_MINIMO_SEGUNDOS: number = 0.1;

/** Clip insertado en un punto del video, que se dibuja como una marca arrastrable. */
export interface MarcaClip {
  id: number;
  /** Número que muestra la marca (el del clip en la lista). */
  numero: number;
  nombre: string;
  /** Segundo del video abierto donde entra. */
  posicion: number;
  /** El clip va al final: arrastrar su marca le da un punto de entrada. */
  alFinal: boolean;
}

/** Tramo con velocidad o volumen propios, que se dibuja como una franja azul. */
export interface MarcaEfecto {
  id: number;
  inicio: number;
  fin: number;
  /** Texto corto del efecto, p. ej. «2× · silencio». */
  texto: string;
}

/** Al mover el tramo entero o una parte eliminada: dónde se agarró y cómo estaba entonces. */
interface AgarreTramo {
  clientX: number;
  segundos: number;
  tramo: Tramo;
  /** Pasa a `true` al superar el umbral; si no, soltar equivale a un clic en la pista. */
  movido: boolean;
}

/** Píxeles que hay que mover el puntero para que un clic en el tramo se convierta en arrastre. */
const UMBRAL_ARRASTRE_PX: number = 4;

const PASO_TECLADO_SEGUNDOS: number = 0.5;

interface LineaTiempoProps {
  duracion: number;
  tiempo: number;
  onBuscar: (segundos: number) => void;
  /** Si se pasa, se muestran las asas del tramo y la zona fuera del tramo se atenúa. */
  rango?: Rango;
  deshabilitado?: boolean;
  /** Partes que se quitan del resultado; se dibujan rayadas en rojo. */
  eliminados?: readonly Tramo[];
  /** Clips insertados en un punto concreto. */
  clips?: readonly MarcaClip[];
  /** Tramos con velocidad o volumen propios (solo se muestran). */
  efectos?: readonly MarcaEfecto[];
  /** Cambia el punto donde entra un clip (al arrastrar su marca). */
  onMoverClip?: (id: number, posicion: number) => void;
  /** Reemplaza las partes eliminadas: al moverlas, estirarlas, recuperarlas o marcar una nueva. */
  onCambiarEliminados?: (eliminados: readonly Tramo[]) => void;
  /** Con `true`, arrastrar en la pista marca una zona para borrar (también con Mayús). */
  modoBorrar?: boolean;
}

const CLASE_ASA: string =
  "absolute inset-y-0 z-10 w-3 -translate-x-1/2 cursor-ew-resize rounded-sm bg-amber-400 shadow focus:outline-2 focus:outline-offset-1 focus:outline-indigo-500 before:absolute before:inset-y-2 before:left-1/2 before:w-px before:-translate-x-1/2 before:bg-amber-900/50";

const CLASE_BORDE_ELIMINADO: string = "absolute inset-y-0 z-10 w-2.5 -translate-x-1/2 cursor-ew-resize touch-none";

function esArrastreEliminado(arrastre: Arrastre | null): arrastre is ArrastreEliminado {
  return arrastre === "eliminado" || arrastre === "eliminadoInicio" || arrastre === "eliminadoFin";
}

/** Desplazamiento de ← y → (0 para otras teclas). */
function deltaTeclado(tecla: string): number {
  return tecla === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : tecla === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
}

/**
 * Pista de la línea de tiempo: clic o arrastre para mover el cabezal y, con
 * `rango`, dos asas para marcar la entrada y la salida del tramo. Las partes
 * eliminadas se arrastran enteras o por sus bordes, y en modo borrar (o con
 * Mayús) arrastrar sobre la pista marca una zona nueva.
 */
export function LineaTiempo({
  duracion,
  tiempo,
  onBuscar,
  rango,
  deshabilitado = false,
  eliminados = [],
  efectos = [],
  clips = [],
  onMoverClip,
  onCambiarEliminados,
  modoBorrar = false,
}: LineaTiempoProps): React.JSX.Element {
  const refPista = useRef<HTMLDivElement | null>(null);
  const refClip = useRef<MarcaClip | null>(null);
  const refArrastre = useRef<Arrastre | null>(null);
  const refAgarre = useRef<AgarreTramo | null>(null);
  // Parte eliminada que se arrastra (índice en `eliminados`).
  const refEliminado = useRef<number | null>(null);
  // Segundo donde empezó a marcarse la zona a borrar.
  const refOrigenZona = useRef<number | null>(null);
  const [zona, setZona] = useState<Tramo | null>(null);
  const puedeBorrar: boolean = onCambiarEliminados !== undefined;

  const porcentaje = (segundos: number): number => (duracion > 0 ? Math.min(100, Math.max(0, (segundos / duracion) * 100)) : 0);

  const tiempoEn = (clientX: number): number => {
    const pista: HTMLDivElement | null = refPista.current;
    if (!pista || duracion <= 0) {
      return 0;
    }
    const caja: DOMRect = pista.getBoundingClientRect();
    return Math.min(duracion, Math.max(0, ((clientX - caja.left) / caja.width) * duracion));
  };

  /** Mueve el tramo entero y lleva el cabezal a la nueva entrada para ver dónde empieza. */
  const moverTramo = (origen: Tramo, nuevoInicio: number): void => {
    if (!rango) {
      return;
    }
    const destino: Tramo = desplazarTramo(origen, nuevoInicio, duracion);
    rango.fijar(destino.inicio, destino.fin);
    onBuscar(destino.inicio);
  };

  const aplicar = (arrastre: Exclude<Arrastre, "tramo">, segundos: number): void => {
    const acotado: number = Math.min(duracion, Math.max(0, segundos));
    if (arrastre === "cabezal") {
      onBuscar(acotado);
    } else if (rango) {
      if (arrastre === "inicio") {
        rango.fijar(acotado, rango.fin);
      } else {
        rango.fijar(rango.inicio, acotado);
      }
      onBuscar(acotado);
    }
  };

  const moverMarca = (marca: MarcaClip, posicion: number): void => {
    onMoverClip?.(marca.id, Math.min(duracion, Math.max(0, posicion)));
  };

  const empezarClip = (marca: MarcaClip, evento: ReactPointerEvent<HTMLDivElement>): void => {
    refClip.current = marca;
    empezar("clip", evento);
  };

  const empezarEliminado = (indice: number, arrastre: ArrastreEliminado, evento: ReactPointerEvent<HTMLDivElement>): void => {
    refEliminado.current = indice;
    empezar(arrastre, evento);
  };

  /** Clic en la pista: mueve el cabezal, o en modo borrar (o con Mayús) empieza a marcar una zona. */
  const empezarPista = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    empezar(puedeBorrar && (modoBorrar || evento.shiftKey) ? "zona" : "cabezal", evento);
  };

  /** Sustituye (o quita, con `null`) la parte eliminada `indice`. */
  const cambiarEliminado = (indice: number, parte: Tramo | null): void => {
    if (!onCambiarEliminados) {
      return;
    }
    onCambiarEliminados(
      parte === null
        ? eliminados.filter((_: Tramo, posicion: number): boolean => posicion !== indice)
        : eliminados.map((actual: Tramo, posicion: number): Tramo => (posicion === indice ? parte : actual)),
    );
  };

  /** Nueva posición de la parte eliminada al arrastrarla entera o por un borde. */
  const parteArrastrada = (arrastre: ArrastreEliminado, origen: Tramo, segundos: number, desplazamiento: number): Tramo => {
    if (arrastre === "eliminadoInicio") {
      return { inicio: Math.min(Math.max(0, segundos), origen.fin - LARGO_MINIMO_SEGUNDOS), fin: origen.fin };
    }
    if (arrastre === "eliminadoFin") {
      return { inicio: origen.inicio, fin: Math.max(Math.min(duracion, segundos), origen.inicio + LARGO_MINIMO_SEGUNDOS) };
    }
    return desplazarTramo(origen, origen.inicio + desplazamiento, duracion);
  };

  const empezar = (arrastre: Arrastre, evento: ReactPointerEvent<HTMLDivElement>): void => {
    if (deshabilitado || duracion <= 0) {
      return;
    }
    evento.stopPropagation();
    // El botón derecho solo lleva el cabezal ahí: el menú contextual actúa sobre ese punto.
    if (evento.button === 2) {
      aplicar("cabezal", tiempoEn(evento.clientX));
      return;
    }
    refPista.current?.setPointerCapture(evento.pointerId);
    refArrastre.current = arrastre;
    const parte: Tramo | undefined = refEliminado.current === null ? undefined : eliminados[refEliminado.current];
    if (arrastre === "tramo" && rango) {
      refAgarre.current = {
        clientX: evento.clientX,
        segundos: tiempoEn(evento.clientX),
        tramo: { inicio: rango.inicio, fin: rango.fin },
        movido: false,
      };
    } else if (esArrastreEliminado(arrastre) && parte) {
      refAgarre.current = { clientX: evento.clientX, segundos: tiempoEn(evento.clientX), tramo: parte, movido: false };
    } else if (arrastre === "zona") {
      refOrigenZona.current = tiempoEn(evento.clientX);
      setZona(null);
    } else if (arrastre === "cabezal") {
      aplicar("cabezal", tiempoEn(evento.clientX));
    }
  };

  const mover = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const arrastre: Arrastre | null = refArrastre.current;
    const agarre: AgarreTramo | null = refAgarre.current;
    if (arrastre === "tramo" && agarre) {
      if (!agarre.movido && Math.abs(evento.clientX - agarre.clientX) < UMBRAL_ARRASTRE_PX) {
        return;
      }
      agarre.movido = true;
      moverTramo(agarre.tramo, agarre.tramo.inicio + tiempoEn(evento.clientX) - agarre.segundos);
    } else if (esArrastreEliminado(arrastre) && agarre) {
      if (!agarre.movido && Math.abs(evento.clientX - agarre.clientX) < UMBRAL_ARRASTRE_PX) {
        return;
      }
      agarre.movido = true;
      const segundos: number = tiempoEn(evento.clientX);
      if (refEliminado.current !== null) {
        cambiarEliminado(refEliminado.current, parteArrastrada(arrastre, agarre.tramo, segundos, segundos - agarre.segundos));
      }
    } else if (arrastre === "zona") {
      const origen: number | null = refOrigenZona.current;
      if (origen !== null) {
        const segundos: number = tiempoEn(evento.clientX);
        setZona({ inicio: Math.min(origen, segundos), fin: Math.max(origen, segundos) });
      }
    } else if (arrastre === "clip") {
      if (refClip.current !== null) {
        moverMarca(refClip.current, tiempoEn(evento.clientX));
      }
    } else if (arrastre === "cabezal" || arrastre === "inicio" || arrastre === "fin") {
      aplicar(arrastre, tiempoEn(evento.clientX));
    }
  };

  const soltar = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const agarre: AgarreTramo | null = refAgarre.current;
    const arrastre: Arrastre | null = refArrastre.current;
    if ((arrastre === "tramo" || arrastre === "eliminado") && agarre && !agarre.movido) {
      // Un clic sin arrastrar dentro del tramo mueve el cabezal, como en el resto de la pista.
      onBuscar(tiempoEn(evento.clientX));
    }
    if (arrastre === "zona") {
      if (zona && zona.fin - zona.inicio >= LARGO_MINIMO_SEGUNDOS) {
        onCambiarEliminados?.([...eliminados, zona]);
      } else {
        onBuscar(tiempoEn(evento.clientX));
      }
      setZona(null);
    }
    refArrastre.current = null;
    refAgarre.current = null;
    refClip.current = null;
    refEliminado.current = null;
    refOrigenZona.current = null;
  };

  /** ← y → mueven la parte eliminada; Supr o Retroceso la recuperan. */
  const teclearEliminado = (indice: number, evento: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (deshabilitado || !puedeBorrar) {
      return;
    }
    const parte: Tramo = eliminados[indice];
    const delta: number = deltaTeclado(evento.key);
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      cambiarEliminado(indice, desplazarTramo(parte, parte.inicio + delta, duracion));
    } else if (evento.key === "Delete" || evento.key === "Backspace") {
      evento.preventDefault();
      evento.stopPropagation();
      cambiarEliminado(indice, null);
    }
  };

  /** ← y → mueven el punto de entrada del clip. */
  const teclearClip = (clip: MarcaClip, evento: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (deshabilitado) {
      return;
    }
    const delta: number = deltaTeclado(evento.key);
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      moverMarca(clip, clip.posicion + delta);
    }
  };

  const teclearTramo = (evento: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (deshabilitado || !rango) {
      return;
    }
    const delta: number = evento.key === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : evento.key === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      moverTramo({ inicio: rango.inicio, fin: rango.fin }, rango.inicio + delta);
    }
  };

  const teclear = (asa: "inicio" | "fin", evento: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (deshabilitado || !rango) {
      return;
    }
    const actual: number = asa === "inicio" ? rango.inicio : rango.fin;
    const delta: number = evento.key === "ArrowLeft" ? -PASO_TECLADO_SEGUNDOS : evento.key === "ArrowRight" ? PASO_TECLADO_SEGUNDOS : 0;
    if (delta !== 0) {
      evento.preventDefault();
      evento.stopPropagation();
      aplicar(asa, actual + delta);
    }
  };

  const asa = (cual: "inicio" | "fin", valor: number, etiqueta: string): React.JSX.Element => (
    <div
      role="slider"
      aria-label={etiqueta}
      aria-valuemin={0}
      aria-valuemax={Math.round(duracion)}
      aria-valuenow={Math.round(valor)}
      aria-valuetext={formatearTiempoPreciso(valor)}
      aria-disabled={deshabilitado}
      tabIndex={deshabilitado ? -1 : 0}
      title={`${etiqueta}: ${formatearTiempoPreciso(valor)}`}
      onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar(cual, evento)}
      onKeyDown={(evento: ReactKeyboardEvent<HTMLDivElement>): void => teclear(cual, evento)}
      style={{ left: `${porcentaje(valor)}%` }}
      className={CLASE_ASA}
    />
  );

  const pInicio: number = rango ? porcentaje(rango.inicio) : 0;
  const pFin: number = rango ? porcentaje(rango.fin) : 100;
  // Un tramo que cubre todo el video no tiene a dónde moverse.
  const tramoCompleto: boolean = !rango || (rango.fin - rango.inicio >= duracion - 0.05);
  const marcas: number[] = duracion > 0 ? Array.from({ length: 11 }, (_: unknown, indice: number): number => indice * 10) : [];

  return (
    <div className={`flex flex-col gap-1 ${deshabilitado ? "opacity-60" : ""}`}>
      <div
        ref={refPista}
        onPointerDown={empezarPista}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        aria-label="Línea de tiempo"
        data-menu-linea="principal"
        className={`relative mx-1.5 h-11 ${modoBorrar ? "cursor-crosshair" : "cursor-pointer"} touch-none select-none overflow-visible rounded-md bg-[repeating-linear-gradient(90deg,#c7d2fe_0_14px,#a5b4fc_14px_15px)] dark:bg-[repeating-linear-gradient(90deg,#312e81_0_14px,#3730a3_14px_15px)]`}
      >
        {rango && (
          <>
            <div className="pointer-events-none absolute inset-y-0 left-0 rounded-l-md bg-zinc-900/45" style={{ width: `${pInicio}%` }} />
            <div className="pointer-events-none absolute inset-y-0 right-0 rounded-r-md bg-zinc-900/45" style={{ width: `${100 - pFin}%` }} />
            <div
              role="group"
              aria-label={`Tramo ${formatearTiempoPreciso(rango.inicio)} – ${formatearTiempoPreciso(rango.fin)}. Arrástralo o usa ← y → para moverlo entero`}
              tabIndex={deshabilitado || tramoCompleto ? -1 : 0}
              title={tramoCompleto ? undefined : "Arrastra para mover el tramo entero sin cambiar su duración"}
              onPointerDown={
                tramoCompleto ? undefined : (evento: ReactPointerEvent<HTMLDivElement>): void => empezar("tramo", evento)
              }
              onKeyDown={teclearTramo}
              className={`absolute inset-y-0 border-y-2 border-amber-400 bg-amber-300/20 focus:outline-2 focus:outline-offset-1 focus:outline-indigo-500 ${
                tramoCompleto ? "pointer-events-none" : "cursor-grab hover:bg-amber-300/35 active:cursor-grabbing"
              }`}
              style={{ left: `${pInicio}%`, width: `${Math.max(0, pFin - pInicio)}%` }}
            />
            {asa("inicio", rango.inicio, "Entrada del tramo")}
            {asa("fin", rango.fin, "Salida del tramo")}
          </>
        )}
        {efectos.map((efecto: MarcaEfecto) => (
          <div
            key={efecto.id}
            title={`${formatearTiempoPreciso(efecto.inicio)} – ${formatearTiempoPreciso(efecto.fin)}: ${efecto.texto}`}
            className="pointer-events-none absolute top-0 z-[4] h-3.5 overflow-hidden rounded-sm border-x border-sky-700 bg-sky-600/85 px-0.5 text-[9px] leading-3.5 font-semibold whitespace-nowrap text-white"
            style={{ left: `${porcentaje(efecto.inicio)}%`, width: `${Math.max(0, porcentaje(efecto.fin) - porcentaje(efecto.inicio))}%` }}
          >
            {efecto.texto}
          </div>
        ))}
        {eliminados.map((parte: Tramo, indice: number) => {
          const texto: string = `${formatearTiempoPreciso(parte.inicio)} – ${formatearTiempoPreciso(parte.fin)}`;
          return (
            <div
              key={indice}
              data-menu-video={`eliminado:${indice}`}
              role="group"
              aria-label={`Parte eliminada ${texto}. Arrástrala o usa ← y → para moverla; Supr la recupera`}
              tabIndex={deshabilitado || !puedeBorrar ? -1 : 0}
              title={`Eliminado: ${texto}. Arrastra para moverla o sus bordes para cambiarla`}
              onPointerDown={
                puedeBorrar ? (evento: ReactPointerEvent<HTMLDivElement>): void => empezarEliminado(indice, "eliminado", evento) : undefined
              }
              onKeyDown={(evento: ReactKeyboardEvent<HTMLDivElement>): void => teclearEliminado(indice, evento)}
              className={`group absolute inset-y-0 z-[5] border-x border-red-600 bg-[repeating-linear-gradient(135deg,rgb(220_38_38/.55)_0_4px,rgb(220_38_38/.2)_4px_8px)] focus:outline-2 focus:outline-offset-1 focus:outline-red-500 ${
                puedeBorrar ? "cursor-grab touch-none active:cursor-grabbing" : "pointer-events-none"
              }`}
              style={{ left: `${porcentaje(parte.inicio)}%`, width: `${Math.max(0, porcentaje(parte.fin) - porcentaje(parte.inicio))}%` }}
            >
              {puedeBorrar && (
                <>
                  <div
                    aria-hidden="true"
                    title="Arrastra para cambiar el inicio de la parte eliminada"
                    onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezarEliminado(indice, "eliminadoInicio", evento)}
                    className={`${CLASE_BORDE_ELIMINADO} left-0`}
                  />
                  <div
                    aria-hidden="true"
                    title="Arrastra para cambiar el final de la parte eliminada"
                    onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezarEliminado(indice, "eliminadoFin", evento)}
                    className={`${CLASE_BORDE_ELIMINADO} left-full`}
                  />
                  <button
                    type="button"
                    aria-label={`Recuperar la parte ${texto}`}
                    title="Recuperar esta parte"
                    disabled={deshabilitado}
                    onPointerDown={(evento: ReactPointerEvent<HTMLButtonElement>): void => evento.stopPropagation()}
                    onClick={(): void => cambiarEliminado(indice, null)}
                    className="absolute -top-2 left-1/2 z-20 hidden h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-red-600 text-[10px] leading-none text-white shadow group-hover:flex group-focus-within:flex"
                  >
                    ✕
                  </button>
                </>
              )}
            </div>
          );
        })}
        {zona && (
          <div
            className="pointer-events-none absolute inset-y-0 z-[6] border-x-2 border-red-600 bg-red-500/35"
            style={{ left: `${porcentaje(zona.inicio)}%`, width: `${Math.max(0, porcentaje(zona.fin) - porcentaje(zona.inicio))}%` }}
          />
        )}
        {clips.map((clip: MarcaClip) => {
          return (
            <div
              key={clip.id}
              data-menu-video={`clip:${clip.id}`}
              role="slider"
              aria-label={`Punto de entrada del clip ${clip.numero}: ${clip.nombre}${clip.alFinal ? " (al final)" : ""}`}
              aria-valuemin={0}
              aria-valuemax={Math.round(duracion)}
              aria-valuenow={Math.round(clip.posicion)}
              aria-valuetext={formatearTiempoPreciso(clip.posicion)}
              aria-disabled={deshabilitado}
              tabIndex={deshabilitado ? -1 : 0}
              title={`Clip ${clip.numero}: ${clip.nombre}. ${
                clip.alFinal ? "Va al final" : `Entra en ${formatearTiempoPreciso(clip.posicion)}`
              }; arrastra para cambiarlo`}
              onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezarClip(clip, evento)}
              onKeyDown={(evento: ReactKeyboardEvent<HTMLDivElement>): void => teclearClip(clip, evento)}
              className="absolute inset-y-0 z-10 w-4 -translate-x-1/2 cursor-grab touch-none focus:outline-2 focus:outline-offset-1 focus:outline-fuchsia-500 active:cursor-grabbing"
              style={{ left: `${porcentaje(clip.posicion)}%` }}
            >
              <span
                className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 ${
                  clip.alFinal ? "border-l-2 border-dashed border-fuchsia-600" : "w-0.5 bg-fuchsia-600"
                }`}
              />
              <span className="pointer-events-none absolute bottom-0 left-1/2 -translate-x-1/2 rounded bg-fuchsia-600 px-1.5 text-[10px] leading-4 font-semibold text-white shadow">
                {clip.numero}
              </span>
            </div>
          );
        })}
        <div
          aria-hidden="true"
          title="Arrastra para mover el cabezal"
          onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("cabezal", evento)}
          // Zona de agarre de 16 px (incluye el rombo superior); la línea roja va centrada dentro.
          className="absolute -inset-y-2.5 z-20 w-4 -translate-x-1/2 cursor-ew-resize touch-none"
          style={{ left: `${porcentaje(tiempo)}%` }}
        >
          <span className="pointer-events-none absolute inset-y-1 left-1/2 w-0.5 -translate-x-1/2 bg-red-500" />
          <span className="pointer-events-none absolute top-0 left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] bg-red-500 shadow" />
        </div>
      </div>
      <div className="relative mx-1.5 h-3.5 text-[10px] tabular-nums text-zinc-500 dark:text-zinc-400">
        {marcas.map((marca: number) => (
          <span
            key={marca}
            className={`absolute ${marca === 0 ? "" : marca === 100 ? "-translate-x-full" : "-translate-x-1/2"}`}
            style={{ left: `${marca}%` }}
          >
            {marca % 20 === 0 ? formatearTiempoPreciso((marca / 100) * duracion).replace(/\.\d$/, "") : "·"}
          </span>
        ))}
      </div>
    </div>
  );
}
