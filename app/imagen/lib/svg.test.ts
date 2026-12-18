import { describe, expect, it } from "vitest";
import {
  componerRecorteSvg,
  escalarTamano,
  esImagenOSvg,
  esSvg,
  factorTrabajo,
  leerViewBox,
  longitudEnPixeles,
  seDeforma,
  tamanoExportacion,
  tamanoIntrinseco,
  transformacionSvg,
} from "./svg";
import { TRANSFORMACION_INICIAL } from "./recorte";

describe("esSvg", () => {
  it("reconoce el tipo MIME o la extensión", () => {
    expect(esSvg(new File([""], "logo.svg", { type: "image/svg+xml" }))).toBe(true);
    expect(esSvg(new File([""], "LOGO.SVG", { type: "" }))).toBe(true);
    expect(esSvg(new File([""], "foto.png", { type: "image/png" }))).toBe(false);
  });
});

describe("longitudEnPixeles", () => {
  it("convierte unidades absolutas", () => {
    expect(longitudEnPixeles("40")).toBe(40);
    expect(longitudEnPixeles("40px")).toBe(40);
    expect(longitudEnPixeles("1in")).toBe(96);
    expect(longitudEnPixeles("72pt")).toBe(96);
  });

  it("descarta valores relativos o inválidos", () => {
    expect(longitudEnPixeles("100%")).toBeNull();
    expect(longitudEnPixeles("2em")).toBeNull();
    expect(longitudEnPixeles("auto")).toBeNull();
    expect(longitudEnPixeles("0")).toBeNull();
    expect(longitudEnPixeles(null)).toBeNull();
  });
});

describe("leerViewBox", () => {
  it("acepta espacios y comas", () => {
    expect(leerViewBox("0, 0 24 12")).toEqual({ x: 0, y: 0, ancho: 24, alto: 12 });
  });

  it("rechaza cajas vacías o mal formadas", () => {
    expect(leerViewBox("0 0 0 10")).toBeNull();
    expect(leerViewBox("0 0 10")).toBeNull();
  });
});

describe("tamanoIntrinseco", () => {
  it("usa width y height si existen", () => {
    expect(tamanoIntrinseco({ width: "200", height: "100", viewBox: "0 0 20 20" })).toEqual({ ancho: 200, alto: 100 });
  });

  it("deduce el lado que falta por la proporción del viewBox", () => {
    expect(tamanoIntrinseco({ width: "100", height: null, viewBox: "0 0 40 20" })).toEqual({ ancho: 100, alto: 50 });
    expect(tamanoIntrinseco({ width: "100%", height: "100%", viewBox: "0 0 24 24" })).toEqual({ ancho: 24, alto: 24 });
  });

  it("usa 300 × 150 si no hay ningún dato", () => {
    expect(tamanoIntrinseco({ width: null, height: null, viewBox: null })).toEqual({ ancho: 300, alto: 150 });
  });
});

describe("factorTrabajo", () => {
  it("amplía los SVG pequeños y reduce los enormes", () => {
    expect(factorTrabajo({ ancho: 24, alto: 12 })).toBeCloseTo(1024 / 24);
    expect(factorTrabajo({ ancho: 2000, alto: 1000 })).toBe(1);
    expect(factorTrabajo({ ancho: 8192, alto: 100 })).toBe(0.5);
  });

  it("escala el tamaño redondeando", () => {
    expect(escalarTamano({ ancho: 24, alto: 12 }, 1024 / 24)).toEqual({ ancho: 1024, alto: 512 });
  });
});

describe("transformacionSvg", () => {
  it("es la identidad sin giro ni volteo", () => {
    expect(transformacionSvg({ ancho: 100, alto: 50 }, TRANSFORMACION_INICIAL)).toBe(
      "translate(50 25) scale(1 1) rotate(0) translate(-50 -25)",
    );
  });

  it("intercambia el centro al girar 90°", () => {
    expect(transformacionSvg({ ancho: 100, alto: 50 }, { rotacion: 90, voltearH: true, voltearV: false })).toBe(
      "translate(25 50) scale(-1 1) rotate(90) translate(-50 -25)",
    );
  });
});

describe("tamanoExportacion", () => {
  it("multiplica por la escala", () => {
    expect(tamanoExportacion({ ancho: 300, alto: 150 }, 2)).toEqual({ ancho: 600, alto: 300 });
  });

  it("limita el lado mayor a 8192 px", () => {
    expect(tamanoExportacion({ ancho: 4000, alto: 1000 }, 4)).toEqual({ ancho: 8192, alto: 2048 });
  });
});

describe("seDeforma", () => {
  it("ignora el redondeo de un escalado proporcional", () => {
    expect(seDeforma({ ancho: 333, alto: 100 }, { ancho: 167, alto: 50 })).toBe(false);
  });

  it("detecta un estirado", () => {
    expect(seDeforma({ ancho: 100, alto: 100 }, { ancho: 200, alto: 100 })).toBe(true);
  });
});

describe("esImagenOSvg", () => {
  it("acepta JPG, PNG, WEBP y SVG", () => {
    expect(esImagenOSvg(new File([""], "a.png", { type: "image/png" }))).toBe(true);
    expect(esImagenOSvg(new File([""], "a.svg", { type: "" }))).toBe(true);
    expect(esImagenOSvg(new File([""], "a.gif", { type: "image/gif" }))).toBe(false);
  });
});

describe("componerRecorteSvg", () => {
  it("usa el recorte como viewBox y devuelve la escala original", () => {
    const resultado: string = componerRecorteSvg(
      "<svg/>",
      { ancho: 1024, alto: 512 },
      TRANSFORMACION_INICIAL,
      { x: 100, y: 50, ancho: 512, alto: 256 },
      1024 / 24,
    );
    expect(resultado).toContain('width="12" height="6"');
    expect(resultado).toContain('viewBox="100 50 512 256"');
    expect(resultado).toContain("<svg/></g></svg>");
  });
});
