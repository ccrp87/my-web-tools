import { describe, expect, it } from "vitest";
import { calcularTamanoDestino, pasosReduccion } from "./redimensionar";
import type { OpcionesRedimension } from "./redimensionar";
import type { Tamano } from "./recorte";

const ORIGINAL: Tamano = { ancho: 4000, alto: 3000 };

function opciones(cambios: Partial<OpcionesRedimension>): OpcionesRedimension {
  return {
    modo: "pixeles",
    porcentaje: 50,
    ancho: null,
    alto: null,
    mantenerProporcion: true,
    noAmpliar: true,
    ...cambios,
  };
}

describe("calcularTamanoDestino", () => {
  it("escala por porcentaje", () => {
    expect(calcularTamanoDestino(ORIGINAL, opciones({ modo: "porcentaje", porcentaje: 25 }))).toEqual({
      ancho: 1000,
      alto: 750,
    });
  });

  it("deduce el otro lado por proporción", () => {
    expect(calcularTamanoDestino(ORIGINAL, opciones({ ancho: 800 }))).toEqual({ ancho: 800, alto: 600 });
    expect(calcularTamanoDestino(ORIGINAL, opciones({ alto: 600 }))).toEqual({ ancho: 800, alto: 600 });
  });

  it("encaja dentro de la caja si mantiene proporción", () => {
    expect(calcularTamanoDestino(ORIGINAL, opciones({ ancho: 1000, alto: 1000 }))).toEqual({ ancho: 1000, alto: 750 });
  });

  it("estira exacto sin mantener proporción", () => {
    expect(
      calcularTamanoDestino(ORIGINAL, opciones({ ancho: 1000, alto: 1000, mantenerProporcion: false })),
    ).toEqual({ ancho: 1000, alto: 1000 });
  });

  it("no amplía si está activo", () => {
    expect(calcularTamanoDestino(ORIGINAL, opciones({ modo: "porcentaje", porcentaje: 200 }))).toEqual(ORIGINAL);
    expect(calcularTamanoDestino(ORIGINAL, opciones({ ancho: 8000 }))).toEqual(ORIGINAL);
    expect(
      calcularTamanoDestino(ORIGINAL, opciones({ modo: "porcentaje", porcentaje: 200, noAmpliar: false })),
    ).toEqual({ ancho: 8000, alto: 6000 });
  });

  it("nunca baja de 1 px", () => {
    expect(calcularTamanoDestino({ ancho: 10, alto: 1 }, opciones({ modo: "porcentaje", porcentaje: 1 }))).toEqual({
      ancho: 1,
      alto: 1,
    });
  });

  it("sin medidas deja el tamaño original", () => {
    expect(calcularTamanoDestino(ORIGINAL, opciones({}))).toEqual(ORIGINAL);
  });
});

describe("pasosReduccion", () => {
  it("reduce a la mitad hasta acercarse al destino", () => {
    expect(pasosReduccion(ORIGINAL, { ancho: 400, alto: 300 })).toEqual([
      { ancho: 2000, alto: 1500 },
      { ancho: 1000, alto: 750 },
      { ancho: 500, alto: 375 },
      { ancho: 400, alto: 300 },
    ]);
  });

  it("un solo paso si amplía o reduce poco", () => {
    expect(pasosReduccion(ORIGINAL, { ancho: 3000, alto: 2250 })).toEqual([{ ancho: 3000, alto: 2250 }]);
    expect(pasosReduccion(ORIGINAL, { ancho: 8000, alto: 6000 })).toEqual([{ ancho: 8000, alto: 6000 }]);
  });
});
