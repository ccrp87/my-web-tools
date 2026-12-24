import type { IntervaloVelocidad } from "./piezas";

/**
 * Efectos por tramo: una parte del video abierto con su propia velocidad y su
 * propio volumen (0 = silencio). Se miden en segundos del video abierto, como
 * las partes eliminadas, y se aplican encima de la velocidad y el volumen generales.
 */

export interface EfectoTramo {
  id: number;
  /** Segundo del video abierto donde empieza. */
  inicio: number;
  /** Segundo del video abierto donde acaba. */
  fin: number;
  /** Multiplicador de velocidad del tramo: 2 = el doble de rápido. */
  velocidad: number;
  /** Volumen relativo del audio original en el tramo: 0 = silencio, 1 = sin cambio. */
  volumen: number;
}

/** Trozo sin solapes con la velocidad y el volumen que manda en él. */
export interface SegmentoEfecto {
  desde: number;
  hasta: number;
  velocidad: number;
  volumen: number;
}

/** Diferencia mínima para que un segmento cuente. */
const MARGEN: number = 0.001;

/**
 * Convierte los efectos (que pueden solaparse) en segmentos sin solapes, en
 * segundos del video abierto. Donde se solapan manda el último de la lista.
 */
export function aplanarEfectos(efectos: readonly EfectoTramo[]): SegmentoEfecto[] {
  const validos: EfectoTramo[] = efectos.filter((efecto: EfectoTramo): boolean => efecto.fin - efecto.inicio > MARGEN);
  const bordes: number[] = [...new Set<number>(validos.flatMap((efecto: EfectoTramo): number[] => [efecto.inicio, efecto.fin]))].sort(
    (a: number, b: number): number => a - b,
  );
  const segmentos: SegmentoEfecto[] = [];
  for (let indice: number = 0; indice < bordes.length - 1; indice++) {
    const desde: number = bordes[indice];
    const hasta: number = bordes[indice + 1];
    if (hasta - desde <= MARGEN) {
      continue;
    }
    const medio: number = (desde + hasta) / 2;
    const manda: EfectoTramo | undefined = [...validos].reverse().find((efecto: EfectoTramo): boolean => medio >= efecto.inicio && medio < efecto.fin);
    if (!manda) {
      continue;
    }
    const anterior: SegmentoEfecto | undefined = segmentos[segmentos.length - 1];
    if (anterior && Math.abs(anterior.hasta - desde) <= MARGEN && anterior.velocidad === manda.velocidad && anterior.volumen === manda.volumen) {
      anterior.hasta = hasta;
    } else {
      segmentos.push({ desde, hasta, velocidad: manda.velocidad, volumen: manda.volumen });
    }
  }
  return segmentos;
}

/** Efecto que manda en el segundo `segundo` del video abierto, o `null` si no hay. */
export function segmentoEn(efectos: readonly EfectoTramo[], segundo: number): SegmentoEfecto | null {
  return aplanarEfectos(efectos).find((segmento: SegmentoEfecto): boolean => segundo >= segmento.desde && segundo < segmento.hasta) ?? null;
}

/** Intervalos con velocidad propia, relativos a `origen` (el inicio del tramo conservado). */
export function velocidadesRelativas(efectos: readonly EfectoTramo[], origen: number): IntervaloVelocidad[] {
  return aplanarEfectos(efectos)
    .filter((segmento: SegmentoEfecto): boolean => segmento.velocidad !== 1)
    .map((segmento: SegmentoEfecto): IntervaloVelocidad => ({
      desde: segmento.desde - origen,
      hasta: segmento.hasta - origen,
      velocidad: segmento.velocidad,
    }));
}

/** Intervalo del audio original con un volumen propio. */
export interface IntervaloVolumen {
  desde: number;
  hasta: number;
  volumen: number;
}

/** Intervalos con volumen propio, relativos a `origen` (el inicio del tramo conservado). */
export function volumenesRelativos(efectos: readonly EfectoTramo[], origen: number): IntervaloVolumen[] {
  return aplanarEfectos(efectos)
    .filter((segmento: SegmentoEfecto): boolean => segmento.volumen !== 1)
    .map((segmento: SegmentoEfecto): IntervaloVolumen => ({
      desde: segmento.desde - origen,
      hasta: segmento.hasta - origen,
      volumen: segmento.volumen,
    }));
}

/** Texto corto de un efecto: «2× · silencio», «0,5× · 50 %». */
export function textoEfecto(efecto: Pick<EfectoTramo, "velocidad" | "volumen">): string {
  const partes: string[] = [];
  if (efecto.velocidad !== 1) {
    partes.push(`${String(efecto.velocidad).replace(".", ",")}×`);
  }
  if (efecto.volumen === 0) {
    partes.push("silencio");
  } else if (efecto.volumen !== 1) {
    partes.push(`${Math.round(efecto.volumen * 100)} %`);
  }
  return partes.length > 0 ? partes.join(" · ") : "sin cambios";
}
