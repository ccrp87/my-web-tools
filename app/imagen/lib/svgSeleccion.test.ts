import { describe, expect, it } from "vitest";
import { desplazamientosAlinear, desplazamientosDistribuir, seCruzan, unirCajas } from "./svgAlineacion";
import { ajustarCaja, ajustarPunto, pasoRejillaInicial } from "./svgAjuste";
import type { Rect } from "./recorte";
import { aplicar, IDENTIDAD, escala, traslacion } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";
import { alternarEnSeleccion, compararRutas, normalizarSeleccion, sonHermanas } from "./svgRutas";
import { cajaEnSistema, giroDeMatriz, matrizDeMedida, matrizEnPadre, matrizVolteo } from "./svgTransformacion";
import type { Medidas } from "./svgTransformacion";

function cerca(punto: Punto, esperado: Punto): void {
  expect(punto.x).toBeCloseTo(esperado.x, 6);
  expect(punto.y).toBeCloseTo(esperado.y, 6);
}

describe("selección múltiple", () => {
  it("ordena las rutas como el documento", () => {
    expect(["2", "0/1", "10", "0"].sort(compararRutas)).toEqual(["0", "0/1", "2", "10"]);
  });

  it("quita repetidos y anidados", () => {
    expect(normalizarSeleccion(["1", "1/0", "2", "1"])).toEqual(["1", "2"]);
  });

  it("Mayús+clic añade, quita y sustituye ancestros", () => {
    expect(alternarEnSeleccion(["1"], "2")).toEqual(["1", "2"]);
    expect(alternarEnSeleccion(["1", "2"], "1")).toEqual(["2"]);
    expect(alternarEnSeleccion(["1", "3"], "1/0")).toEqual(["3", "1/0"]);
  });

  it("sabe si las rutas son hermanas", () => {
    expect(sonHermanas(["1/0", "1/2"])).toBe(true);
    expect(sonHermanas(["1", "1/2"])).toBe(false);
    expect(sonHermanas([])).toBe(false);
  });
});

describe("alinear y distribuir", () => {
  const a: Rect = { x: 0, y: 0, ancho: 10, alto: 10 };
  const b: Rect = { x: 30, y: 20, ancho: 20, alto: 40 };

  it("une cajas", () => {
    expect(unirCajas([a, b])).toEqual({ x: 0, y: 0, ancho: 50, alto: 60 });
    expect(unirCajas([])).toBeNull();
  });

  it("detecta cajas que se cruzan", () => {
    expect(seCruzan(a, { x: 5, y: 5, ancho: 1, alto: 1 })).toBe(true);
    expect(seCruzan(a, b)).toBe(false);
  });

  it("alinea con la referencia", () => {
    const referencia: Rect = unirCajas([a, b]) as Rect;
    expect(desplazamientosAlinear([a, b], "derecha", referencia)).toEqual([
      { x: 40, y: 0 },
      { x: 0, y: 0 },
    ]);
    expect(desplazamientosAlinear([a, b], "centroVertical", referencia)).toEqual([
      { x: 0, y: 25 },
      { x: 0, y: -10 },
    ]);
  });

  it("reparte el hueco sin mover los extremos", () => {
    const cajas: Rect[] = [
      { x: 0, y: 0, ancho: 10, alto: 10 },
      { x: 90, y: 0, ancho: 10, alto: 10 },
      { x: 20, y: 0, ancho: 20, alto: 10 },
    ];
    // Ocupan 40 de 100: dos huecos de 30. La del medio va a x = 40.
    expect(desplazamientosDistribuir(cajas, "horizontal")).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
      { x: 20, y: 0 },
    ]);
    expect(desplazamientosDistribuir(cajas.slice(0, 2), "horizontal")).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ]);
  });
});

describe("ajuste magnético", () => {
  const caja: Rect = { x: 0, y: 0, ancho: 10, alto: 10 };

  it("lleva un borde a la guía cercana", () => {
    const resultado = ajustarCaja(caja, { x: 47, y: 0 }, { xs: [50], ys: [] }, null);
    // El centro (52) queda a 2 de 50; el borde izquierdo (47), a 3: gana el centro.
    expect(resultado.delta).toEqual({ x: 45, y: 0 });
    expect(resultado.guias).toEqual({ x: 50, y: null });
  });

  it("no ajusta lejos del umbral", () => {
    const resultado = ajustarCaja(caja, { x: 30, y: 0 }, { xs: [50], ys: [] }, null);
    expect(resultado.delta).toEqual({ x: 30, y: 0 });
    expect(resultado.guias.x).toBeNull();
  });

  it("ajusta a la cuadrícula sin dibujar guía", () => {
    const resultado = ajustarPunto({ x: 23, y: 38 }, { xs: [], ys: [] }, { origen: { x: 0, y: 0 }, paso: { x: 20, y: 20 } });
    expect(resultado.punto).toEqual({ x: 20, y: 40 });
    expect(resultado.guias).toEqual({ x: null, y: null });
  });

  it("elige un paso de cuadrícula redondo", () => {
    expect(pasoRejillaInicial({ ancho: 320, alto: 100 })).toBe(10);
    expect(pasoRejillaInicial({ ancho: 1024, alto: 768 })).toBe(20);
    expect(pasoRejillaInicial({ ancho: 24, alto: 24 })).toBe(1);
  });
});

describe("transformaciones en pantalla", () => {
  it("traduce una transformación de pantalla al transform del elemento", () => {
    const padre: Matriz = escala(2, 2);
    const transform: Matriz = traslacion(5, 0);
    const resultado: Matriz = matrizEnPadre(padre, traslacion(10, 0), transform);
    // 10 px de pantalla son 5 unidades del padre (escala 2).
    cerca(aplicar(resultado, { x: 0, y: 0 }), { x: 10, y: 0 });
  });

  it("calcula el giro de una matriz", () => {
    expect(giroDeMatriz(IDENTIDAD)).toBe(0);
    expect(giroDeMatriz({ a: 0, b: 1, c: -1, d: 0, e: 0, f: 0 })).toBeCloseTo(90);
  });

  it("cambia posición, tamaño y giro desde los campos numéricos", () => {
    const medidas: Medidas = { x: 10, y: 10, ancho: 20, alto: 10, giro: 0 };
    const documento: Matriz = escala(2, 2);
    cerca(aplicar(matrizDeMedida(medidas, "x", 15, documento, false), { x: 0, y: 0 }), { x: 10, y: 0 });
    const ancho: Matriz = matrizDeMedida(medidas, "ancho", 40, documento, false);
    // La esquina (20, 20 en pantalla) queda fija y el ancho se duplica.
    cerca(aplicar(ancho, { x: 20, y: 20 }), { x: 20, y: 20 });
    cerca(aplicar(ancho, { x: 60, y: 40 }), { x: 100, y: 40 });
    const proporcional: Matriz = matrizDeMedida(medidas, "ancho", 40, documento, true);
    cerca(aplicar(proporcional, { x: 60, y: 40 }), { x: 100, y: 60 });
    const giro: Matriz = matrizDeMedida(medidas, "giro", 180, documento, false);
    // El centro (40, 30 en pantalla) no se mueve.
    cerca(aplicar(giro, { x: 40, y: 30 }), { x: 40, y: 30 });
  });

  it("voltea sobre el centro de la caja", () => {
    const volteo: Matriz = matrizVolteo({ x: 0, y: 0, ancho: 10, alto: 4 }, "horizontal");
    cerca(aplicar(volteo, { x: 0, y: 1 }), { x: 10, y: 1 });
  });

  it("pasa una caja de pantalla a otro sistema", () => {
    expect(cajaEnSistema({ x: 10, y: 10, ancho: 20, alto: 20 }, escala(0.5, 0.5))).toEqual({ x: 5, y: 5, ancho: 10, alto: 10 });
  });
});
