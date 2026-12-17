import { describe, expect, it } from "vitest";
import { construirNombreSalida } from "./archivos";
import { esAceptadoParaConvertir, esHeic, etiquetaDestino, etiquetaFormato } from "./convertir";

describe("esAceptadoParaConvertir", () => {
  it("acepta por tipo MIME", () => {
    expect(esAceptadoParaConvertir({ name: "a", type: "image/gif" })).toBe(true);
    expect(esAceptadoParaConvertir({ name: "a.bin", type: "image/avif" })).toBe(true);
  });

  it("acepta HEIC por extensión cuando el tipo llega vacío", () => {
    expect(esAceptadoParaConvertir({ name: "IMG_0001.HEIC", type: "" })).toBe(true);
  });

  it("rechaza otros archivos", () => {
    expect(esAceptadoParaConvertir({ name: "doc.pdf", type: "application/pdf" })).toBe(false);
    expect(esAceptadoParaConvertir({ name: "sin-extension", type: "" })).toBe(false);
  });
});

describe("esHeic", () => {
  it("detecta por tipo o extensión", () => {
    expect(esHeic({ name: "x", type: "image/heif" })).toBe(true);
    expect(esHeic({ name: "x.heic", type: "" })).toBe(true);
    expect(esHeic({ name: "x.jpg", type: "image/jpeg" })).toBe(false);
  });
});

describe("etiquetas", () => {
  it("muestra el formato de origen y destino", () => {
    expect(etiquetaFormato({ name: "a.jpg", type: "image/jpeg" })).toBe("JPG");
    expect(etiquetaFormato({ name: "a.heic", type: "" })).toBe("HEIC");
    expect(etiquetaFormato({ name: "a.bmp", type: "" })).toBe("BMP");
    expect(etiquetaDestino("image/webp")).toBe("WEBP");
  });

  it("cambia solo la extensión con sufijo vacío", () => {
    expect(construirNombreSalida("foto.heic", "", "image/jpeg")).toBe("foto.jpg");
  });
});
