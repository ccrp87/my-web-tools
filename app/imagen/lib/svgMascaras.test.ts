import { describe, expect, it } from "vitest";
import { puedeEnmascararCon } from "./svgMascaras";

describe("recortes y máscaras", () => {
  it("recorta solo con formas, trazados, textos y use", () => {
    expect(["path", "circle", "text", "use"].every((etiqueta: string) => puedeEnmascararCon(etiqueta, "recorte"))).toBe(true);
    expect(puedeEnmascararCon("g", "recorte")).toBe(false);
    expect(puedeEnmascararCon("image", "recorte")).toBe(false);
  });

  it("enmascara con cualquier elemento gráfico", () => {
    expect(puedeEnmascararCon("g", "mascara")).toBe(true);
    expect(puedeEnmascararCon("image", "mascara")).toBe(true);
  });
});
