import type { Cue } from "./subtitulos";

/**
 * Orden de reproducción del resultado: trozos del video principal (en tiempo
 * relativo al tramo conservado) intercalados con los clips insertados.
 */

export interface PiezaPrincipal {
  tipo: "principal";
  /** Segundos desde el inicio del tramo conservado. */
  desde: number;
  hasta: number;
  /** Velocidad propia del trozo (por un efecto de tramo); sin ella, 1. */
  velocidad?: number;
}

export interface PiezaClip {
  tipo: "clip";
  /** Posición del clip en la lista de la edición (y entre los archivos adicionales). */
  indice: number;
}

export type Pieza = PiezaPrincipal | PiezaClip;

/** Diferencia mínima para que un trozo del principal cuente (evita trozos de 0 s). */
const MARGEN: number = 0.001;

export interface Intervalo {
  desde: number;
  hasta: number;
}

/** Partes de [0, largo] que quedan tras quitar `eliminados` (que pueden solaparse o salirse). */
export function partesConservadas(largo: number, eliminados: readonly Intervalo[]): Intervalo[] {
  const ordenados: Intervalo[] = eliminados
    .map((parte: Intervalo): Intervalo => ({ desde: Math.max(0, parte.desde), hasta: Math.min(largo, parte.hasta) }))
    .filter((parte: Intervalo): boolean => parte.hasta - parte.desde > MARGEN)
    .sort((a: Intervalo, b: Intervalo): number => a.desde - b.desde);
  const conservadas: Intervalo[] = [];
  let cursor: number = 0;
  for (const parte of ordenados) {
    if (parte.desde - cursor > MARGEN) {
      conservadas.push({ desde: cursor, hasta: parte.desde });
    }
    cursor = Math.max(cursor, parte.hasta);
  }
  if (largo - cursor > MARGEN) {
    conservadas.push({ desde: cursor, hasta: largo });
  }
  return conservadas;
}

/**
 * Corta el principal (de `largo` segundos) quitando las partes `eliminadas`
 * y abriendo hueco en los puntos de inserción. `posiciones[i]` es dónde entra
 * el clip `i`, relativo al tramo, o `null` para ponerlo al final. Los clips con
 * posición van por orden de posición (a igual posición, por orden de lista);
 * un clip que cae en una parte eliminada entra justo después de ella.
 */
export function ordenPiezas(
  largo: number,
  posiciones: readonly (number | null)[],
  eliminados: readonly Intervalo[] = [],
): Pieza[] {
  const conservadas: Intervalo[] = partesConservadas(largo, eliminados);
  const pendientes: { indice: number; posicion: number }[] = posiciones
    .map((posicion: number | null, indice: number) => ({ indice, posicion }))
    .filter((clip): clip is { indice: number; posicion: number } => clip.posicion !== null)
    .map((clip) => ({ indice: clip.indice, posicion: Math.min(Math.max(0, clip.posicion), largo) }))
    .sort((a, b): number => a.posicion - b.posicion || a.indice - b.indice);

  const piezas: Pieza[] = [];
  for (const parte of conservadas) {
    let cursor: number = parte.desde;
    while (pendientes.length > 0 && pendientes[0].posicion <= parte.hasta + MARGEN) {
      const clip: { indice: number; posicion: number } = pendientes.shift() as { indice: number; posicion: number };
      const punto: number = Math.min(parte.hasta, Math.max(cursor, clip.posicion));
      if (punto - cursor > MARGEN) {
        piezas.push({ tipo: "principal", desde: cursor, hasta: punto });
        cursor = punto;
      }
      piezas.push({ tipo: "clip", indice: clip.indice });
    }
    if (parte.hasta - cursor > MARGEN) {
      piezas.push({ tipo: "principal", desde: cursor, hasta: parte.hasta });
    }
  }
  for (const clip of pendientes) {
    piezas.push({ tipo: "clip", indice: clip.indice });
  }
  posiciones.forEach((posicion: number | null, indice: number): void => {
    if (posicion === null) {
      piezas.push({ tipo: "clip", indice });
    }
  });
  return piezas;
}

/** Velocidad propia de una pieza: la de su tramo para el principal, 1 para los clips. */
export function velocidadPieza(pieza: Pieza): number {
  return pieza.tipo === "principal" ? (pieza.velocidad ?? 1) : 1;
}

/** Intervalo del principal con una velocidad propia. */
export interface IntervaloVelocidad extends Intervalo {
  velocidad: number;
}

/**
 * Parte los trozos del principal en los bordes de `velocidades` (intervalos
 * sin solaparse, relativos al tramo) y da a cada parte su velocidad.
 */
export function aplicarVelocidades(piezas: readonly Pieza[], velocidades: readonly IntervaloVelocidad[]): Pieza[] {
  if (velocidades.length === 0) {
    return [...piezas];
  }
  const ordenadas: IntervaloVelocidad[] = [...velocidades].sort((a: IntervaloVelocidad, b: IntervaloVelocidad): number => a.desde - b.desde);
  const resultado: Pieza[] = [];
  for (const pieza of piezas) {
    if (pieza.tipo !== "principal") {
      resultado.push(pieza);
      continue;
    }
    let cursor: number = pieza.desde;
    for (const intervalo of ordenadas) {
      const desde: number = Math.max(cursor, intervalo.desde);
      const hasta: number = Math.min(pieza.hasta, intervalo.hasta);
      if (hasta - desde <= MARGEN) {
        continue;
      }
      if (desde - cursor > MARGEN) {
        resultado.push({ tipo: "principal", desde: cursor, hasta: desde });
      }
      resultado.push(
        intervalo.velocidad === 1 ? { tipo: "principal", desde, hasta } : { tipo: "principal", desde, hasta, velocidad: intervalo.velocidad },
      );
      cursor = hasta;
    }
    if (pieza.hasta - cursor > MARGEN) {
      resultado.push({ tipo: "principal", desde: cursor, hasta: pieza.hasta });
    }
  }
  return resultado;
}

/**
 * Duración de una pieza en el resultado (con su velocidad propia);
 * `duracionesClips[i]` es la del clip `i` (0 si no se conoce).
 */
export function duracionPieza(pieza: Pieza, duracionesClips: readonly number[]): number {
  return pieza.tipo === "principal" ? (pieza.hasta - pieza.desde) / velocidadPieza(pieza) : (duracionesClips[pieza.indice] ?? 0);
}

/**
 * Lleva subtítulos del principal (relativos al tramo) al tiempo del resultado:
 * los desplaza por los clips insertados antes y corta los que un clip parte en dos.
 */
export function mapearSubtitulos(cues: readonly Cue[], piezas: readonly Pieza[], duracionesClips: readonly number[]): Cue[] {
  const resultado: Cue[] = [];
  let desplazamiento: number = 0;
  for (const pieza of piezas) {
    if (pieza.tipo === "principal") {
      for (const cue of cues) {
        const inicio: number = Math.max(cue.inicio, pieza.desde);
        const fin: number = Math.min(cue.fin, pieza.hasta);
        if (fin - inicio > MARGEN) {
          const velocidad: number = velocidadPieza(pieza);
          resultado.push({
            inicio: desplazamiento + (inicio - pieza.desde) / velocidad,
            fin: desplazamiento + (fin - pieza.desde) / velocidad,
            texto: cue.texto,
          });
        }
      }
    }
    desplazamiento += duracionPieza(pieza, duracionesClips);
  }
  return resultado;
}

/**
 * Segundo del resultado (antes de aplicar la velocidad) en el que aparece el
 * segundo `segundo` del principal, relativo al tramo. Si cae en una parte
 * eliminada, el de la siguiente parte conservada; pasado el final, la duración total.
 */
/**
 * Inverso de `tiempoEnResultado`: segundo del principal (relativo al tramo)
 * que se ve en el segundo `tiempo` del resultado (antes de la velocidad).
 * Mientras suena un clip insertado, el principal queda en su punto de corte.
 */
export function segundoEnPrincipal(piezas: readonly Pieza[], duracionesClips: readonly number[], tiempo: number): number {
  let acumulado: number = 0;
  let ultimo: number = 0;
  for (const pieza of piezas) {
    const largo: number = duracionPieza(pieza, duracionesClips);
    if (pieza.tipo === "principal") {
      if (tiempo < acumulado + largo) {
        return pieza.desde + Math.max(0, tiempo - acumulado) * velocidadPieza(pieza);
      }
      ultimo = pieza.hasta;
    } else if (tiempo < acumulado + largo) {
      return ultimo;
    }
    acumulado += largo;
  }
  return ultimo;
}

export function tiempoEnResultado(piezas: readonly Pieza[], duracionesClips: readonly number[], segundo: number): number {
  let desplazamiento: number = 0;
  for (const pieza of piezas) {
    if (pieza.tipo === "principal" && segundo < pieza.hasta - MARGEN) {
      return desplazamiento + Math.max(0, segundo - pieza.desde) / velocidadPieza(pieza);
    }
    desplazamiento += duracionPieza(pieza, duracionesClips);
  }
  return desplazamiento;
}
