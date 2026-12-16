import { describe, expect, it } from "vitest";
import {
  fijarTamano,
  girar,
  girarTransformacion,
  moverRecorte,
  recorteInicial,
  redimensionarDesdeEsquina,
  tamanoOrientado,
  trasladarRecorte,
  TRANSFORMACION_INICIAL,
  valorProporcion,
} from "./recorte";
import type { Rect, Tamano } from "./recorte";

const IMAGEN: Tamano = { ancho: 1000, alto: 500 };

describe("recorteInicial", () => {
  it("usa toda la imagen si la proporción es libre", () => {
    expect(recorteInicial(IMAGEN, null)).toEqual({ x: 0, y: 0, ancho: 1000, alto: 500 });
  });

  it("centra el mayor cuadrado posible", () => {
    expect(recorteInicial(IMAGEN, 1)).toEqual({ x: 250, y: 0, ancho: 500, alto: 500 });
  });

  it("limita por el ancho en proporciones anchas sobre imágenes altas", () => {
    expect(recorteInicial({ ancho: 400, alto: 800 }, 16 / 9)).toEqual({ x: 0, y: 288, ancho: 400, alto: 225 });
  });
});

describe("moverRecorte", () => {
  it("no deja salir el recorte de la imagen", () => {
    const rect: Rect = { x: 100, y: 100, ancho: 200, alto: 200 };
    expect(moverRecorte(rect, -500, 900, IMAGEN)).toEqual({ x: 0, y: 300, ancho: 200, alto: 200 });
  });
});

describe("redimensionarDesdeEsquina", () => {
  const rect: Rect = { x: 100, y: 100, ancho: 200, alto: 200 };

  it("mantiene fija la esquina opuesta", () => {
    expect(redimensionarDesdeEsquina(rect, "se", { x: 500, y: 400 }, IMAGEN, null)).toEqual({
      x: 100,
      y: 100,
      ancho: 400,
      alto: 300,
    });
    expect(redimensionarDesdeEsquina(rect, "no", { x: 50, y: 20 }, IMAGEN, null)).toEqual({
      x: 50,
      y: 20,
      ancho: 250,
      alto: 280,
    });
  });

  it("respeta la proporción y el borde de la imagen", () => {
    const resultado: Rect = redimensionarDesdeEsquina(rect, "se", { x: 2000, y: 2000 }, IMAGEN, 1);
    expect(resultado).toEqual({ x: 100, y: 100, ancho: 400, alto: 400 });
  });

  it("no baja del lado mínimo", () => {
    const resultado: Rect = redimensionarDesdeEsquina(rect, "se", { x: 0, y: 0 }, IMAGEN, null);
    expect(resultado.ancho).toBe(16);
    expect(resultado.alto).toBe(16);
  });
});

describe("fijarTamano", () => {
  it("deriva el otro lado con proporción", () => {
    const rect: Rect = { x: 0, y: 0, ancho: 100, alto: 100 };
    expect(fijarTamano(rect, "ancho", 400, IMAGEN, 4 / 3)).toEqual({ x: 0, y: 0, ancho: 400, alto: 300 });
  });

  it("encoge para caber y desplaza si hace falta", () => {
    const rect: Rect = { x: 900, y: 0, ancho: 100, alto: 100 };
    expect(fijarTamano(rect, "ancho", 5000, IMAGEN, null)).toEqual({ x: 0, y: 0, ancho: 1000, alto: 100 });
  });
});

describe("trasladarRecorte", () => {
  it("conserva la posición relativa y la proporción", () => {
    const rect: Rect = { x: 250, y: 0, ancho: 500, alto: 500 };
    expect(trasladarRecorte(rect, IMAGEN, { ancho: 2000, alto: 2000 }, 1)).toEqual({
      x: 500,
      y: 500,
      ancho: 1000,
      alto: 1000,
    });
  });
});

describe("giros", () => {
  it("intercambia ancho y alto a 90 y 270 grados", () => {
    expect(tamanoOrientado(IMAGEN, 90)).toEqual({ ancho: 500, alto: 1000 });
    expect(tamanoOrientado(IMAGEN, 180)).toEqual(IMAGEN);
  });

  it("da la vuelta completa en ambos sentidos", () => {
    expect(girar(0, -1)).toBe(270);
    expect(girar(270, 1)).toBe(0);
  });

  it("invierte el giro interno con un solo volteo", () => {
    expect(girarTransformacion({ ...TRANSFORMACION_INICIAL, voltearH: true }, 1).rotacion).toBe(270);
    expect(girarTransformacion({ rotacion: 0, voltearH: true, voltearV: true }, 1).rotacion).toBe(90);
  });

  it("resuelve el valor de cada proporción", () => {
    expect(valorProporcion("libre")).toBeNull();
    expect(valorProporcion("16:9")).toBeCloseTo(16 / 9);
  });
});
