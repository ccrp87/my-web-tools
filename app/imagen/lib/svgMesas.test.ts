import { describe, expect, it } from "vitest";
import { mesaDeCaja, nombreNuevaMesa, normalizarMesa, sufijoArchivoMesa, tamanoMesa } from "./svgMesas";
import type { Mesa } from "./svgMesas";

const mesa = (nombre: string): Mesa => ({ nombre, x: 0, y: 0, ancho: 10, alto: 10 });

describe("mesas de trabajo", () => {
  it("propone el primer nombre libre", () => {
    expect(nombreNuevaMesa([])).toBe("Mesa 1");
    expect(nombreNuevaMesa([mesa("Mesa 2")])).toBe("Mesa 3");
    expect(nombreNuevaMesa([mesa("Portada"), mesa("mesa 3")])).toBe("Mesa 4");
  });

  it("corrige números, lados y nombre", () => {
    expect(normalizarMesa({ nombre: "  A   b ", x: 1.23456, y: Number.NaN, ancho: -5, alto: 20 }, "Mesa 1")).toEqual({
      nombre: "A b",
      x: 1.235,
      y: 0,
      ancho: 1,
      alto: 20,
    });
    expect(normalizarMesa(mesa("   "), "Mesa 7").nombre).toBe("Mesa 7");
  });

  it("crea una mesa con la caja dada", () => {
    expect(mesaDeCaja({ x: 5, y: 6, ancho: 100, alto: 50 }, [mesa("Mesa 1")])).toEqual({
      nombre: "Mesa 2",
      x: 5,
      y: 6,
      ancho: 100,
      alto: 50,
    });
  });

  it("pasa el tamaño de la mesa a píxeles con la escala del dibujo", () => {
    const vista = { x: 0, y: 0, ancho: 100, alto: 50 };
    expect(tamanoMesa({ nombre: "a", x: 10, y: 10, ancho: 40, alto: 20 }, { ancho: 400, alto: 200 }, vista)).toEqual({
      ancho: 160,
      alto: 80,
    });
  });

  it("deja un sufijo de archivo seguro", () => {
    expect(sufijoArchivoMesa(mesa("Portada / v2"))).toBe("Portada-v2");
    expect(sufijoArchivoMesa(mesa("***"))).toBe("mesa");
  });
});
