import { describe, expect, it } from "vitest";
import { etiquetaCombinable, indiceDeEstilo } from "./svgBuscatrazos";

describe("buscatrazos", () => {
  it("al restar manda la forma de abajo; en lo demás, la de arriba", () => {
    expect(indiceDeEstilo("restar", 3)).toBe(0);
    expect(indiceDeEstilo("unir", 3)).toBe(2);
    expect(indiceDeEstilo("intersecar", 2)).toBe(1);
    expect(indiceDeEstilo("excluir", 2)).toBe(1);
  });

  it("solo combina trazados y formas cerradas", () => {
    expect(["path", "rect", "circle", "ellipse", "polygon", "polyline"].every(etiquetaCombinable)).toBe(true);
    expect(["text", "image", "line", "g", "use"].some(etiquetaCombinable)).toBe(false);
  });
});
