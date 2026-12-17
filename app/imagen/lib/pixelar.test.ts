import { describe, expect, it } from "vitest";
import { ampliarCaja, esZonaValida, normalizarRect, radioDifuminado, tamanoBloque } from "./pixelar";
import type { Tamano } from "./recorte";

const IMAGEN: Tamano = { ancho: 1000, alto: 500 };

describe("normalizarRect", () => {
  it("crea el rectángulo en cualquier dirección de arrastre", () => {
    expect(normalizarRect({ x: 300, y: 200 }, { x: 100, y: 50 }, IMAGEN)).toEqual({
      x: 100,
      y: 50,
      ancho: 200,
      alto: 150,
    });
  });

  it("recorta a los bordes de la imagen y redondea", () => {
    expect(normalizarRect({ x: -20.4, y: 450.6 }, { x: 1200, y: 600 }, IMAGEN)).toEqual({
      x: 0,
      y: 451,
      ancho: 1000,
      alto: 49,
    });
  });
});

describe("ampliarCaja", () => {
  it("agranda desde el centro", () => {
    expect(ampliarCaja({ x: 100, y: 100, ancho: 100, alto: 100 }, 1.2, IMAGEN)).toEqual({
      x: 90,
      y: 90,
      ancho: 120,
      alto: 120,
    });
  });

  it("no se sale de la imagen", () => {
    expect(ampliarCaja({ x: 0, y: 450, ancho: 100, alto: 50 }, 2, IMAGEN)).toEqual({
      x: 0,
      y: 425,
      ancho: 150,
      alto: 75,
    });
  });
});

describe("tamanoBloque", () => {
  const zona = { x: 0, y: 0, ancho: 400, alto: 200 };

  it("crece con la intensidad y usa el lado menor", () => {
    expect(tamanoBloque(zona, 1)).toBe(4);
    expect(tamanoBloque(zona, 100)).toBe(50);
    expect(tamanoBloque(zona, 50)).toBeGreaterThan(tamanoBloque(zona, 20));
  });

  it("nunca baja de 2 px y limita la intensidad", () => {
    expect(tamanoBloque({ x: 0, y: 0, ancho: 10, alto: 10 }, 1)).toBe(2);
    expect(tamanoBloque(zona, 500)).toBe(tamanoBloque(zona, 100));
  });

  it("el radio de difuminado sigue al bloque", () => {
    expect(radioDifuminado(zona, 100)).toBeCloseTo(30);
  });
});

describe("esZonaValida", () => {
  it("descarta zonas diminutas", () => {
    expect(esZonaValida({ x: 0, y: 0, ancho: 7, alto: 50 })).toBe(false);
    expect(esZonaValida({ x: 0, y: 0, ancho: 8, alto: 8 })).toBe(true);
  });
});
