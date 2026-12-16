import { describe, expect, it } from "vitest";
import { buildDownloadFileName, construirNombreSalida, formatFileSize, porcentajeAhorro, tipoSalidaDe } from "./archivos";
import { admiteCalidad, calidadParaCanvas, resolverTipoSalida } from "./comprimir";
import { nombresUnicos } from "./zip";

describe("nombres de salida", () => {
  it("cambia la extensión según el tipo y añade el sufijo", () => {
    expect(construirNombreSalida("foto.jpeg", "_comprimida", "image/webp")).toBe("foto_comprimida.webp");
    expect(construirNombreSalida("sin-extension", "_recortada", "image/jpeg")).toBe("sin-extension_recortada.jpg");
  });

  it("mantiene el nombre de quitar fondo", () => {
    expect(buildDownloadFileName("foto.jpg")).toBe("foto_sin_fondo.png");
  });

  it("evita duplicados dentro del ZIP sin distinguir mayúsculas", () => {
    expect(nombresUnicos(["a.jpg", "A.jpg", "a.jpg", "b"])).toEqual(["a.jpg", "A (2).jpg", "a (3).jpg", "b"]);
  });
});

describe("tamaños y ahorro", () => {
  it("formatea bytes", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(2048)).toBe("2.0 KB");
  });

  it("calcula el ahorro y nunca lo da negativo", () => {
    expect(porcentajeAhorro(1000, 250)).toBe(75);
    expect(porcentajeAhorro(1000, 1200)).toBe(0);
    expect(porcentajeAhorro(0, 0)).toBe(0);
  });
});

describe("formato de salida", () => {
  it("mantener conserva el tipo original y usa JPEG para lo desconocido", () => {
    expect(resolverTipoSalida("mantener", "image/png")).toBe("image/png");
    expect(resolverTipoSalida("mantener", "image/gif")).toBe("image/jpeg");
    expect(resolverTipoSalida("image/webp", "image/png")).toBe("image/webp");
    expect(tipoSalidaDe("image/webp")).toBe("image/webp");
  });

  it("solo los formatos con pérdida usan la calidad", () => {
    expect(admiteCalidad("image/png")).toBe(false);
    expect(admiteCalidad("image/jpeg")).toBe(true);
    expect(calidadParaCanvas(75)).toBe(0.75);
    expect(calidadParaCanvas(500)).toBe(1);
  });
});
