import { numeroCorto } from "./svgLimpieza";

/** Matrices afines 2D como las de SVG: [a c e; b d f; 0 0 1]. */

export interface Punto {
  x: number;
  y: number;
}

export interface Matriz {
  a: number;
  b: number;
  c: number;
  d: number;
  e: number;
  f: number;
}

export const IDENTIDAD: Matriz = { a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 };

/** Decimales al escribir un `transform`. */
const DECIMALES_TRANSFORM: number = 4;
const EPSILON: number = 1e-9;

/** `m1 × m2`: aplica primero `m2` y después `m1`. */
export function multiplicar(m1: Matriz, m2: Matriz): Matriz {
  return {
    a: m1.a * m2.a + m1.c * m2.b,
    b: m1.b * m2.a + m1.d * m2.b,
    c: m1.a * m2.c + m1.c * m2.d,
    d: m1.b * m2.c + m1.d * m2.d,
    e: m1.a * m2.e + m1.c * m2.f + m1.e,
    f: m1.b * m2.e + m1.d * m2.f + m1.f,
  };
}

export function invertir(m: Matriz): Matriz {
  const determinante: number = m.a * m.d - m.b * m.c;
  if (Math.abs(determinante) < EPSILON) {
    return IDENTIDAD;
  }
  return {
    a: m.d / determinante,
    b: -m.b / determinante,
    c: -m.c / determinante,
    d: m.a / determinante,
    e: (m.c * m.f - m.d * m.e) / determinante,
    f: (m.b * m.e - m.a * m.f) / determinante,
  };
}

export function aplicar(m: Matriz, p: Punto): Punto {
  return { x: m.a * p.x + m.c * p.y + m.e, y: m.b * p.x + m.d * p.y + m.f };
}

/** Aplica solo la parte lineal (para desplazamientos, no posiciones). */
export function aplicarVector(m: Matriz, v: Punto): Punto {
  return { x: m.a * v.x + m.c * v.y, y: m.b * v.x + m.d * v.y };
}

export function traslacion(x: number, y: number): Matriz {
  return { ...IDENTIDAD, e: x, f: y };
}

/** Escala respecto al punto (cx, cy). */
export function escala(sx: number, sy: number, cx: number = 0, cy: number = 0): Matriz {
  return multiplicar(traslacion(cx, cy), multiplicar({ ...IDENTIDAD, a: sx, d: sy }, traslacion(-cx, -cy)));
}

/** Giro en grados respecto al punto (cx, cy), en el sentido de SVG (horario con y hacia abajo). */
export function rotacion(grados: number, cx: number = 0, cy: number = 0): Matriz {
  const radianes: number = (grados * Math.PI) / 180;
  const coseno: number = Math.cos(radianes);
  const seno: number = Math.sin(radianes);
  const giro: Matriz = { a: coseno, b: seno, c: -seno, d: coseno, e: 0, f: 0 };
  return multiplicar(traslacion(cx, cy), multiplicar(giro, traslacion(-cx, -cy)));
}

function sesgo(eje: "x" | "y", grados: number): Matriz {
  const tangente: number = Math.tan((grados * Math.PI) / 180);
  return eje === "x" ? { ...IDENTIDAD, c: tangente } : { ...IDENTIDAD, b: tangente };
}

function funcionAMatriz(nombre: string, valores: readonly number[]): Matriz {
  const [v0 = 0, v1, v2, v3 = 0, v4 = 0, v5 = 0] = valores;
  switch (nombre) {
    case "matrix":
      return { a: v0, b: v1 ?? 0, c: v2 ?? 0, d: v3, e: v4, f: v5 };
    case "translate":
      return traslacion(v0, v1 ?? 0);
    case "scale":
      return escala(v0, v1 ?? v0);
    case "rotate":
      return rotacion(v0, v1 ?? 0, v2 ?? 0);
    case "skewX":
      return sesgo("x", v0);
    case "skewY":
      return sesgo("y", v0);
    default:
      return IDENTIDAD;
  }
}

/** Lee un atributo `transform` ("translate(10) rotate(45 5 5)") como una sola matriz. */
export function parsearTransform(texto: string | null): Matriz {
  if (!texto) {
    return IDENTIDAD;
  }
  let resultado: Matriz = IDENTIDAD;
  for (const funcion of texto.matchAll(/(matrix|translate|scale|rotate|skewX|skewY)\s*\(([^)]*)\)/g)) {
    const valores: number[] = funcion[2]
      .trim()
      .split(/[\s,]+/)
      .filter((parte: string) => parte !== "")
      .map(Number);
    resultado = multiplicar(resultado, funcionAMatriz(funcion[1], valores));
  }
  return resultado;
}

function casiIgual(a: number, b: number): boolean {
  return Math.abs(a - b) < EPSILON * 1000;
}

/** Escribe la matriz como `transform`: vacío si es la identidad, `translate` si solo desplaza. */
export function formatearTransform(m: Matriz): string {
  const numero = (valor: number): string => numeroCorto(valor, DECIMALES_TRANSFORM);
  const soloTraslada: boolean = casiIgual(m.a, 1) && casiIgual(m.b, 0) && casiIgual(m.c, 0) && casiIgual(m.d, 1);
  if (soloTraslada) {
    return casiIgual(m.e, 0) && casiIgual(m.f, 0) ? "" : `translate(${numero(m.e)} ${numero(m.f)})`;
  }
  return `matrix(${[m.a, m.b, m.c, m.d, m.e, m.f].map(numero).join(" ")})`;
}

/** Ángulo en grados del vector que va de `centro` a `punto`. */
export function angulo(centro: Punto, punto: Punto): number {
  return (Math.atan2(punto.y - centro.y, punto.x - centro.x) * 180) / Math.PI;
}
