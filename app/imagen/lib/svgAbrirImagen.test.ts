import { describe, expect, it } from "vitest";
import { documentoDeImagen, esDocumentoAbrible, nombreDocumentoDeImagen } from "./svgAbrirImagen";

describe("documentoDeImagen", () => {
  it("crea un SVG del tamaño de la imagen con la imagen entera", () => {
    const texto: string = documentoDeImagen("data:image/png;base64,AAA", { ancho: 640.4, alto: 480 });
    expect(texto).toContain('width="640" height="480" viewBox="0 0 640 480"');
    expect(texto).toContain('<image href="data:image/png;base64,AAA" x="0" y="0" width="640" height="480"/>');
  });
});

describe("nombreDocumentoDeImagen", () => {
  it("cambia la extensión por .svg", () => {
    expect(nombreDocumentoDeImagen("foto.vacaciones.jpg")).toBe("foto.vacaciones.svg");
    expect(nombreDocumentoDeImagen("sin-extension")).toBe("sin-extension.svg");
    expect(nombreDocumentoDeImagen(".png")).toBe("imagen.svg");
  });
});

describe("esDocumentoAbrible", () => {
  it("acepta SVG y mapas de bits, también HEIC sin tipo", () => {
    expect(esDocumentoAbrible(new File([""], "a.svg", { type: "image/svg+xml" }))).toBe(true);
    expect(esDocumentoAbrible(new File([""], "a.jpg", { type: "image/jpeg" }))).toBe(true);
    expect(esDocumentoAbrible(new File([""], "IMG_1.HEIC", { type: "" }))).toBe(true);
    expect(esDocumentoAbrible(new File([""], "a.pdf", { type: "application/pdf" }))).toBe(false);
  });
});
