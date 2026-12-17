import { describe, expect, it } from "vitest";
import { copiaTesela, planTeselas, rgbaARgb, validarTamano, zonaARgba } from "./ampliar";
import type { Tesela } from "./ampliar";
import type { Rect } from "./recorte";

function area(rect: Rect): number {
  return rect.ancho * rect.alto;
}

describe("planTeselas", () => {
  it("cubre toda la imagen con las zonas útiles, sin solaparlas", () => {
    const teselas: Tesela[] = planTeselas({ ancho: 350, alto: 170 }, 160, 12);
    expect(teselas).toHaveLength(6);
    const total: number = teselas.reduce((suma: number, tesela: Tesela) => suma + area(tesela.util), 0);
    expect(total).toBe(350 * 170);
    expect(teselas[2].util).toEqual({ x: 320, y: 0, ancho: 30, alto: 160 });
    expect(teselas[5].util).toEqual({ x: 320, y: 160, ancho: 30, alto: 10 });
  });

  it("añade el solape sin salirse de la imagen", () => {
    const teselas: Tesela[] = planTeselas({ ancho: 350, alto: 170 }, 160, 12);
    expect(teselas[0].entrada).toEqual({ x: 0, y: 0, ancho: 172, alto: 170 });
    expect(teselas[1].entrada).toEqual({ x: 148, y: 0, ancho: 184, alto: 170 });
    expect(teselas[4].entrada).toEqual({ x: 148, y: 148, ancho: 184, alto: 22 });
  });

  it("una imagen pequeña es una sola tesela", () => {
    expect(planTeselas({ ancho: 100, alto: 80 }, 160, 12)).toEqual([
      { entrada: { x: 0, y: 0, ancho: 100, alto: 80 }, util: { x: 0, y: 0, ancho: 100, alto: 80 } },
    ]);
  });

  it("devuelve vacío para tamaños inválidos", () => {
    expect(planTeselas({ ancho: 0, alto: 10 }, 160, 12)).toEqual([]);
  });
});

describe("copiaTesela", () => {
  it("escala el origen relativo a la entrada y el destino absoluto", () => {
    const tesela: Tesela = { entrada: { x: 148, y: 0, ancho: 184, alto: 170 }, util: { x: 160, y: 0, ancho: 160, alto: 160 } };
    expect(copiaTesela(tesela, 2)).toEqual({
      origen: { x: 24, y: 0, ancho: 320, alto: 320 },
      destino: { x: 320, y: 0, ancho: 320, alto: 320 },
    });
  });
});

describe("validarTamano", () => {
  it("acepta imágenes dentro del límite", () => {
    expect(validarTamano({ ancho: 1024, alto: 600 }, 2).valido).toBe(true);
    expect(validarTamano({ ancho: 512, alto: 512 }, 4).valido).toBe(true);
  });

  it("propone un tamaño reducido con la misma proporción", () => {
    expect(validarTamano({ ancho: 2048, alto: 1000 }, 2)).toEqual({
      valido: false,
      ladoMaximo: 1024,
      tamanoReducido: { ancho: 1024, alto: 500 },
    });
    expect(validarTamano({ ancho: 600, alto: 1200 }, 4).tamanoReducido).toEqual({ ancho: 256, alto: 512 });
  });
});

describe("conversión de píxeles", () => {
  it("rgbaARgb descarta el alfa", () => {
    expect(Array.from(rgbaARgb(new Uint8ClampedArray([1, 2, 3, 4, 5, 6, 7, 8])))).toEqual([1, 2, 3, 5, 6, 7]);
  });

  it("zonaARgba copia la zona pedida y la deja opaca", () => {
    // Imagen RGB de 3×2: el píxel (x, y) vale 10·y + x en los tres canales.
    const datos: number[] = [];
    for (let y: number = 0; y < 2; y += 1) {
      for (let x: number = 0; x < 3; x += 1) {
        datos.push(10 * y + x, 10 * y + x, 10 * y + x);
      }
    }
    const zona: Uint8ClampedArray = zonaARgba(datos, 3, 3, { x: 1, y: 1, ancho: 2, alto: 1 });
    expect(Array.from(zona)).toEqual([11, 11, 11, 255, 12, 12, 12, 255]);
  });
});
