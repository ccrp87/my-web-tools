import type { CapaAnotacion, CapaForma, CapaTrazo, FormaAnotacion } from "./capas";

/**
 * Geometría y dibujo de las anotaciones (formas y trazos a mano). La misma
 * función dibuja la vista previa y el PNG que se exporta, así que ambos
 * coinciden píxel a píxel salvo por la escala.
 */

export interface Marco {
  ancho: number;
  alto: number;
}

/** Caja en píxeles (posición del borde superior izquierdo y tamaño). */
export interface CajaPx {
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

/** Puntos de la anotación en píxeles del fotograma: [x0, y0, x1, y1, …]. */
function puntosPx(capa: CapaAnotacion, marco: Marco): number[] {
  if (capa.tipo === "trazo") {
    return capa.puntos.map((valor: number, indice: number): number =>
      indice % 2 === 0 ? (capa.x + valor) * marco.ancho : (capa.y + valor) * marco.alto,
    );
  }
  return [capa.x * marco.ancho, capa.y * marco.alto, (capa.x + capa.ancho) * marco.ancho, (capa.y + capa.alto) * marco.alto];
}

function grosorPx(capa: CapaAnotacion, marco: Marco): number {
  return Math.max(1, capa.grosor * marco.alto);
}

/** Largo de la punta de la flecha en píxeles. */
function largoPunta(grosor: number, marco: Marco): number {
  return Math.max(3.5 * grosor, 0.025 * marco.alto);
}

/** Caja que encierra la anotación con su grosor (y la punta de la flecha), en píxeles enteros. */
export function cajaAnotacion(capa: CapaAnotacion, marco: Marco): CajaPx {
  const puntos: number[] = puntosPx(capa, marco);
  const xs: number[] = puntos.filter((_: number, indice: number): boolean => indice % 2 === 0);
  const ys: number[] = puntos.filter((_: number, indice: number): boolean => indice % 2 === 1);
  const grosor: number = grosorPx(capa, marco);
  const margen: number = grosor / 2 + (capa.tipo === "forma" && capa.forma === "flecha" ? largoPunta(grosor, marco) : 0) + 2;
  // La tolerancia evita que el error de coma flotante (0.1 + 0.2) sume un píxel.
  const abajo = (valor: number): number => Math.floor(valor + 1e-6);
  const arriba = (valor: number): number => Math.ceil(valor - 1e-6);
  const x: number = abajo(Math.min(...xs) - margen);
  const y: number = abajo(Math.min(...ys) - margen);
  return { x, y, ancho: Math.max(2, arriba(Math.max(...xs) + margen) - x), alto: Math.max(2, arriba(Math.max(...ys) + margen) - y) };
}

function dibujarForma(dibujo: CanvasRenderingContext2D, capa: CapaForma, puntos: number[], grosor: number, marco: Marco): void {
  const [x0, y0, x1, y1] = puntos;
  dibujo.beginPath();
  if (capa.forma === "rectangulo" || capa.forma === "elipse") {
    const x: number = Math.min(x0, x1);
    const y: number = Math.min(y0, y1);
    const ancho: number = Math.abs(x1 - x0);
    const alto: number = Math.abs(y1 - y0);
    if (capa.forma === "rectangulo") {
      dibujo.rect(x, y, ancho, alto);
    } else {
      dibujo.ellipse(x + ancho / 2, y + alto / 2, ancho / 2, alto / 2, 0, 0, 2 * Math.PI);
    }
    if (capa.relleno) {
      dibujo.fill();
    } else {
      dibujo.stroke();
    }
    return;
  }
  const angulo: number = Math.atan2(y1 - y0, x1 - x0);
  const punta: number = capa.forma === "flecha" ? largoPunta(grosor, marco) : 0;
  // La línea acaba antes de la punta para que esta quede afilada.
  dibujo.moveTo(x0, y0);
  dibujo.lineTo(x1 - Math.cos(angulo) * punta * 0.6, y1 - Math.sin(angulo) * punta * 0.6);
  dibujo.stroke();
  if (capa.forma === "flecha") {
    const abertura: number = Math.PI / 7;
    dibujo.beginPath();
    dibujo.moveTo(x1, y1);
    dibujo.lineTo(x1 - punta * Math.cos(angulo - abertura), y1 - punta * Math.sin(angulo - abertura));
    dibujo.lineTo(x1 - punta * Math.cos(angulo + abertura), y1 - punta * Math.sin(angulo + abertura));
    dibujo.closePath();
    dibujo.fill();
  }
}

function dibujarTrazo(dibujo: CanvasRenderingContext2D, puntos: number[]): void {
  dibujo.beginPath();
  dibujo.moveTo(puntos[0], puntos[1]);
  if (puntos.length === 2) {
    // Un solo punto se ve como un punto redondo.
    dibujo.lineTo(puntos[0] + 0.01, puntos[1]);
  }
  for (let indice: number = 2; indice < puntos.length; indice += 2) {
    dibujo.lineTo(puntos[indice], puntos[indice + 1]);
  }
  dibujo.stroke();
}

/**
 * Dibuja la anotación en `dibujo` para un fotograma de `marco` píxeles,
 * desplazada para que `origen` (en píxeles del fotograma) quede en (0, 0).
 */
export function dibujarAnotacion(dibujo: CanvasRenderingContext2D, capa: CapaAnotacion, marco: Marco, origen: { x: number; y: number }): void {
  const puntos: number[] = puntosPx(capa, marco).map((valor: number, indice: number): number => valor - (indice % 2 === 0 ? origen.x : origen.y));
  if (puntos.length < 2) {
    return;
  }
  const grosor: number = grosorPx(capa, marco);
  dibujo.save();
  dibujo.strokeStyle = capa.color;
  dibujo.fillStyle = capa.color;
  dibujo.lineWidth = grosor;
  dibujo.lineCap = "round";
  dibujo.lineJoin = "round";
  if (capa.tipo === "forma") {
    dibujarForma(dibujo, capa, puntos, grosor, marco);
  } else {
    dibujarTrazo(dibujo, puntos);
  }
  dibujo.restore();
}

/** Trazo con los puntos absolutos (fracciones del fotograma) convertidos a relativos a su primer punto. */
export function trazoDesdePuntos(absolutos: readonly number[]): Pick<CapaTrazo, "x" | "y" | "puntos"> {
  const x: number = absolutos[0] ?? 0;
  const y: number = absolutos[1] ?? 0;
  return { x, y, puntos: absolutos.map((valor: number, indice: number): number => valor - (indice % 2 === 0 ? x : y)) };
}

/** Descarta puntos a menos de `distancia` (en fracción) del anterior, para no guardar miles por trazo. */
export function simplificarPuntos(puntos: readonly number[], distancia: number): number[] {
  const resultado: number[] = [];
  for (let indice: number = 0; indice + 1 < puntos.length; indice += 2) {
    const largo: number = resultado.length;
    const ultimo: boolean = indice + 2 >= puntos.length;
    if (largo === 0 || ultimo || Math.hypot(puntos[indice] - resultado[largo - 2], puntos[indice + 1] - resultado[largo - 1]) >= distancia) {
      resultado.push(Number(puntos[indice].toFixed(4)), Number(puntos[indice + 1].toFixed(4)));
    }
  }
  return resultado;
}

/** Lo que se dibuja al arrastrar sobre la vista previa. */
export type HerramientaDibujo = FormaAnotacion | "trazo";

/** Herramienta y estilo con que se crean las anotaciones nuevas. */
export interface EstiloDibujo {
  herramienta: HerramientaDibujo;
  color: string;
  grosor: number;
  relleno: boolean;
}

/** Anotación nueva, aún sin id ni intervalo. */
export type DatosAnotacion = Omit<CapaForma, "id" | "inicio" | "fin"> | Omit<CapaTrazo, "id" | "inicio" | "fin">;

/** Separación mínima entre puntos guardados de un trazo, en fracción del fotograma. */
const DISTANCIA_PUNTOS: number = 0.003;
/** Largo mínimo de una forma para crearla (un clic suelto no crea nada). */
const LARGO_MINIMO_FORMA: number = 0.01;

/**
 * Anotación que resulta de arrastrar sobre el fotograma con `estilo`, a partir
 * de los puntos absolutos recorridos (fracciones), o `null` si es demasiado pequeña.
 */
export function anotacionDesdeArrastre(estilo: EstiloDibujo, recorrido: readonly number[]): DatosAnotacion | null {
  if (recorrido.length < 2) {
    return null;
  }
  const { color, grosor } = estilo;
  if (estilo.herramienta === "trazo") {
    return { tipo: "trazo", color, grosor, ...trazoDesdePuntos(simplificarPuntos(recorrido, DISTANCIA_PUNTOS)) };
  }
  const x: number = recorrido[0];
  const y: number = recorrido[1];
  const ancho: number = recorrido[recorrido.length - 2] - x;
  const alto: number = recorrido[recorrido.length - 1] - y;
  if (Math.hypot(ancho, alto) < LARGO_MINIMO_FORMA) {
    return null;
  }
  const forma: FormaAnotacion = estilo.herramienta;
  if (forma === "flecha" || forma === "linea") {
    return { tipo: "forma", forma, color, grosor, relleno: false, x, y, ancho, alto };
  }
  // El rectángulo y la elipse se guardan con la caja normalizada (ancho y alto positivos).
  return {
    tipo: "forma",
    forma,
    color,
    grosor,
    relleno: estilo.relleno,
    x: Math.min(x, x + ancho),
    y: Math.min(y, y + alto),
    ancho: Math.abs(ancho),
    alto: Math.abs(alto),
  };
}
