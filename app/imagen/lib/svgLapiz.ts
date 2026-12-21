import type { Comando } from "./svgTrazado";
import type { Punto } from "./svgMatriz";

/**
 * Lápiz: convierte los puntos de un trazo a mano alzada en un trazado suave.
 * Primero se quitan los puntos que no aportan forma (Ramer-Douglas-Peucker) y
 * luego se pasa por ellos una curva Catmull-Rom escrita como Béziers cúbicas.
 */

/** Distancia (en píxeles de pantalla) que puede separarse la curva del trazo dibujado. */
export const TOLERANCIA_LAPIZ_PX: number = 2.5;
/** Puntos más cercanos que esto (en pantalla) no se guardan al dibujar. */
export const PASO_LAPIZ_PX: number = 2;

function distanciaASegmento(punto: Punto, a: Punto, b: Punto): number {
  const dx: number = b.x - a.x;
  const dy: number = b.y - a.y;
  const largo2: number = dx * dx + dy * dy;
  if (largo2 === 0) {
    return Math.hypot(punto.x - a.x, punto.y - a.y);
  }
  const t: number = Math.max(0, Math.min(1, ((punto.x - a.x) * dx + (punto.y - a.y) * dy) / largo2));
  return Math.hypot(punto.x - (a.x + t * dx), punto.y - (a.y + t * dy));
}

/** Ramer-Douglas-Peucker: deja los puntos que hacen falta para no separarse más de `tolerancia`. */
export function simplificarPuntos(puntos: readonly Punto[], tolerancia: number): Punto[] {
  if (puntos.length <= 2) {
    return [...puntos];
  }
  const guardar: boolean[] = puntos.map((_: Punto, indice: number): boolean => indice === 0 || indice === puntos.length - 1);
  const pendientes: [number, number][] = [[0, puntos.length - 1]];
  while (pendientes.length > 0) {
    const [inicio, fin] = pendientes.pop() as [number, number];
    let mayor: number = 0;
    let indiceMayor: number = -1;
    for (let indice: number = inicio + 1; indice < fin; indice++) {
      const separacion: number = distanciaASegmento(puntos[indice], puntos[inicio], puntos[fin]);
      if (separacion > mayor) {
        mayor = separacion;
        indiceMayor = indice;
      }
    }
    if (indiceMayor !== -1 && mayor > tolerancia) {
      guardar[indiceMayor] = true;
      pendientes.push([inicio, indiceMayor], [indiceMayor, fin]);
    }
  }
  return puntos.filter((_: Punto, indice: number) => guardar[indice]);
}

function redondear(punto: Punto): Punto {
  return { x: Math.round(punto.x * 100) / 100, y: Math.round(punto.y * 100) / 100 };
}

/** Curva suave que pasa por los puntos (Catmull-Rom uniforme pasada a Béziers cúbicas). */
export function curvaPorPuntos(puntos: readonly Punto[], cerrado: boolean): Comando[] {
  if (puntos.length === 0) {
    return [];
  }
  const comandos: Comando[] = [{ tipo: "M", punto: redondear(puntos[0]) }];
  if (puntos.length === 1) {
    return comandos;
  }
  const cantidad: number = puntos.length;
  const en = (indice: number): Punto =>
    cerrado ? puntos[(indice + cantidad) % cantidad] : puntos[Math.max(0, Math.min(cantidad - 1, indice))];
  const tramos: number = cerrado ? cantidad : cantidad - 1;
  for (let indice: number = 0; indice < tramos; indice++) {
    const p0: Punto = en(indice - 1);
    const p1: Punto = en(indice);
    const p2: Punto = en(indice + 1);
    const p3: Punto = en(indice + 2);
    comandos.push({
      tipo: "C",
      c1: redondear({ x: p1.x + (p2.x - p0.x) / 6, y: p1.y + (p2.y - p0.y) / 6 }),
      c2: redondear({ x: p2.x - (p3.x - p1.x) / 6, y: p2.y - (p3.y - p1.y) / 6 }),
      punto: redondear(p2),
    });
  }
  if (cerrado) {
    comandos.push({ tipo: "Z" });
  }
  return comandos;
}

/** Del trazo dibujado (en unidades del dibujo) al trazado final. */
export function trazadoDeLapiz(puntos: readonly Punto[], tolerancia: number, cerrado: boolean): Comando[] {
  const simplificados: Punto[] = simplificarPuntos(puntos, tolerancia);
  // Cerrado: el último punto coincide (casi) con el primero y sobra.
  const base: Punto[] = cerrado && simplificados.length > 3 ? simplificados.slice(0, -1) : simplificados;
  return curvaPorPuntos(base, cerrado && base.length >= 3);
}
