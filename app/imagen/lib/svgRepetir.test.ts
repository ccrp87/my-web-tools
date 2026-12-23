import { describe, expect, it } from "vitest";
import { aplicar } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";
import { anguloReparto, matricesDeRepeticion } from "./svgRepetir";

function cerca(a: Punto, b: Punto): void {
  expect(a.x).toBeCloseTo(b.x, 6);
  expect(a.y).toBeCloseTo(b.y, 6);
}

describe("copias alrededor de un punto", () => {
  it("reparte las copias y el original en una vuelta", () => {
    expect(anguloReparto(3)).toBe(90);
    expect(anguloReparto(5)).toBe(60);
    expect(anguloReparto(0)).toBe(180);
  });

  it("gira cada copia un paso más alrededor del pivote", () => {
    const matrices: Matriz[] = matricesDeRepeticion({ modo: "girar", copias: 3, angulo: 90, eje: "horizontal" }, { x: 10, y: 10 });
    expect(matrices).toHaveLength(3);
    cerca(aplicar(matrices[0], { x: 20, y: 10 }), { x: 10, y: 20 });
    cerca(aplicar(matrices[1], { x: 20, y: 10 }), { x: 0, y: 10 });
    cerca(aplicar(matrices[2], { x: 20, y: 10 }), { x: 10, y: 0 });
    cerca(aplicar(matrices[2], { x: 10, y: 10 }), { x: 10, y: 10 });
  });

  it("refleja una sola copia en el eje que pasa por el pivote", () => {
    const [horizontal] = matricesDeRepeticion({ modo: "reflejar", copias: 9, angulo: 0, eje: "horizontal" }, { x: 50, y: 0 });
    cerca(aplicar(horizontal, { x: 40, y: 7 }), { x: 60, y: 7 });
    const [vertical] = matricesDeRepeticion({ modo: "reflejar", copias: 9, angulo: 0, eje: "vertical" }, { x: 0, y: 50 });
    cerca(aplicar(vertical, { x: 3, y: 40 }), { x: 3, y: 60 });
  });

  it("limita el número de copias", () => {
    expect(matricesDeRepeticion({ modo: "girar", copias: -2, angulo: 10, eje: "horizontal" }, { x: 0, y: 0 })).toEqual([]);
    expect(matricesDeRepeticion({ modo: "girar", copias: 5000, angulo: 1, eje: "horizontal" }, { x: 0, y: 0 })).toHaveLength(360);
  });
});
