import { describe, expect, it } from "vitest";
import { ajustarTexto, INTERLINEADO, partirEnLineas } from "./meme";
import type { TextoAjustado } from "./meme";

/** Cada carácter mide 10 px con fuente de 10 px (escala lineal con el tamaño). */
const medirFalso = (texto: string, tamanoFuente: number = 10): number => texto.length * tamanoFuente;

describe("partirEnLineas", () => {
  it("agrupa palabras sin superar el ancho", () => {
    expect(partirEnLineas("uno dos tres cuatro", 80, (texto: string) => medirFalso(texto))).toEqual([
      "uno dos",
      "tres",
      "cuatro",
    ]);
  });

  it("respeta los saltos de línea y descarta espacios sobrantes", () => {
    expect(partirEnLineas("  hola  \n  mundo ", 500, (texto: string) => medirFalso(texto))).toEqual(["hola", "mundo"]);
  });

  it("deja sola una palabra más ancha que el máximo", () => {
    expect(partirEnLineas("a supercalifragilístico b", 50, (texto: string) => medirFalso(texto))).toEqual([
      "a",
      "supercalifragilístico",
      "b",
    ]);
  });

  it("devuelve una lista vacía con texto vacío", () => {
    expect(partirEnLineas("   ", 100, (texto: string) => medirFalso(texto))).toEqual([]);
  });
});

describe("ajustarTexto", () => {
  it("mantiene el tamaño inicial si cabe", () => {
    const resultado: TextoAjustado = ajustarTexto("hola", 500, 500, 20, 8, medirFalso);
    expect(resultado).toEqual({ lineas: ["hola"], tamanoFuente: 20 });
  });

  it("reduce el tamaño hasta que el bloque cabe en alto y ancho", () => {
    const resultado: TextoAjustado = ajustarTexto("esto es un texto bastante largo", 200, 60, 40, 8, medirFalso);
    expect(resultado.tamanoFuente).toBeLessThan(40);
    expect(resultado.lineas.length * resultado.tamanoFuente * INTERLINEADO).toBeLessThanOrEqual(60);
    resultado.lineas.forEach((linea: string) => expect(medirFalso(linea, resultado.tamanoFuente)).toBeLessThanOrEqual(200));
  });

  it("se detiene en el tamaño mínimo aunque no quepa", () => {
    const resultado: TextoAjustado = ajustarTexto("palabralarguisima", 10, 5, 40, 12, medirFalso);
    expect(resultado.tamanoFuente).toBe(12);
  });
});
