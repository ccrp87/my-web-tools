import { describe, expect, it } from "vitest";
import {
  getDiamondVertices,
  getElementBounds,
  getResizeHandleAtPoint,
  getShapeEdgePoint,
  hitTestElement,
  isBindableElement,
  rotatePoint,
  unionBounds,
  unrotatePoint,
} from "./geometry";
import { makeEllipse, makeRectangle } from "./testFixtures";
import type { FreehandElement } from "./types";

describe("getElementBounds", () => {
  it("normaliza un rectángulo con ancho y alto negativos", () => {
    const rectangle = makeRectangle({ x: 100, y: 100, width: -40, height: -20 });
    expect(getElementBounds(rectangle)).toEqual({ minX: 60, minY: 80, maxX: 100, maxY: 100 });
  });

  it("calcula los límites de un trazo a mano alzada a partir de sus puntos", () => {
    const freehand: FreehandElement = {
      ...makeRectangle({ x: 5, y: 5 }),
      type: "freehand",
      points: [
        { x: 0, y: 0 },
        { x: 10, y: -5 },
        { x: -3, y: 8 },
      ],
    };
    expect(getElementBounds(freehand)).toEqual({ minX: 2, minY: 0, maxX: 15, maxY: 13 });
  });
});

describe("unionBounds", () => {
  it("devuelve null para una lista vacía", () => {
    expect(unionBounds([])).toBeNull();
  });

  it("combina los límites de varios elementos", () => {
    const a = getElementBounds(makeRectangle({ x: 0, y: 0, width: 10, height: 10 }));
    const b = getElementBounds(makeRectangle({ x: 20, y: -5, width: 5, height: 5 }));
    expect(unionBounds([a, b])).toEqual({ minX: 0, minY: -5, maxX: 25, maxY: 10 });
  });
});

describe("hitTestElement", () => {
  it("detecta un punto dentro de un rectángulo relleno", () => {
    const rectangle = makeRectangle({ backgroundColor: "#ffc9c9" });
    expect(hitTestElement(rectangle, { x: 50, y: 30 }, 1)).toBe(true);
  });

  it("detecta un punto en el centro de un rectángulo sin relleno (toda el área es seleccionable)", () => {
    const rectangle = makeRectangle({ backgroundColor: "transparent" });
    expect(hitTestElement(rectangle, { x: 60, y: 35 }, 1)).toBe(true);
  });

  it("detecta un punto cerca del borde de un rectángulo sin relleno", () => {
    const rectangle = makeRectangle({ backgroundColor: "transparent" });
    expect(hitTestElement(rectangle, { x: 10, y: 35 }, 1)).toBe(true);
  });

  it("detecta un punto dentro de una elipse rellena", () => {
    const ellipse = makeEllipse({ backgroundColor: "#a5d8ff" });
    expect(hitTestElement(ellipse, { x: 60, y: 35 }, 1)).toBe(true);
  });

  it("detecta un punto dentro de una elipse sin relleno (toda el área es seleccionable)", () => {
    const ellipse = makeEllipse({ backgroundColor: "transparent" });
    expect(hitTestElement(ellipse, { x: 60, y: 35 }, 1)).toBe(true);
  });

  it("no detecta un punto fuera de la elipse", () => {
    const ellipse = makeEllipse({ backgroundColor: "#a5d8ff" });
    expect(hitTestElement(ellipse, { x: 11, y: 11 }, 1)).toBe(false);
  });
});

describe("rotación", () => {
  it("rotatePoint y unrotatePoint son inversas", () => {
    const center = { x: 10, y: 10 };
    const point = { x: 30, y: 10 };
    const rotated = rotatePoint(point, center, Math.PI / 2);
    const back = unrotatePoint(rotated, center, Math.PI / 2);
    expect(back.x).toBeCloseTo(point.x);
    expect(back.y).toBeCloseTo(point.y);
  });

  it("detecta un punto dentro de un rectángulo rotado 90 grados usando su posición rotada", () => {
    const rectangle = makeRectangle({ x: 0, y: 0, width: 100, height: 20, angle: Math.PI / 2 });
    const bounds = getElementBounds(rectangle);
    const center = { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
    const localPointOnEdge = { x: bounds.minX + 5, y: center.y };
    const screenPoint = rotatePoint(localPointOnEdge, center, rectangle.angle);
    expect(hitTestElement(rectangle, screenPoint, 1)).toBe(true);
  });

  it("no detecta un punto que estaría dentro sin rotar pero queda fuera al rotar", () => {
    const rectangle = makeRectangle({ x: 0, y: 0, width: 100, height: 20, angle: Math.PI / 2 });
    expect(hitTestElement(rectangle, { x: 95, y: 10 }, 1)).toBe(false);
  });
});

describe("getDiamondVertices", () => {
  it("coloca los vértices en los puntos medios de cada lado del rectángulo", () => {
    const vertices = getDiamondVertices({ minX: 0, minY: 0, maxX: 100, maxY: 40 });
    expect(vertices).toEqual([
      { x: 50, y: 0 },
      { x: 100, y: 20 },
      { x: 50, y: 40 },
      { x: 0, y: 20 },
    ]);
  });
});

describe("getResizeHandleAtPoint", () => {
  it("encuentra el handle más cercano dentro de la tolerancia", () => {
    const bounds = { minX: 0, minY: 0, maxX: 100, maxY: 50 };
    expect(getResizeHandleAtPoint(bounds, { x: 100, y: 0 }, 1)).toBe("ne");
  });

  it("devuelve null cuando el punto está lejos de cualquier handle", () => {
    const bounds = { minX: 0, minY: 0, maxX: 100, maxY: 50 };
    expect(getResizeHandleAtPoint(bounds, { x: 50, y: 25 }, 1)).toBeNull();
  });
});

describe("isBindableElement", () => {
  it("permite anclar flechas a rectángulos, elipses, texto e imágenes", () => {
    expect(isBindableElement(makeRectangle())).toBe(true);
    expect(isBindableElement(makeEllipse())).toBe(true);
  });

  it("no permite anclar a una línea", () => {
    const line = { ...makeRectangle(), type: "line" as const, points: [{ x: 0, y: 0 }, { x: 1, y: 1 }] };
    expect(isBindableElement(line)).toBe(false);
  });
});

describe("getShapeEdgePoint", () => {
  it("devuelve el punto medio del borde derecho para un rectángulo cuando el objetivo está a la derecha", () => {
    const rectangle = makeRectangle({ x: 0, y: 0, width: 100, height: 50 });
    const edge = getShapeEdgePoint(rectangle, { x: 500, y: 25 });
    expect(edge.x).toBeCloseTo(100);
    expect(edge.y).toBeCloseTo(25);
  });

  it("devuelve un punto sobre el perímetro de la elipse en la dirección del objetivo", () => {
    const ellipse = makeEllipse({ x: 0, y: 0, width: 100, height: 50 });
    const edge = getShapeEdgePoint(ellipse, { x: 500, y: 25 });
    expect(edge.x).toBeCloseTo(100);
    expect(edge.y).toBeCloseTo(25);
  });
});
