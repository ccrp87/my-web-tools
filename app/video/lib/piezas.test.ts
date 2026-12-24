import { describe, expect, it } from "vitest";
import { mapearSubtitulos, ordenPiezas } from "./piezas";
import type { Pieza } from "./piezas";

describe("ordenPiezas", () => {
  it("sin clips deja el principal entero", () => {
    expect(ordenPiezas(10, [])).toEqual([{ tipo: "principal", desde: 0, hasta: 10 }]);
  });

  it("los clips sin posición van al final en orden de lista", () => {
    expect(ordenPiezas(10, [null, null])).toEqual([
      { tipo: "principal", desde: 0, hasta: 10 },
      { tipo: "clip", indice: 0 },
      { tipo: "clip", indice: 1 },
    ]);
  });

  it("corta el principal en cada punto de inserción, ordenado por posición", () => {
    expect(ordenPiezas(10, [7, null, 3])).toEqual([
      { tipo: "principal", desde: 0, hasta: 3 },
      { tipo: "clip", indice: 2 },
      { tipo: "principal", desde: 3, hasta: 7 },
      { tipo: "clip", indice: 0 },
      { tipo: "principal", desde: 7, hasta: 10 },
      { tipo: "clip", indice: 1 },
    ]);
  });

  it("una posición al principio o fuera del tramo no deja trozos vacíos", () => {
    expect(ordenPiezas(10, [0, 25])).toEqual([
      { tipo: "clip", indice: 0 },
      { tipo: "principal", desde: 0, hasta: 10 },
      { tipo: "clip", indice: 1 },
    ]);
  });
});

describe("partes eliminadas", () => {
  it("quita las partes eliminadas y une las que se solapan", () => {
    expect(ordenPiezas(10, [], [{ desde: 2, hasta: 4 }, { desde: 3, hasta: 5 }, { desde: 8, hasta: 12 }])).toEqual([
      { tipo: "principal", desde: 0, hasta: 2 },
      { tipo: "principal", desde: 5, hasta: 8 },
    ]);
  });

  it("un clip dentro de una parte eliminada entra justo después", () => {
    expect(ordenPiezas(10, [3], [{ desde: 2, hasta: 4 }])).toEqual([
      { tipo: "principal", desde: 0, hasta: 2 },
      { tipo: "clip", indice: 0 },
      { tipo: "principal", desde: 4, hasta: 10 },
    ]);
  });

  it("los subtítulos de la parte eliminada desaparecen y los siguientes se adelantan", () => {
    const piezas: Pieza[] = ordenPiezas(10, [], [{ desde: 2, hasta: 4 }]);
    expect(mapearSubtitulos([{ inicio: 3, fin: 6, texto: "a" }], piezas, [])).toEqual([{ inicio: 2, fin: 4, texto: "a" }]);
  });
});

describe("mapearSubtitulos", () => {
  it("desplaza los subtítulos posteriores y parte el que cruza la inserción", () => {
    const piezas: Pieza[] = ordenPiezas(10, [4]);
    const cues = mapearSubtitulos(
      [
        { inicio: 1, fin: 2, texto: "antes" },
        { inicio: 3, fin: 5, texto: "cruza" },
        { inicio: 6, fin: 7, texto: "después" },
      ],
      piezas,
      [5],
    );
    expect(cues).toEqual([
      { inicio: 1, fin: 2, texto: "antes" },
      { inicio: 3, fin: 4, texto: "cruza" },
      { inicio: 9, fin: 10, texto: "cruza" },
      { inicio: 11, fin: 12, texto: "después" },
    ]);
  });
});
