import { describe, expect, it } from "vitest";
import { curvaPorPuntos, simplificarPuntos, trazadoDeLapiz } from "./svgLapiz";
import type { Punto } from "./svgMatriz";

describe("lápiz", () => {
  it("quita los puntos casi alineados y deja las esquinas", () => {
    const puntos: Punto[] = [
      { x: 0, y: 0 },
      { x: 5, y: 0.1 },
      { x: 10, y: 0 },
      { x: 10, y: 5 },
      { x: 10, y: 10 },
    ];
    expect(simplificarPuntos(puntos, 0.5)).toEqual([
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
    ]);
  });

  it("la curva pasa por todos los puntos", () => {
    const puntos: Punto[] = [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
    ];
    const comandos = curvaPorPuntos(puntos, false);
    expect(comandos.map((comando) => comando.tipo)).toEqual(["M", "C", "C"]);
    expect(comandos.map((comando) => ("punto" in comando ? comando.punto : null))).toEqual(puntos);
  });

  it("un trazo que vuelve al inicio queda cerrado y sin el punto repetido", () => {
    const puntos: Punto[] = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 },
      { x: 0.2, y: 0.1 },
    ];
    const comandos = trazadoDeLapiz(puntos, 0.5, true);
    expect(comandos.map((comando) => comando.tipo)).toEqual(["M", "C", "C", "C", "C", "Z"]);
  });
});
