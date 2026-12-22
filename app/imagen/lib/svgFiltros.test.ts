import { describe, expect, it } from "vitest";
import { efectosDePrimitivas, normalizarEfectos, primitivasDeEfectos, SIN_EFECTOS, sinEfectos, SOMBRA_INICIAL } from "./svgFiltros";
import type { Efectos } from "./svgFiltros";

describe("efectos (desenfoque y sombra)", () => {
  it("sin efectos no genera primitivas", () => {
    expect(primitivasDeEfectos(SIN_EFECTOS)).toEqual([]);
    expect(sinEfectos(SIN_EFECTOS)).toBe(true);
  });

  it("solo desenfoque es un feGaussianBlur", () => {
    expect(primitivasDeEfectos({ desenfoque: 3, sombra: null })).toEqual([
      { etiqueta: "feGaussianBlur", atributos: { stdDeviation: "3" } },
    ]);
  });

  it("desenfoque y sombra encadenan la sombra sobre lo desenfocado", () => {
    const primitivas = primitivasDeEfectos({ desenfoque: 2, sombra: SOMBRA_INICIAL });
    expect(primitivas.map((primitiva) => primitiva.etiqueta)).toEqual(["feGaussianBlur", "feDropShadow"]);
    expect(primitivas[1].atributos.in).toBe(primitivas[0].atributos.result);
  });

  it("ida y vuelta conserva los efectos", () => {
    const efectos: Efectos = { desenfoque: 1.5, sombra: { dx: -2, dy: 6, desenfoque: 3, color: "#ff0000", opacidad: 0.25 } };
    expect(efectosDePrimitivas(primitivasDeEfectos(efectos))).toEqual(efectos);
    expect(efectosDePrimitivas(primitivasDeEfectos({ desenfoque: 0, sombra: SOMBRA_INICIAL }))).toEqual({
      desenfoque: 0,
      sombra: SOMBRA_INICIAL,
    });
  });

  it("un filtro con otras primitivas es ajeno", () => {
    expect(efectosDePrimitivas([{ etiqueta: "feColorMatrix", atributos: {} }])).toBeNull();
  });

  it("normaliza valores fuera de rango", () => {
    expect(normalizarEfectos({ desenfoque: -4, sombra: { ...SOMBRA_INICIAL, desenfoque: -1, opacidad: 3 } })).toEqual({
      desenfoque: 0,
      sombra: { ...SOMBRA_INICIAL, desenfoque: 0, opacidad: 1 },
    });
  });
});
