import { describe, expect, it } from "vitest";
import { LONGITUD_MAXIMA_ALIAS, normalizarAlias } from "./svgEdicion";

describe("normalizarAlias", () => {
  it("quita espacios sobrantes y saltos de línea", () => {
    expect(normalizarAlias("  Fondo \n  azul ")).toBe("Fondo azul");
  });

  it("queda vacío si solo hay espacios", () => {
    expect(normalizarAlias("   ")).toBe("");
  });

  it("recorta a la longitud máxima", () => {
    expect(normalizarAlias("a".repeat(LONGITUD_MAXIMA_ALIAS + 10))).toHaveLength(LONGITUD_MAXIMA_ALIAS);
  });
});
