import { describe, expect, it } from "vitest";
import { calcularPicos, esSilencio, recortarPicos } from "./onda";

describe("calcularPicos", () => {
  it("toma el máximo absoluto de cada tramo y del canal más fuerte", () => {
    const izquierdo: Float32Array = new Float32Array([0.1, -0.5, 0.2, 0.0]);
    const derecho: Float32Array = new Float32Array([0.3, 0.1, -0.9, 0.1]);
    expect(calcularPicos([izquierdo, derecho], 2).map((pico: number): number => Number(pico.toFixed(2)))).toEqual([0.5, 0.9]);
  });

  it("sin muestras devuelve una lista vacía", () => {
    expect(calcularPicos([], 10)).toEqual([]);
    expect(calcularPicos([new Float32Array(0)], 10)).toEqual([]);
  });
});

describe("recortarPicos", () => {
  it("devuelve la parte elegida del archivo", () => {
    expect(recortarPicos([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 0.2, 0.5)).toEqual([3, 4, 5]);
  });
});

describe("esSilencio", () => {
  it("detecta un audio mudo", () => {
    expect(esSilencio([0, 0.001, 0])).toBe(true);
  });

  it("con algún pico audible no es silencio", () => {
    expect(esSilencio([0, 0.3, 0])).toBe(false);
  });
});
