import { describe, expect, it } from "vitest";
import { claveColor, extraerColores, reemplazarColor } from "./svgColores";
import type { ColorSvg } from "./svgColores";

describe("claveColor", () => {
  it("normaliza hex y rgb a #rrggbb", () => {
    expect(claveColor("#ABC")).toBe("#aabbcc");
    expect(claveColor("#aabbccff")).toBe("#aabbcc");
    expect(claveColor("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(claveColor("rgba(255 0 0 / 50%)")).toBe("#ff000080");
  });

  it("descarta palabras que no son colores", () => {
    expect(claveColor("none")).toBeNull();
    expect(claveColor("currentColor")).toBeNull();
    expect(claveColor("freeze")).toBeNull();
    expect(claveColor("Red")).toBe("red");
  });
});

const SVG: string = [
  '<svg xmlns="http://www.w3.org/2000/svg">',
  "<style>.a { fill: #F00; stroke: url(#fade) }</style>",
  '<rect fill="#ff0000" stroke="blue" style="stroke-width:2;stop-color:rgb(0,0,255)"/>',
  '<use href="#fade" fill="none"/>',
  '<animate attributeName="x" fill="freeze"/>',
  "</svg>",
].join("");

describe("extraerColores", () => {
  it("agrupa el mismo color escrito de formas distintas y lo ordena por usos", () => {
    const colores: ColorSvg[] = extraerColores(SVG);
    expect(colores.map((color: ColorSvg) => [color.clave, color.usos])).toEqual([
      ["#ff0000", 2],
      ["blue", 1],
      ["#0000ff", 1],
    ]);
  });

  it("no confunde referencias #id con colores", () => {
    const claves: string[] = extraerColores(SVG).map((color: ColorSvg) => color.clave);
    expect(claves).not.toContain("#fade");
    expect(claves).not.toContain("fade");
  });
});

describe("reemplazarColor", () => {
  it("sustituye todas las apariciones del color", () => {
    const resultado: string = reemplazarColor(SVG, "#ff0000", "#00FF00");
    expect(resultado).toContain(".a { fill: #00ff00;");
    expect(resultado).toContain('<rect fill="#00ff00"');
    expect(resultado).toContain('href="#fade"');
  });

  it("conserva la transparencia del original", () => {
    expect(reemplazarColor('<path fill="rgba(255,0,0,0.5)"/>', "#ff000080", "#000000")).toBe('<path fill="#00000080"/>');
  });
});
