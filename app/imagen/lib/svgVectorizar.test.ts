import { describe, expect, it } from "vitest";
import { cajaContenido, capasDeTrazado, rgbAHex } from "./svgVectorizar";

describe("vectorizar imagen", () => {
  it("junta los trazados del mismo color y descarta lo transparente", () => {
    const svg: string =
      '<svg width="4" height="4" version="1.1" xmlns="http://www.w3.org/2000/svg" desc="x" >' +
      '<path fill="rgb(255,0,0)" stroke="rgb(255,0,0)" stroke-width="1" opacity="1" d="M 0 0 L 1 0 Z " />' +
      '<path fill="rgb(0,0,0)" stroke="rgb(0,0,0)" stroke-width="1" opacity="0" d="M 0 0 L 4 0 Z " />' +
      '<path fill="rgb(255,0,0)" stroke="rgb(255,0,0)" stroke-width="1" opacity="1" d="M 2 2 L 3 2 Z " />' +
      '<path fill="rgb(0,128,255)" stroke="rgb(0,128,255)" stroke-width="1" opacity="0.5" d="M 1 1 L 2 1 Z " />' +
      "</svg>";
    expect(capasDeTrazado(svg)).toEqual([
      { relleno: "#ff0000", opacidad: 1, d: "M 0 0 L 1 0 Z M 2 2 L 3 2 Z" },
      { relleno: "#0080ff", opacidad: 0.5, d: "M 1 1 L 2 1 Z" },
    ]);
  });

  it("pasa rgb() a hexadecimal", () => {
    expect(rgbAHex("rgb(1,2,255)")).toBe("#0102ff");
    expect(rgbAHex("red")).toBe("red");
  });

  it("encaja la imagen en su caja como preserveAspectRatio", () => {
    const caja = { x: 10, y: 20, ancho: 200, alto: 100 };
    const natural = { ancho: 50, alto: 50 };
    expect(cajaContenido(caja, natural, null)).toEqual({ x: 60, y: 20, ancho: 100, alto: 100 });
    expect(cajaContenido(caja, natural, "xMinYMin meet")).toEqual({ x: 10, y: 20, ancho: 100, alto: 100 });
    expect(cajaContenido(caja, natural, "xMaxYMid")).toEqual({ x: 110, y: 20, ancho: 100, alto: 100 });
    expect(cajaContenido(caja, natural, "none")).toEqual(caja);
    expect(cajaContenido(caja, natural, "xMidYMid slice")).toEqual({ x: 10, y: -30, ancho: 200, alto: 200 });
  });
});
