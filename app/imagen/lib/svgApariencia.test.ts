import { describe, expect, it } from "vitest";
import { estiloParaCopiar, valorCopiable } from "./svgCuentagotas";
import { idDeReferencia } from "./svgDefiniciones";
import {
  anguloDeExtremos,
  cssDeParadas,
  extremosDeAngulo,
  fraccion,
  interpolarColor,
  paradaEn,
  paradasIniciales,
} from "./svgDegradados";
import type { ParadaDegradado } from "./svgDegradados";
import { atributosDeForma, puntosPoligono } from "./svgFormas";
import type { Punto } from "./svgMatriz";
import { colocarImagen, tamanoLimitado } from "./svgImagen";
import { bloquesLatinos, familiaPrincipal, fuenteDe, urlHojaGoogle, valorFamilia } from "./svgTexto";
import type { FuenteDisponible } from "./svgTexto";
import { normalizarPatron, patronDiscontinuo, tipoDiscontinuo } from "./svgTrazoAvanzado";

describe("degradados", () => {
  it("recorre toda la caja con cualquier ángulo", () => {
    expect(extremosDeAngulo(0)).toEqual({ x1: 0, y1: 0.5, x2: 1, y2: 0.5 });
    expect(extremosDeAngulo(90)).toEqual({ x1: 0.5, y1: 0, x2: 0.5, y2: 1 });
    expect(extremosDeAngulo(45)).toEqual({ x1: 0, y1: 0, x2: 1, y2: 1 });
  });

  it("deduce el ángulo de los extremos", () => {
    expect(anguloDeExtremos({ x1: 0, y1: 0, x2: 1, y2: 0 })).toBe(0);
    expect(anguloDeExtremos({ x1: 0.5, y1: 1, x2: 0.5, y2: 0 })).toBe(270);
    expect(anguloDeExtremos(extremosDeAngulo(135))).toBe(135);
  });

  it("lee porcentajes y números", () => {
    expect(fraccion("50%", 0)).toBe(0.5);
    expect(fraccion("0.3", 0)).toBe(0.3);
    expect(fraccion(null, 1)).toBe(1);
    expect(fraccion("abc", 1)).toBe(1);
  });

  it("interpola colores y paradas", () => {
    expect(interpolarColor("#000000", "#ffffff", 0.5)).toBe("#808080");
    const paradas: ParadaDegradado[] = [
      { posicion: 1, color: "#ffffff", opacidad: 0 },
      { posicion: 0, color: "#000000", opacidad: 1 },
    ];
    expect(paradaEn(paradas, 0.5)).toEqual({ posicion: 0.5, color: "#808080", opacidad: 0.5 });
    expect(paradaEn(paradas, 2).posicion).toBe(1);
  });

  it("empieza del color actual a blanco y se ve en CSS", () => {
    const iniciales: ParadaDegradado[] = paradasIniciales("#ff0000");
    expect(iniciales.map((parada: ParadaDegradado) => parada.color)).toEqual(["#ff0000", "#ffffff"]);
    expect(cssDeParadas(iniciales)).toBe("linear-gradient(90deg, rgba(255, 0, 0, 1) 0%, rgba(255, 255, 255, 1) 100%)");
  });

  it("reconoce referencias url(#id)", () => {
    expect(idDeReferencia('url("#degradado-1")')).toBe("degradado-1");
    expect(idDeReferencia("url(#a)")).toBe("a");
    expect(idDeReferencia("#ff0000")).toBeNull();
  });
});

describe("trazo avanzado", () => {
  it("escala los patrones con el grosor", () => {
    expect(patronDiscontinuo("guiones", 2)).toBe("6 4");
    expect(patronDiscontinuo("puntos", 2)).toBe("0 4");
    expect(patronDiscontinuo("continuo", 2)).toBeNull();
  });

  it("normaliza y reconoce los patrones", () => {
    expect(normalizarPatron("6px, 4px")).toBe("6 4");
    expect(normalizarPatron("none")).toBeNull();
    expect(tipoDiscontinuo("6, 4", 2)).toBe("guiones");
    expect(tipoDiscontinuo(null, 2)).toBe("continuo");
    expect(tipoDiscontinuo("1 7 3", 2)).toBe("personalizado");
  });
});

describe("polígono y estrella", () => {
  it("reparte los vértices en el círculo", () => {
    const puntos: Punto[] = puntosPoligono({ x: 0, y: 0 }, 10, 4, 0);
    expect(puntos).toHaveLength(4);
    expect(puntos[1].x).toBeCloseTo(0, 6);
    expect(puntos[1].y).toBeCloseTo(10, 6);
  });

  it("la estrella alterna radios y respeta los límites de lados", () => {
    const estrella: Punto[] = puntosPoligono({ x: 0, y: 0 }, 10, 5, 0, 0.5);
    expect(estrella).toHaveLength(10);
    expect(Math.hypot(estrella[1].x, estrella[1].y)).toBeCloseTo(5, 6);
    expect(puntosPoligono({ x: 0, y: 0 }, 10, 1, 0)).toHaveLength(3);
  });

  it("con Mayús queda derecho (un vértice arriba)", () => {
    const { points } = atributosDeForma("poligono", { x: 50, y: 50 }, { x: 90, y: 80 }, true, { lados: 3, puntas: 5 });
    expect(points.split(" ")[0]).toBe("50,0");
  });
});

describe("texto", () => {
  const roboto: FuenteDisponible = { familia: "Open Sans", nombre: "Open Sans", generica: "sans-serif", google: [400, 700] };

  it("escribe y reconoce familias", () => {
    expect(valorFamilia(roboto)).toBe("'Open Sans', sans-serif");
    expect(familiaPrincipal("'Open Sans', sans-serif")).toBe("Open Sans");
    expect(fuenteDe('"Open Sans", sans-serif')?.familia).toBe("Open Sans");
    expect(fuenteDe("Comic Neue")).toBeNull();
  });

  it("pide los pesos a Google y se queda con el subconjunto latino", () => {
    expect(urlHojaGoogle(roboto)).toBe("https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;700&display=swap");
    const css: string = "/* cyrillic */\n@font-face { src: url(a.woff2); }\n/* latin */\n@font-face { src: url(b.woff2); }";
    expect(bloquesLatinos(css)).toEqual(["@font-face { src: url(b.woff2); }"]);
    expect(bloquesLatinos("@font-face { src: url(c); }")).toHaveLength(1);
  });
});

describe("imágenes", () => {
  it("reduce sin ampliar", () => {
    expect(tamanoLimitado({ ancho: 4000, alto: 2000 }, 2048)).toEqual({ ancho: 2048, alto: 1024 });
    expect(tamanoLimitado({ ancho: 100, alto: 50 }, 2048)).toEqual({ ancho: 100, alto: 50 });
  });

  it("centra la imagen sin pasar del 80 % del dibujo", () => {
    expect(colocarImagen({ ancho: 1000, alto: 500 }, { x: 0, y: 0, ancho: 100, alto: 100 })).toEqual({
      x: 10,
      y: 30,
      ancho: 80,
      alto: 40,
    });
    expect(colocarImagen({ ancho: 10, alto: 10 }, { x: 0, y: 0, ancho: 100, alto: 100 })).toEqual({
      x: 45,
      y: 45,
      ancho: 10,
      alto: 10,
    });
  });
});

describe("cuentagotas", () => {
  it("prepara los valores calculados para escribirlos", () => {
    expect(valorCopiable("fill", "rgb(255, 0, 0)")).toBe("#ff0000");
    expect(valorCopiable("stroke-width", "2.5px")).toBe("2.5");
    expect(valorCopiable("opacity", "1")).toBeNull();
    expect(valorCopiable("stroke-dasharray", "6px, 4px")).toBe("6 4");
  });

  it("solo copia la letra si el origen es un texto", () => {
    const leer = (propiedad: string): string => (propiedad === "font-size" ? "20px" : "");
    expect(estiloParaCopiar(leer, false)).toEqual({});
    expect(estiloParaCopiar(leer, true)).toEqual({ "font-size": "20" });
  });
});
