import { describe, expect, it } from "vitest";
import { aplanarEfectos, segmentoEn, textoEfecto, velocidadesRelativas, volumenesRelativos } from "./efectos";
import type { EfectoTramo } from "./efectos";

function efecto(id: number, inicio: number, fin: number, velocidad: number, volumen: number): EfectoTramo {
  return { id, inicio, fin, velocidad, volumen };
}

describe("aplanarEfectos", () => {
  it("donde se solapan manda el último de la lista", () => {
    expect(aplanarEfectos([efecto(1, 0, 4, 2, 1), efecto(2, 2, 6, 1, 0)])).toEqual([
      { desde: 0, hasta: 2, velocidad: 2, volumen: 1 },
      { desde: 2, hasta: 6, velocidad: 1, volumen: 0 },
    ]);
  });

  it("une segmentos seguidos iguales e ignora los vacíos", () => {
    expect(aplanarEfectos([efecto(1, 0, 2, 2, 1), efecto(2, 2, 3, 2, 1), efecto(3, 5, 5, 3, 1)])).toEqual([
      { desde: 0, hasta: 3, velocidad: 2, volumen: 1 },
    ]);
  });
});

describe("intervalos relativos", () => {
  const efectos: EfectoTramo[] = [efecto(1, 5, 7, 2, 1), efecto(2, 8, 9, 1, 0.5)];

  it("solo da las velocidades distintas de 1, relativas al tramo", () => {
    expect(velocidadesRelativas(efectos, 4)).toEqual([{ desde: 1, hasta: 3, velocidad: 2 }]);
  });

  it("solo da los volúmenes distintos de 1, relativos al tramo", () => {
    expect(volumenesRelativos(efectos, 4)).toEqual([{ desde: 4, hasta: 5, volumen: 0.5 }]);
  });

  it("encuentra el segmento de un segundo", () => {
    expect(segmentoEn(efectos, 6)?.velocidad).toBe(2);
    expect(segmentoEn(efectos, 7.5)).toBeNull();
  });
});

describe("textoEfecto", () => {
  it("describe velocidad y volumen", () => {
    expect(textoEfecto({ velocidad: 1.5, volumen: 0 })).toBe("1,5× · silencio");
    expect(textoEfecto({ velocidad: 1, volumen: 0.5 })).toBe("50 %");
  });
});
