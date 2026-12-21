import { describe, expect, it } from "vitest";
import { crearSvgVacio, nombreConExtensionSvg, nombreSinExtension, parsearSesion } from "./svgSesion";

describe("parsearSesion", () => {
  it("acepta una sesión completa", () => {
    expect(
      parsearSesion({ nombre: "a.svg", texto: "<svg/>", idDrive: "x1", pendienteDrive: true, actualizado: 5 }),
    ).toEqual({ nombre: "a.svg", texto: "<svg/>", idDrive: "x1", pendienteDrive: true, actualizado: 5 });
  });

  it("completa los campos opcionales que faltan", () => {
    expect(parsearSesion({ nombre: "a.svg", texto: "<svg/>" })).toEqual({
      nombre: "a.svg",
      texto: "<svg/>",
      idDrive: null,
      pendienteDrive: false,
      actualizado: 0,
    });
  });

  it("rechaza datos sin texto o con tipos incorrectos", () => {
    expect(parsearSesion(null)).toBeNull();
    expect(parsearSesion("hola")).toBeNull();
    expect(parsearSesion({ nombre: "a.svg", texto: "   " })).toBeNull();
    expect(parsearSesion({ nombre: 3, texto: "<svg/>" })).toBeNull();
  });
});

describe("nombres", () => {
  it("añade .svg solo si falta", () => {
    expect(nombreConExtensionSvg("logo", "dibujo")).toBe("logo.svg");
    expect(nombreConExtensionSvg("logo.SVG", "dibujo")).toBe("logo.SVG");
    expect(nombreConExtensionSvg("  ", "dibujo")).toBe("dibujo.svg");
  });

  it("quita la extensión para mostrar", () => {
    expect(nombreSinExtension("logo.svg")).toBe("logo");
    expect(nombreSinExtension("logo.png")).toBe("logo.png");
  });
});

describe("crearSvgVacio", () => {
  it("crea un lienzo con tamaño y viewBox enteros", () => {
    expect(crearSvgVacio(800.4, 0)).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1" viewBox="0 0 800 1">\n</svg>',
    );
  });
});
