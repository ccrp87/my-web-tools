import { describe, expect, it } from "vitest";
import { fijarPropiedadEstilo, hexDeColor, leerPropiedadEstilo } from "./svgEstilo";
import { atributosDeEstilo, atributosDeForma, grosorInicial, tamanoFuenteInicial } from "./svgFormas";
import type { EstiloNuevo } from "./svgFormas";
import { cajaEntre, escalarTransform, girarTransform, moverTransform } from "./svgManipulacion";
import { aplicar, formatearTransform, IDENTIDAD, parsearTransform, rotacion } from "./svgMatriz";
import type { Matriz, Punto } from "./svgMatriz";
import { contiene, hijoHacia, rutaAlEntrar, rutaAlPulsar, rutaPadre } from "./svgRutas";
import {
  convertirSegmento,
  dividirSegmento,
  eliminarNodo,
  formatearPuntos,
  formatearTrazado,
  moverNodo,
  nodosDeTrazado,
  parsearPuntos,
  parsearTrazado,
  trazadoDeElipse,
  trazadoDePluma,
  trazadoDeRectangulo,
} from "./svgTrazado";
import type { Comando, NodoVisible } from "./svgTrazado";

function cerca(punto: Punto, x: number, y: number): void {
  expect(punto.x).toBeCloseTo(x);
  expect(punto.y).toBeCloseTo(y);
}

describe("svgMatriz", () => {
  it("lee varias funciones en orden", () => {
    const m: Matriz = parsearTransform("translate(10 20) scale(2)");
    cerca(aplicar(m, { x: 1, y: 1 }), 12, 22);
  });

  it("gira alrededor de un centro", () => {
    cerca(aplicar(parsearTransform("rotate(90 10 10)"), { x: 20, y: 10 }), 10, 20);
    cerca(aplicar(rotacion(90), { x: 1, y: 0 }), 0, 1);
  });

  it("escribe translate, matrix o nada", () => {
    expect(formatearTransform(IDENTIDAD)).toBe("");
    expect(formatearTransform(parsearTransform("translate(1.5,-2)"))).toBe("translate(1.5 -2)");
    expect(formatearTransform(parsearTransform("scale(2 3)"))).toBe("matrix(2 0 0 3 0 0)");
  });
});

describe("svgRutas", () => {
  it("calcula padres y contención", () => {
    expect(rutaPadre("2/0")).toBe("2");
    expect(rutaPadre("2")).toBe("");
    expect(rutaPadre("")).toBeNull();
    expect(contiene("2", "2/0/1")).toBe(true);
    expect(contiene("2", "20/1")).toBe(false);
    expect(hijoHacia("2", "2/0/1")).toBe("2/0");
  });

  it("selecciona el primer nivel o el hermano dentro del grupo abierto", () => {
    expect(rutaAlPulsar("1/3/0", null)).toBe("1");
    expect(rutaAlPulsar("1/3/0", "1/0")).toBe("1/3");
    expect(rutaAlPulsar("4/0", "1/0")).toBe("4");
  });

  it("entra un nivel con doble clic", () => {
    expect(rutaAlEntrar("1/3/0", "1")).toBe("1/3");
    expect(rutaAlEntrar("1/3/0", "2")).toBeNull();
  });
});

describe("svgEstilo", () => {
  it("lee y cambia propiedades sin romper url(data:...;...)", () => {
    const estilo: string = "fill:url(data:a;b);stroke:red";
    expect(leerPropiedadEstilo(estilo, "stroke")).toBe("red");
    expect(fijarPropiedadEstilo(estilo, "stroke", "blue")).toBe("fill:url(data:a;b);stroke:blue");
    expect(fijarPropiedadEstilo("fill:red", "fill", null)).toBe("");
  });

  it("convierte colores calculados a hex", () => {
    expect(hexDeColor("rgb(255, 0, 0)")).toBe("#ff0000");
    expect(hexDeColor("none")).toBeNull();
  });
});

describe("svgManipulacion", () => {
  it("mueve en unidades del padre", () => {
    const padre: Matriz = parsearTransform("scale(2)");
    expect(formatearTransform(moverTransform(IDENTIDAD, padre, { x: 10, y: 4 }))).toBe("translate(5 2)");
  });

  it("escala dejando fija la esquina opuesta", () => {
    const caja = { x: 0, y: 0, ancho: 10, alto: 10 };
    const m: Matriz = escalarTransform(IDENTIDAD, caja, { x: 1, y: 1 }, { x: 20, y: 15 }, false);
    cerca(aplicar(m, { x: 0, y: 0 }), 0, 0);
    cerca(aplicar(m, { x: 10, y: 10 }), 20, 15);
    const proporcional: Matriz = escalarTransform(IDENTIDAD, caja, { x: 1, y: 1 }, { x: 20, y: 15 }, true);
    cerca(aplicar(proporcional, { x: 10, y: 10 }), 20, 20);
  });

  it("gira alrededor del centro y ajusta a 15°", () => {
    const caja = { x: 0, y: 0, ancho: 10, alto: 10 };
    const m: Matriz = girarTransform(IDENTIDAD, IDENTIDAD, caja, { x: 10, y: 5 }, { x: 5.2, y: 10 }, true);
    cerca(aplicar(m, { x: 10, y: 5 }), 5, 10);
  });

  it("normaliza la caja dibujada hacia atrás", () => {
    expect(cajaEntre({ x: 10, y: 10 }, { x: 4, y: 7 }, false)).toEqual({ x: 4, y: 7, ancho: 6, alto: 3 });
    expect(cajaEntre({ x: 0, y: 0 }, { x: 4, y: -7 }, true)).toEqual({ x: 0, y: -7, ancho: 7, alto: 7 });
  });
});

describe("parsearTrazado", () => {
  it("normaliza relativos, H/V, S, T y M con pares implícitos", () => {
    const comandos: Comando[] = parsearTrazado("m10 10 5 0h5v5s5 5 10 0t10 0z");
    expect(formatearTrazado(comandos)).toBe("M10 10L15 10L20 10L20 15C20 15 25 20 30 15Q30 15 40 15Z");
  });

  it("refleja el control anterior en S", () => {
    const comandos: Comando[] = parsearTrazado("M0 0C0 10 10 10 10 0S20 -10 20 0");
    expect(comandos[2]).toMatchObject({ tipo: "C", c1: { x: 10, y: -10 } });
  });

  it("lee banderas de arco pegadas", () => {
    expect(parsearTrazado("M0 0a5 5 0 105 5")[1]).toMatchObject({ tipo: "A", grande: true, horario: false, punto: { x: 5, y: 5 } });
  });

  it("conserva la parte válida de un trazado roto", () => {
    expect(parsearTrazado("M0 0L10 10L5")).toHaveLength(2);
  });
});

describe("nodos de trazado", () => {
  const cuadrado: Comando[] = trazadoDeRectangulo({ x: 0, y: 0, ancho: 10, alto: 10, rx: 0, ry: 0 });

  it("mueve un nodo y sus controles", () => {
    const curva: Comando[] = parsearTrazado("M0 0C0 5 5 5 10 0C15 -5 20 -5 20 0");
    const movida: Comando[] = moverNodo(curva, { indice: 1, parte: "punto" }, { x: 10, y: 2 });
    expect(movida[1]).toMatchObject({ c2: { x: 5, y: 7 }, punto: { x: 10, y: 2 } });
    expect(movida[2]).toMatchObject({ c1: { x: 15, y: -3 } });
  });

  it("mueve junto al M el nodo final que coincide con él en un trazado cerrado", () => {
    const elipse: Comando[] = trazadoDeElipse(0, 0, 10, 10);
    const nodos: NodoVisible[] = nodosDeTrazado(elipse, null);
    expect(nodos).toHaveLength(4);
    const movida: Comando[] = moverNodo(elipse, { indice: 0, parte: "punto" }, { x: 12, y: 0 });
    expect(movida[4]).toMatchObject({ punto: { x: 12, y: 0 } });
  });

  it("muestra los controles del nodo seleccionado", () => {
    const curva: Comando[] = parsearTrazado("M0 0C0 5 5 5 10 0C15 -5 20 -5 20 0");
    const controles: NodoVisible[] = nodosDeTrazado(curva, 1).filter((nodo: NodoVisible) => nodo.ref.parte !== "punto");
    expect(controles.map((nodo: NodoVisible) => nodo.ref)).toEqual([
      { indice: 1, parte: "c2" },
      { indice: 2, parte: "c1" },
    ]);
  });

  it("elimina nodos y el subtrazado que se queda vacío", () => {
    expect(formatearTrazado(eliminarNodo(cuadrado, 0))).toBe("M10 0L10 10L0 10Z");
    expect(eliminarNodo(parsearTrazado("M0 0L5 5"), 1)).toEqual([]);
  });

  it("divide una curva por la mitad sin cambiar su forma", () => {
    const curva: Comando[] = parsearTrazado("M0 0C0 10 10 10 10 0");
    const dividida: Comando[] = dividirSegmento(curva, 1);
    expect(dividida).toHaveLength(3);
    expect(dividida[1]).toMatchObject({ tipo: "C", punto: { x: 5, y: 7.5 } });
    expect(formatearTrazado(dividirSegmento(parsearTrazado("M0 0L10 0"), 1))).toBe("M0 0L5 0L10 0");
  });

  it("convierte rectas en curvas y al revés", () => {
    const curva: Comando[] = convertirSegmento(parsearTrazado("M0 0L9 0"), 1, "curva");
    expect(formatearTrazado(curva)).toBe("M0 0C3 0 6 0 9 0");
    expect(formatearTrazado(convertirSegmento(curva, 1, "recta"))).toBe("M0 0L9 0");
  });
});

describe("formas y pluma", () => {
  it("redondea las esquinas del rectángulo con curvas", () => {
    const comandos: Comando[] = trazadoDeRectangulo({ x: 0, y: 0, ancho: 10, alto: 10, rx: 2, ry: 2 });
    expect(comandos.filter((comando: Comando) => comando.tipo === "C")).toHaveLength(4);
  });

  it("lee y escribe points", () => {
    expect(parsearPuntos("1,2 3 4 5")).toEqual([
      { x: 1, y: 2 },
      { x: 3, y: 4 },
    ]);
    expect(formatearPuntos([{ x: 0.5, y: 1 }])).toBe(".5,1");
  });

  it("usa rectas entre clics y curvas con manijas", () => {
    const abierto: Comando[] = trazadoDePluma(
      [
        { punto: { x: 0, y: 0 }, salida: null },
        { punto: { x: 10, y: 0 }, salida: null },
        { punto: { x: 20, y: 0 }, salida: { x: 25, y: 5 } },
      ],
      true,
    );
    expect(formatearTrazado(abierto)).toBe("M0 0L10 0C10 0 15 -5 20 0C25 5 0 0 0 0Z");
  });
});

describe("svgFormas", () => {
  it("dibuja rectángulos, elipses y líneas entre dos puntos", () => {
    expect(atributosDeForma("rectangulo", { x: 10, y: 10 }, { x: 4, y: 2.5 }, false)).toEqual({
      x: "4",
      y: "2.5",
      width: "6",
      height: "7.5",
    });
    expect(atributosDeForma("elipse", { x: 0, y: 0 }, { x: 10, y: 4 }, true)).toEqual({ cx: "5", cy: "5", rx: "5", ry: "5" });
    expect(atributosDeForma("linea", { x: 0, y: 0 }, { x: 10, y: 1 }, true)).toMatchObject({ y2: "0" });
  });

  it("da a cada tipo de forma solo los colores que usa", () => {
    const estilo: EstiloNuevo = { relleno: "#ff0000", trazo: null, grosor: 2 };
    expect(atributosDeEstilo(estilo, "cerrada")).toEqual({ fill: "#ff0000" });
    expect(atributosDeEstilo(estilo, "linea")).toMatchObject({ fill: "none", stroke: "#ff0000", "stroke-width": "2" });
    expect(atributosDeEstilo({ ...estilo, relleno: null }, "cerrada")).toEqual({
      fill: "none",
      stroke: "#000000",
      "stroke-width": "2",
    });
    expect(atributosDeEstilo({ ...estilo, relleno: null, trazo: "#00ff00" }, "texto")).toEqual({ fill: "#00ff00" });
  });

  it("ajusta grosor y letra al tamaño del dibujo", () => {
    expect(grosorInicial({ ancho: 24, alto: 24 })).toBe(1);
    expect(grosorInicial({ ancho: 1024, alto: 512 })).toBe(8);
    expect(tamanoFuenteInicial({ ancho: 24, alto: 24 })).toBe(8);
  });
});
