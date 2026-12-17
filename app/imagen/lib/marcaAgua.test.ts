import { describe, expect, it } from "vitest";
import { anchoMarca, calcularPosicion, margenProporcional, posicionesMosaico } from "./marcaAgua";
import type { Punto } from "./marcaAgua";
import type { Tamano } from "./recorte";

const LIENZO: Tamano = { ancho: 1000, alto: 500 };
const CAJA: Tamano = { ancho: 200, alto: 50 };

describe("calcularPosicion", () => {
  it("coloca la marca en las esquinas respetando el margen", () => {
    expect(calcularPosicion(LIENZO, CAJA, "no", 10)).toEqual({ x: 10, y: 10 });
    expect(calcularPosicion(LIENZO, CAJA, "se", 10)).toEqual({ x: 790, y: 440 });
    expect(calcularPosicion(LIENZO, CAJA, "ne", 10)).toEqual({ x: 790, y: 10 });
    expect(calcularPosicion(LIENZO, CAJA, "so", 10)).toEqual({ x: 10, y: 440 });
  });

  it("centra en el eje que no tiene borde", () => {
    expect(calcularPosicion(LIENZO, CAJA, "c", 10)).toEqual({ x: 400, y: 225 });
    expect(calcularPosicion(LIENZO, CAJA, "n", 10)).toEqual({ x: 400, y: 10 });
    expect(calcularPosicion(LIENZO, CAJA, "e", 10)).toEqual({ x: 790, y: 225 });
    expect(calcularPosicion(LIENZO, CAJA, "s", 10)).toEqual({ x: 400, y: 440 });
    expect(calcularPosicion(LIENZO, CAJA, "o", 10)).toEqual({ x: 10, y: 225 });
  });
});

describe("posicionesMosaico", () => {
  it("cubre todo el lienzo con filas al tresbolillo", () => {
    const centros: Punto[] = posicionesMosaico(LIENZO, CAJA, 100);
    const filas: number[] = [...new Set(centros.map((centro: Punto) => centro.y))];
    expect(filas).toEqual([75, 225, 375, 525].filter((y: number) => y - 75 < LIENZO.alto));
    const primeraFila: number[] = centros.filter((centro: Punto) => centro.y === 75).map((centro: Punto) => centro.x);
    const segundaFila: number[] = centros.filter((centro: Punto) => centro.y === 225).map((centro: Punto) => centro.x);
    expect(primeraFila[0]).toBe(-150);
    expect(segundaFila[0]).toBe(0);
    expect(Math.max(...primeraFila) + 150).toBeGreaterThanOrEqual(LIENZO.ancho);
  });

  it("no entra en bucle con cajas vacías", () => {
    expect(posicionesMosaico({ ancho: 10, alto: 10 }, { ancho: 0, alto: 0 }, 0).length).toBeGreaterThan(0);
  });
});

describe("tamaños proporcionales", () => {
  it("calcula margen y ancho limitando el porcentaje", () => {
    expect(margenProporcional(LIENZO)).toBe(15);
    expect(anchoMarca(LIENZO, 25)).toBe(250);
    expect(anchoMarca(LIENZO, 90)).toBe(500);
    expect(anchoMarca(LIENZO, 1)).toBe(50);
  });
});
