import { describe, expect, it } from "vitest";
import { bytesDeTexto, esAtributoEvento, esEnlaceScript, esEspacioEditor, redondearNumeros } from "./svgLimpieza";

describe("redondearNumeros", () => {
  it("redondea y quita ceros sobrantes", () => {
    expect(redondearNumeros("M10.12345 20.5000L-0.0001 3", 2)).toBe("M10.12 20.5L0 3");
  });

  it("no pega números escritos sin separador", () => {
    expect(redondearNumeros("M1.5.5", 0)).toBe("M2 1");
    expect(redondearNumeros("M1.25.75", 1)).toBe("M1.3.8");
  });

  it("deja intactos los enteros", () => {
    expect(redondearNumeros("0 0 24 24", 1)).toBe("0 0 24 24");
  });
});

describe("detección de contenido a quitar", () => {
  it("reconoce espacios de nombres de editores", () => {
    expect(esEspacioEditor("http://www.inkscape.org/namespaces/inkscape")).toBe(true);
    expect(esEspacioEditor("http://ns.adobe.com/AdobeIllustrator/10.0/")).toBe(true);
    expect(esEspacioEditor("http://www.w3.org/2000/svg")).toBe(false);
    expect(esEspacioEditor(null)).toBe(false);
  });

  it("reconoce eventos y enlaces javascript:", () => {
    expect(esAtributoEvento("onload")).toBe(true);
    expect(esAtributoEvento("opacity")).toBe(false);
    expect(esEnlaceScript(" JavaScript:alert(1)")).toBe(true);
    expect(esEnlaceScript("#icono")).toBe(false);
  });

  it("mide el peso en UTF-8", () => {
    expect(bytesDeTexto("añ")).toBe(3);
  });
});
