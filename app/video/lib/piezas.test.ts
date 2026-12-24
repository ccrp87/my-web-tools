import { describe, expect, it } from "vitest";
import { aplicarVelocidades, duracionPieza, mapearSubtitulos, ordenPiezas, segundoEnPrincipal, tiempoEnResultado } from "./piezas";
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

describe("tiempoEnResultado", () => {
  const piezas: Pieza[] = ordenPiezas(10, [4], [{ desde: 1, hasta: 2 }]);

  it("descuenta las partes eliminadas y suma los clips insertados antes", () => {
    expect(tiempoEnResultado(piezas, [3], 0.5)).toBe(0.5);
    expect(tiempoEnResultado(piezas, [3], 3)).toBe(2);
    expect(tiempoEnResultado(piezas, [3], 5)).toBe(7);
  });

  it("un segundo eliminado va al inicio de la parte siguiente y uno pasado el final, al final", () => {
    expect(tiempoEnResultado(piezas, [3], 1.5)).toBe(1);
    expect(tiempoEnResultado(piezas, [3], 30)).toBe(12);
  });
});

describe("segundoEnPrincipal", () => {
  // Principal 0–1 y 2–4, clip de 3 s, principal 4–10: resultado de 12 s.
  const piezas: Pieza[] = ordenPiezas(10, [4], [{ desde: 1, hasta: 2 }]);

  it("deshace la conversión de tiempoEnResultado en las partes del principal", () => {
    expect(segundoEnPrincipal(piezas, [3], 0.5)).toBe(0.5);
    expect(segundoEnPrincipal(piezas, [3], 2)).toBe(3);
    expect(segundoEnPrincipal(piezas, [3], 7)).toBe(5);
  });

  it("durante un clip queda en su punto de entrada y pasado el final, al final", () => {
    expect(segundoEnPrincipal(piezas, [3], 4.5)).toBe(4);
    expect(segundoEnPrincipal(piezas, [3], 50)).toBe(10);
  });
});

describe("aplicarVelocidades", () => {
  const piezas: Pieza[] = aplicarVelocidades(ordenPiezas(10, []), [{ desde: 2, hasta: 4, velocidad: 2 }]);

  it("parte el principal en los bordes del tramo con velocidad propia", () => {
    expect(piezas).toEqual([
      { tipo: "principal", desde: 0, hasta: 2 },
      { tipo: "principal", desde: 2, hasta: 4, velocidad: 2 },
      { tipo: "principal", desde: 4, hasta: 10 },
    ]);
  });

  it("el tramo rápido dura la mitad y desplaza lo que sigue", () => {
    expect(duracionPieza(piezas[1], [])).toBe(1);
    expect(tiempoEnResultado(piezas, [], 3)).toBe(2.5);
    expect(tiempoEnResultado(piezas, [], 6)).toBe(5);
  });

  it("el inverso recorre el tramo rápido al doble", () => {
    expect(segundoEnPrincipal(piezas, [], 2.5)).toBe(3);
    expect(segundoEnPrincipal(piezas, [], 5)).toBe(6);
  });

  it("los subtítulos dentro del tramo se comprimen", () => {
    expect(mapearSubtitulos([{ inicio: 2, fin: 4, texto: "a" }], piezas, [])).toEqual([{ inicio: 2, fin: 3, texto: "a" }]);
  });

  it("no toca los clips ni las partes fuera de los intervalos", () => {
    const conClip: Pieza[] = aplicarVelocidades(ordenPiezas(4, [2]), [{ desde: 1, hasta: 3, velocidad: 0.5 }]);
    expect(conClip).toEqual([
      { tipo: "principal", desde: 0, hasta: 1 },
      { tipo: "principal", desde: 1, hasta: 2, velocidad: 0.5 },
      { tipo: "clip", indice: 0 },
      { tipo: "principal", desde: 2, hasta: 3, velocidad: 0.5 },
      { tipo: "principal", desde: 3, hasta: 4 },
    ]);
  });
});
