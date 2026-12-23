import { describe, expect, it } from "vitest";
import { formatearTiempoPreciso, leerTiempo } from "./archivos";

describe("leerTiempo", () => {
  it("lee segundos con punto o coma", () => {
    expect(leerTiempo("12.5")).toBe(12.5);
    expect(leerTiempo(" 3,2 ")).toBe(3.2);
    expect(leerTiempo("7")).toBe(7);
  });

  it("lee minutos y segundos", () => {
    expect(leerTiempo("1:02.5")).toBe(62.5);
    expect(leerTiempo("0:05")).toBe(5);
  });

  it("acepta lo que muestra formatearTiempoPreciso", () => {
    expect(leerTiempo(formatearTiempoPreciso(83.4))).toBeCloseTo(83.4);
  });

  it("rechaza texto inválido", () => {
    expect(leerTiempo("")).toBeNull();
    expect(leerTiempo("abc")).toBeNull();
    expect(leerTiempo("1:75")).toBeNull();
    expect(leerTiempo("-3")).toBeNull();
  });
});
