/**
 * Capas superpuestas: texto, imagen o video encima del resultado durante un
 * intervalo. El intervalo se mide en segundos del video abierto (como las
 * partes eliminadas y los efectos por tramo) y la posición y el tamaño en
 * fracciones del fotograma final (ya girado), para que no dependan de la
 * resolución de la vista previa ni de la de exportación.
 */

interface CapaBase {
  id: number;
  /** Segundo del video abierto donde aparece. */
  inicio: number;
  /** Segundo del video abierto donde desaparece. */
  fin: number;
  /** Borde izquierdo, en fracción del ancho del fotograma (0 = izquierda). */
  x: number;
  /** Borde superior, en fracción del alto del fotograma (0 = arriba). */
  y: number;
}

export interface CapaTexto extends CapaBase {
  tipo: "texto";
  texto: string;
  /** Tamaño de letra en fracción del alto del fotograma. */
  tamano: number;
  /** Color del texto en hexadecimal (#rrggbb). */
  color: string;
  /** Recuadro oscuro semitransparente detrás del texto. */
  fondo: boolean;
}

export interface CapaImagen extends CapaBase {
  tipo: "imagen";
  archivo: File;
  /** Ancho en fracción del ancho del fotograma. */
  ancho: number;
  /** Alto / ancho del archivo original, o `null` mientras se lee. */
  proporcion: number | null;
}

export interface CapaVideo extends CapaBase {
  tipo: "video";
  archivo: File;
  /** Ancho en fracción del ancho del fotograma. */
  ancho: number;
  /** Alto / ancho del archivo original, o `null` mientras se lee. */
  proporcion: number | null;
  /** Duración del archivo en segundos, o `null` mientras se lee. */
  duracion: number | null;
}

export type FormaAnotacion = "rectangulo" | "elipse" | "flecha" | "linea";

/**
 * Forma geométrica. Rectángulo y elipse ocupan la caja (x, y, ancho, alto);
 * la línea y la flecha van de (x, y) a (x + ancho, y + alto), por lo que
 * `ancho` y `alto` pueden ser negativos.
 */
export interface CapaForma extends CapaBase {
  tipo: "forma";
  forma: FormaAnotacion;
  /** En fracción del ancho del fotograma. */
  ancho: number;
  /** En fracción del alto del fotograma. */
  alto: number;
  color: string;
  /** Grosor del trazo en fracción del alto del fotograma. */
  grosor: number;
  /** Rellena el rectángulo o la elipse en lugar de solo el borde. */
  relleno: boolean;
}

/** Trazo a mano alzada: puntos relativos a (x, y), en fracciones del fotograma. */
export interface CapaTrazo extends CapaBase {
  tipo: "trazo";
  /** Pares [dx0, dy0, dx1, dy1, …] relativos a (x, y). */
  puntos: readonly number[];
  color: string;
  grosor: number;
}

export type CapaAnotacion = CapaForma | CapaTrazo;

export type Capa = CapaTexto | CapaImagen | CapaVideo | CapaForma | CapaTrazo;
export type TipoCapa = Capa["tipo"];

type SinIntervalo<C> = C extends Capa ? Omit<C, "id" | "inicio" | "fin"> : never;
/** Capa nueva, sin id ni intervalo (los pone quien la añade). */
export type DatosCapa = SinIntervalo<Capa>;

/** Cambios que se pueden hacer a cualquier capa (los campos que no tenga se ignoran). */
export type AjusteCapa = Partial<Omit<CapaTexto, "id" | "tipo">> &
  Partial<Omit<CapaVideo, "id" | "tipo" | "archivo">> &
  Partial<Omit<CapaForma, "id" | "tipo">> &
  Partial<Omit<CapaTrazo, "id" | "tipo">>;

/** Segundos que dura una capa nueva si no hay selección. */
export const DURACION_CAPA_NUEVA: number = 3;
/** Intervalo mínimo de una capa. */
export const LARGO_MINIMO_CAPA: number = 0.1;
/** Tamaño de letra de una capa de texto nueva. */
export const TAMANO_TEXTO_INICIAL: number = 0.08;

/** Grosores de trazo de las anotaciones, en fracción del alto del fotograma. */
export const GROSOR_ANOTACION = { fino: 0.006, medio: 0.012, grueso: 0.022 } as const;

/** Interlineado, relleno y radio del texto, en «em»: los comparten la vista previa y la exportación. */
export const MEDIDAS_TEXTO = { interlineado: 1.25, rellenoX: 0.35, rellenoY: 0.15, radio: 0.15 } as const;
export const FUENTE_TEXTO: string = "Arial, Helvetica, sans-serif";
export const PESO_TEXTO: number = 700;
export const COLOR_FONDO_TEXTO: string = "rgba(0, 0, 0, 0.6)";

/** Indica si la capa se ve en el segundo `segundo` del video abierto. */
export function capaVisible(capa: Capa, segundo: number): boolean {
  return segundo >= capa.inicio && segundo < capa.fin;
}

/** Ajusta una capa con `cambios` y la mantiene dentro de límites razonables. */
export function ajustarCapa(capa: Capa, cambios: AjusteCapa, duracionVideo: number): Capa {
  const siguiente: Capa = { ...capa, ...cambios, id: capa.id, tipo: capa.tipo } as Capa;
  const inicio: number = Math.min(Math.max(0, siguiente.inicio), Math.max(0, duracionVideo - LARGO_MINIMO_CAPA));
  const fin: number = Math.min(duracionVideo, Math.max(inicio + LARGO_MINIMO_CAPA, siguiente.fin));
  const x: number = Math.min(0.98, Math.max(-0.9, siguiente.x));
  const y: number = Math.min(0.98, Math.max(-0.9, siguiente.y));
  if (siguiente.tipo === "texto") {
    return { ...siguiente, inicio, fin, x, y, tamano: Math.min(0.5, Math.max(0.02, siguiente.tamano)) };
  }
  if (siguiente.tipo === "trazo") {
    return { ...siguiente, inicio, fin, x, y, grosor: limitarGrosor(siguiente.grosor) };
  }
  if (siguiente.tipo === "forma") {
    // La línea y la flecha conservan el signo (la dirección); las demás formas no.
    const conSigno: boolean = siguiente.forma === "flecha" || siguiente.forma === "linea";
    const medida = (valor: number): number => {
      const largo: number = Math.min(1.5, Math.max(0.01, Math.abs(valor)));
      return conSigno && valor < 0 ? -largo : largo;
    };
    return { ...siguiente, inicio, fin, x, y, ancho: medida(siguiente.ancho), alto: medida(siguiente.alto), grosor: limitarGrosor(siguiente.grosor) };
  }
  return { ...siguiente, inicio, fin, x, y, ancho: Math.min(1.5, Math.max(0.05, siguiente.ancho)) };
}

function limitarGrosor(grosor: number): number {
  return Math.min(0.05, Math.max(0.002, grosor));
}

const NOMBRES_FORMA: Record<FormaAnotacion, string> = { rectangulo: "Rectángulo", elipse: "Elipse", flecha: "Flecha", linea: "Línea" };

/** Nombre corto de una capa para listas y la línea de tiempo. */
export function nombreCapa(capa: Capa): string {
  if (capa.tipo === "texto") {
    const linea: string = capa.texto.split("\n")[0].trim();
    return linea.length > 0 ? `«${linea.length > 24 ? `${linea.slice(0, 24)}…` : linea}»` : "Texto vacío";
  }
  if (capa.tipo === "forma") {
    return NOMBRES_FORMA[capa.forma];
  }
  if (capa.tipo === "trazo") {
    return "Trazo a mano";
  }
  return capa.archivo.name;
}

/** Tamaño del fotograma final (tras girar) a partir del tamaño del video. */
export function marcoGirado(ancho: number, alto: number, rotacion: number): { ancho: number; alto: number } {
  return rotacion === 90 || rotacion === 270 ? { ancho: alto, alto: ancho } : { ancho, alto };
}

/** Caja en píxeles de una capa de imagen o video dentro de un fotograma de `marco`. */
export function cajaArchivo(capa: CapaImagen | CapaVideo, marco: { ancho: number; alto: number }): { x: number; y: number; ancho: number; alto: number } {
  const ancho: number = Math.max(2, Math.round(capa.ancho * marco.ancho));
  const alto: number = Math.max(2, Math.round(ancho * (capa.proporcion ?? 1)));
  return { x: Math.round(capa.x * marco.ancho), y: Math.round(capa.y * marco.alto), ancho, alto };
}

/** Capa lista para exportar: un archivo de imagen o video, su caja en píxeles y su intervalo en el resultado. */
export interface CapaColocada {
  tipo: "imagen" | "video";
  /** Segundo del resultado en que aparece. */
  inicio: number;
  /** Segundo del resultado en que desaparece. */
  fin: number;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/**
 * Intervalo del resultado en que se ve una capa, dado `aResultado` (segundo del
 * video abierto a segundo del resultado), o `null` si no llega a verse.
 */
export function intervaloEnResultado(capa: Capa, aResultado: (segundo: number) => number): { inicio: number; fin: number } | null {
  const inicio: number = aResultado(capa.inicio);
  const fin: number = aResultado(capa.fin);
  return fin - inicio > 0.01 ? { inicio, fin } : null;
}
