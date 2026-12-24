"use client";

import { useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import { CLASE_BOTON } from "../components/Controles";
import { FormaOnda } from "../components/FormaOnda";
import { useOnda } from "../components/useOnda";
import { esSilencio } from "../lib/onda";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { PistaAudio } from "../lib/edicion";

/** Parte mínima del audio que se puede elegir. */
const LARGO_MINIMO_SEGUNDOS: number = 0.2;
const UMBRAL_ARRASTRE_PX: number = 3;

type Agarre = "desde" | "hasta" | "nueva" | "mover";

/** Ajusta volumen y posición del reproductor antes de sonar. */
function colocarAudio(audio: HTMLAudioElement, volumen: number, segundo: number): void {
  audio.volume = volumen;
  audio.currentTime = segundo;
}

interface RecortePistaProps {
  pista: PistaAudio;
  deshabilitado?: boolean;
  /** Fija la parte del archivo que suena (`hasta` = `null`: hasta el final). */
  onCambiar: (desde: number, hasta: number | null) => void;
}

/**
 * Forma de onda del archivo entero con la parte que suena resaltada. Se
 * arrastran sus bordes o se marca una parte nueva arrastrando sobre la onda;
 * «Escuchar» reproduce solo esa parte.
 */
export function RecortePista({ pista, deshabilitado = false, onCambiar }: RecortePistaProps): React.JSX.Element {
  const picos: number[] | null = useOnda(pista.archivo);
  const total: number | null = pista.duracion;
  const desde: number = pista.recorteInicio;
  const hasta: number = pista.recorteFin ?? total ?? 0;
  const refZona = useRef<HTMLDivElement | null>(null);
  const refAgarre = useRef<{ tipo: Agarre; clientX: number; origen: number; movido: boolean } | null>(null);
  // Parte elegida al empezar a arrastrarla (para moverla entera).
  const refParte = useRef<{ desde: number; hasta: number }>({ desde: 0, hasta: 0 });
  const [cabezal, setCabezal] = useState<number | null>(null);
  const refAudio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return (): void => {
      const audio: HTMLAudioElement | null = refAudio.current;
      if (audio) {
        audio.pause();
        URL.revokeObjectURL(audio.src);
      }
    };
  }, []);

  if (total === null || total <= 0) {
    return <p className="text-[11px] text-zinc-500">Leyendo el audio…</p>;
  }

  const porcentaje = (segundos: number): number => Math.min(100, Math.max(0, (segundos / total) * 100));

  const tiempoEn = (clientX: number): number => {
    const caja: DOMRect | undefined = refZona.current?.getBoundingClientRect();
    if (!caja || caja.width <= 0) {
      return 0;
    }
    return Math.min(total, Math.max(0, ((clientX - caja.left) / caja.width) * total));
  };

  /** Guarda la parte elegida; la que llega al final queda abierta (`null`). */
  const fijar = (nuevoDesde: number, nuevoHasta: number): void => {
    const inicio: number = Math.max(0, Math.min(nuevoDesde, total - LARGO_MINIMO_SEGUNDOS));
    const fin: number = Math.min(total, Math.max(nuevoHasta, inicio + LARGO_MINIMO_SEGUNDOS));
    onCambiar(Number(inicio.toFixed(2)), fin >= total - 0.01 ? null : Number(fin.toFixed(2)));
  };

  const empezar = (tipo: Agarre, evento: ReactPointerEvent<HTMLDivElement>): void => {
    if (deshabilitado || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    refZona.current?.setPointerCapture(evento.pointerId);
    const origen: number = tiempoEn(evento.clientX);
    // Agarrar dentro de la parte elegida la mueve entera; fuera, marca otra.
    const real: Agarre = tipo === "nueva" && origen > desde && origen < hasta ? "mover" : tipo;
    refParte.current = { desde, hasta };
    refAgarre.current = { tipo: real, clientX: evento.clientX, origen, movido: false };
  };

  const mover = (evento: ReactPointerEvent<HTMLDivElement>): void => {
    const agarre = refAgarre.current;
    if (!agarre) {
      return;
    }
    if (!agarre.movido && Math.abs(evento.clientX - agarre.clientX) < UMBRAL_ARRASTRE_PX) {
      return;
    }
    agarre.movido = true;
    const segundos: number = tiempoEn(evento.clientX);
    if (agarre.tipo === "desde") {
      fijar(Math.min(segundos, hasta - LARGO_MINIMO_SEGUNDOS), hasta);
    } else if (agarre.tipo === "hasta") {
      fijar(desde, Math.max(segundos, desde + LARGO_MINIMO_SEGUNDOS));
    } else if (agarre.tipo === "mover") {
      const parte = refParte.current;
      const largo: number = parte.hasta - parte.desde;
      const nuevoDesde: number = Math.min(total - largo, Math.max(0, parte.desde + segundos - agarre.origen));
      fijar(nuevoDesde, nuevoDesde + largo);
    } else {
      fijar(Math.min(agarre.origen, segundos), Math.max(agarre.origen, segundos));
    }
  };

  const soltar = (): void => {
    const agarre = refAgarre.current;
    // Un clic sin arrastrar escucha desde ese punto hasta el final de la parte.
    if (agarre && !agarre.movido && (agarre.tipo === "nueva" || agarre.tipo === "mover")) {
      escucharDesde(agarre.tipo === "mover" ? agarre.origen : desde);
    }
    refAgarre.current = null;
  };

  const detener = (): void => {
    refAudio.current?.pause();
    setCabezal(null);
  };

  const escuchar = (): void => {
    if (cabezal !== null) {
      detener();
      return;
    }
    escucharDesde(desde);
  };

  function escucharDesde(inicio: number): void {
    let audio: HTMLAudioElement | null = refAudio.current;
    if (!audio || audio.dataset.archivo !== pista.archivo.name) {
      if (audio) {
        URL.revokeObjectURL(audio.src);
      }
      audio = new Audio(URL.createObjectURL(pista.archivo));
      audio.dataset.archivo = pista.archivo.name;
      refAudio.current = audio;
    }
    const reproductor: HTMLAudioElement = audio;
    colocarAudio(reproductor, Math.min(1, pista.volumen), inicio);
    const seguir = (): void => {
      if (reproductor.paused) {
        setCabezal(null);
        return;
      }
      if (reproductor.currentTime >= hasta) {
        detener();
        return;
      }
      setCabezal(reproductor.currentTime);
      requestAnimationFrame(seguir);
    };
    void reproductor.play().then((): void => {
      setCabezal(inicio);
      requestAnimationFrame(seguir);
    }, detener);
  }

  const claseBorde: string =
    "absolute inset-y-0 z-10 w-3 -translate-x-1/2 cursor-ew-resize touch-none after:absolute after:inset-y-0 after:left-1/2 after:w-1 after:-translate-x-1/2 after:rounded after:bg-emerald-600";

  return (
    <div className="flex flex-col gap-1">
      <div
        ref={refZona}
        onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("nueva", evento)}
        onPointerMove={mover}
        onPointerUp={soltar}
        onPointerCancel={soltar}
        title="Arrastra sobre la onda para elegir la parte que suena; arrastra la parte resaltada para moverla; un clic la escucha"
        className="relative h-16 cursor-crosshair touch-none overflow-hidden rounded bg-black/[.04] text-zinc-400 select-none dark:bg-white/[.05] dark:text-zinc-500"
      >
        {picos === null ? (
          <span className="absolute inset-0 grid place-items-center text-[10px]">Calculando la onda…</span>
        ) : (
          <FormaOnda picos={picos} />
        )}
        {picos !== null && esSilencio(picos) && (
          <span className="pointer-events-none absolute inset-x-0 top-0.5 text-center text-[10px] font-semibold text-amber-600 dark:text-amber-400">
            Este archivo no tiene sonido
          </span>
        )}
        <div
          className="pointer-events-none absolute inset-y-0 overflow-hidden border-y border-emerald-600 bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
          style={{ left: `${porcentaje(desde)}%`, width: `${porcentaje(hasta) - porcentaje(desde)}%` }}
        >
          {picos !== null && (
            <div className="absolute inset-y-0" style={{ left: `${(-desde / (hasta - desde)) * 100}%`, width: `${(total / (hasta - desde)) * 100}%` }}>
              <FormaOnda picos={picos} />
            </div>
          )}
        </div>
        <div
          role="slider"
          aria-label="Desde"
          aria-valuetext={formatearTiempoPreciso(desde)}
          aria-valuenow={Math.round(desde)}
          tabIndex={deshabilitado ? -1 : 0}
          onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("desde", evento)}
          onKeyDown={(evento): void => {
            const delta: number = evento.key === "ArrowLeft" ? -0.1 : evento.key === "ArrowRight" ? 0.1 : 0;
            if (delta !== 0 && !deshabilitado) {
              evento.preventDefault();
              evento.stopPropagation();
              fijar(Math.min(desde + delta, hasta - LARGO_MINIMO_SEGUNDOS), hasta);
            }
          }}
          className={claseBorde}
          style={{ left: `${porcentaje(desde)}%` }}
        />
        <div
          role="slider"
          aria-label="Hasta"
          aria-valuetext={formatearTiempoPreciso(hasta)}
          aria-valuenow={Math.round(hasta)}
          tabIndex={deshabilitado ? -1 : 0}
          onPointerDown={(evento: ReactPointerEvent<HTMLDivElement>): void => empezar("hasta", evento)}
          onKeyDown={(evento): void => {
            const delta: number = evento.key === "ArrowLeft" ? -0.1 : evento.key === "ArrowRight" ? 0.1 : 0;
            if (delta !== 0 && !deshabilitado) {
              evento.preventDefault();
              evento.stopPropagation();
              fijar(desde, Math.max(hasta + delta, desde + LARGO_MINIMO_SEGUNDOS));
            }
          }}
          className={claseBorde}
          style={{ left: `${porcentaje(hasta)}%` }}
        />
        {cabezal !== null && (
          <span className="pointer-events-none absolute inset-y-0 w-0.5 bg-red-500" style={{ left: `${porcentaje(cabezal)}%` }} />
        )}
      </div>
      <div className="flex flex-wrap items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
        <span className="tabular-nums">
          Suena {formatearTiempoPreciso(desde)} – {formatearTiempoPreciso(hasta)} ({formatearTiempoPreciso(hasta - desde)})
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={escuchar} className={`${CLASE_BOTON} h-6 px-1.5 text-[11px]`}>
            {cabezal === null ? "▶ Escuchar" : "■ Parar"}
          </button>
          <button
            type="button"
            disabled={deshabilitado || (desde === 0 && pista.recorteFin === null)}
            onClick={(): void => onCambiar(0, null)}
            className={`${CLASE_BOTON} h-6 px-1.5 text-[11px]`}
          >
            Todo
          </button>
        </span>
      </div>
    </div>
  );
}
