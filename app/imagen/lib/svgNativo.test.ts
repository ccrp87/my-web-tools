import { describe, expect, it } from "vitest";
import { esAtributoPropio, idDeReferencia, transformDeUso } from "./svgNativo";

describe("idDeReferencia", () => {
  it("solo acepta referencias internas", () => {
    expect(idDeReferencia("#estrella")).toBe("estrella");
    expect(idDeReferencia("otro.svg#estrella")).toBeNull();
    expect(idDeReferencia("#")).toBeNull();
    expect(idDeReferencia(null)).toBeNull();
  });
});

describe("transformDeUso", () => {
  it("aplica la transformación del use y luego x, y", () => {
    expect(transformDeUso(10, 20, "rotate(45)")).toBe("rotate(45) translate(10 20)");
    expect(transformDeUso(5, 0, null)).toBe("translate(5 0)");
  });

  it("sin desplazamiento ni transformación no añade nada", () => {
    expect(transformDeUso(0, 0, " ")).toBeNull();
    expect(transformDeUso(Number.NaN, Number.NaN, null)).toBeNull();
  });
});

describe("esAtributoPropio", () => {
  it("marca los datos del editor", () => {
    expect(esAtributoPropio("mwt:tipo", "urn:my-web-tools:editar", "pincel")).toBe(true);
    expect(esAtributoPropio("xmlns:mwt", "http://www.w3.org/2000/xmlns/", "urn:my-web-tools:editar")).toBe(true);
    expect(esAtributoPropio("data-alias", null, "Logo")).toBe(true);
    expect(esAtributoPropio("data-bloqueado", null, "true")).toBe(true);
  });

  it("conserva los atributos del dibujo", () => {
    expect(esAtributoPropio("fill", null, "#000")).toBe(false);
    expect(esAtributoPropio("xmlns:xlink", "http://www.w3.org/2000/xmlns/", "http://www.w3.org/1999/xlink")).toBe(false);
    expect(esAtributoPropio("data-color", null, "rojo")).toBe(false);
  });
});
