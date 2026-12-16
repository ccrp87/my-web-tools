import { describe, expect, it } from "vitest";
import {
  alignElements,
  applyStyleToElement,
  createImageElement,
  bindArrowEndpoints,
  bringForwardOne,
  bringToFront,
  computeRotationAngle,
  createShapeElement,
  distributeElements,
  findBindableElementAt,
  groupElements,
  normalizeElement,
  resizeElement,
  rotateElement,
  sendBackwardOne,
  sendToBack,
  setElementsLocked,
  ungroupElements,
  updateBoundArrows,
  updateShapeEndpoint,
} from "./elements";
import { getElementBounds } from "./geometry";
import { makeArrow, makeRectangle } from "./testFixtures";
import { DEFAULT_ELEMENT_STYLE } from "./types";
import type { ArrowElement, ImageElement } from "./types";

function withDimensions(element: ReturnType<typeof createShapeElement>, width: number, height: number) {
  return { ...element, width, height };
}

describe("createShapeElement y updateShapeEndpoint", () => {
  it("crea un rectángulo en el punto de origen con ancho y alto en cero", () => {
    const rectangle = createShapeElement("rectangle", { x: 5, y: 5 }, DEFAULT_ELEMENT_STYLE);
    expect(rectangle.type).toBe("rectangle");
    expect(rectangle.x).toBe(5);
    expect(rectangle.y).toBe(5);
    if (rectangle.type === "rectangle") {
      expect(rectangle.width).toBe(0);
      expect(rectangle.height).toBe(0);
    }
  });

  it("actualiza el ancho y alto al arrastrar desde el origen", () => {
    const rectangle = createShapeElement("rectangle", { x: 5, y: 5 }, DEFAULT_ELEMENT_STYLE);
    const updated = updateShapeEndpoint(rectangle, { x: 5, y: 5 }, { x: 25, y: 15 });
    if (updated.type === "rectangle") {
      expect(updated.width).toBe(20);
      expect(updated.height).toBe(10);
    }
  });

  it("normaliza un rectángulo dibujado hacia arriba e izquierda", () => {
    const rectangle = createShapeElement("rectangle", { x: 50, y: 50 }, DEFAULT_ELEMENT_STYLE);
    const drawn = updateShapeEndpoint(rectangle, { x: 50, y: 50 }, { x: 20, y: 30 });
    const normalized = normalizeElement(drawn);
    expect(normalized.x).toBe(20);
    expect(normalized.y).toBe(30);
    if (normalized.type === "rectangle") {
      expect(normalized.width).toBe(30);
      expect(normalized.height).toBe(20);
    }
  });
});

describe("z-order", () => {
  it("bringToFront mueve los elementos seleccionados al final del arreglo", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("rectangle", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const c = createShapeElement("rectangle", { x: 2, y: 2 }, DEFAULT_ELEMENT_STYLE);
    const result = bringToFront([a, b, c], [a.id]);
    expect(result.map((el) => el.id)).toEqual([b.id, c.id, a.id]);
  });

  it("sendToBack mueve los elementos seleccionados al inicio del arreglo", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("rectangle", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const c = createShapeElement("rectangle", { x: 2, y: 2 }, DEFAULT_ELEMENT_STYLE);
    const result = sendToBack([a, b, c], [c.id]);
    expect(result.map((el) => el.id)).toEqual([c.id, a.id, b.id]);
  });
});

describe("agrupar y desagrupar", () => {
  it("asigna el mismo groupId a los elementos agrupados", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("ellipse", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const grouped = groupElements([a, b], [a.id, b.id]);
    expect(grouped[0].groupId).not.toBeNull();
    expect(grouped[0].groupId).toBe(grouped[1].groupId);
  });

  it("quita el groupId de todo el grupo al desagrupar uno de sus miembros", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("ellipse", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const grouped = groupElements([a, b], [a.id, b.id]);
    const ungrouped = ungroupElements(grouped, [a.id]);
    expect(ungrouped.every((el) => el.groupId === null)).toBe(true);
  });
});

describe("orden relativo (adelante/atrás uno a la vez)", () => {
  it("bringForwardOne intercambia con el elemento inmediatamente superior", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("rectangle", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const c = createShapeElement("rectangle", { x: 2, y: 2 }, DEFAULT_ELEMENT_STYLE);
    const result = bringForwardOne([a, b, c], [a.id]);
    expect(result.map((el) => el.id)).toEqual([b.id, a.id, c.id]);
  });

  it("sendBackwardOne intercambia con el elemento inmediatamente inferior", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("rectangle", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const c = createShapeElement("rectangle", { x: 2, y: 2 }, DEFAULT_ELEMENT_STYLE);
    const result = sendBackwardOne([a, b, c], [c.id]);
    expect(result.map((el) => el.id)).toEqual([a.id, c.id, b.id]);
  });
});

describe("bloqueo", () => {
  it("setElementsLocked marca solo los elementos indicados", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const b = createShapeElement("rectangle", { x: 1, y: 1 }, DEFAULT_ELEMENT_STYLE);
    const result = setElementsLocked([a, b], [a.id], true);
    expect(result.find((el) => el.id === a.id)?.locked).toBe(true);
    expect(result.find((el) => el.id === b.id)?.locked).toBe(false);
  });
});

describe("rotación", () => {
  it("rotateElement asigna el nuevo ángulo", () => {
    const a = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    const rotated = rotateElement(a, Math.PI / 4);
    expect(rotated.angle).toBeCloseTo(Math.PI / 4);
  });

  it("computeRotationAngle da 0 cuando el puntero está justo arriba del centro", () => {
    const angle = computeRotationAngle({ x: 50, y: 50 }, { x: 50, y: 0 }, false);
    expect(angle).toBeCloseTo(0);
  });

  it("computeRotationAngle ajusta a pasos de 15 grados cuando snapToStep es true", () => {
    const angle = computeRotationAngle({ x: 0, y: 0 }, { x: 0.05, y: -1 }, true);
    expect(angle).toBeCloseTo(0);
  });
});

describe("resizeElement", () => {
  it("redimensiona usando un punto local ya des-rotado", () => {
    const rectangle = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    if (rectangle.type !== "rectangle") throw new Error("expected rectangle");
    const withSize = { ...rectangle, width: 100, height: 50 };
    const originalBounds = getElementBounds(withSize);
    const resized = resizeElement(withSize, "se", { x: 150, y: 80 }, originalBounds);
    if (resized.type !== "rectangle") throw new Error("expected rectangle");
    expect(resized.width).toBe(150);
    expect(resized.height).toBe(80);
  });

  it("voltea la forma de manera consistente al cruzar el handle sobre el lado opuesto", () => {
    const rectangle = createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE);
    if (rectangle.type !== "rectangle") throw new Error("expected rectangle");
    const withSize = { ...rectangle, x: 0, y: 0, width: 100, height: 50 };
    const originalBounds = getElementBounds(withSize);
    // Arrastra el handle "e" (borde derecho, originalmente en x=100) hasta x=-20, cruzando el borde izquierdo (x=0).
    const flipped = resizeElement(withSize, "e", { x: -20, y: 0 }, originalBounds);
    if (flipped.type !== "rectangle") throw new Error("expected rectangle");
    // El ancla (borde izquierdo original, x=0) debe permanecer fija; el ancho se vuelve negativo (volteo).
    expect(flipped.x).toBe(0);
    expect(flipped.width).toBe(-20);
    // Al normalizar, el rectángulo queda con límites correctos y sin saltos.
    const normalized = normalizeElement(flipped);
    expect(normalized.x).toBe(-20);
    if (normalized.type === "rectangle") {
      expect(normalized.width).toBe(20);
    }
  });
});

describe("alignElements", () => {
  it("alinea a la izquierda usando el mínimo de la selección", () => {
    const a = withDimensions(createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE), 20, 20);
    const b = withDimensions(createShapeElement("rectangle", { x: 50, y: 0 }, DEFAULT_ELEMENT_STYLE), 20, 20);
    const result = alignElements([a, b], [a.id, b.id], "left");
    expect(result.find((el) => el.id === a.id)?.x).toBe(0);
    expect(result.find((el) => el.id === b.id)?.x).toBe(0);
  });

  it("centra verticalmente respecto al conjunto", () => {
    const a = withDimensions(createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE), 20, 20);
    const b = withDimensions(createShapeElement("rectangle", { x: 0, y: 100 }, DEFAULT_ELEMENT_STYLE), 20, 40);
    const result = alignElements([a, b], [a.id, b.id], "middleV");
    const boundsA = getElementBounds(result.find((el) => el.id === a.id)!);
    const boundsB = getElementBounds(result.find((el) => el.id === b.id)!);
    const centerA = (boundsA.minY + boundsA.maxY) / 2;
    const centerB = (boundsB.minY + boundsB.maxY) / 2;
    expect(centerA).toBeCloseTo(centerB);
  });

  it("no cambia nada con menos de dos elementos", () => {
    const a = createShapeElement("rectangle", { x: 5, y: 5 }, DEFAULT_ELEMENT_STYLE);
    const result = alignElements([a], [a.id], "left");
    expect(result.find((el) => el.id === a.id)?.x).toBe(5);
  });
});

describe("distributeElements", () => {
  it("distribuye espaciado uniforme horizontalmente", () => {
    const a = withDimensions(createShapeElement("rectangle", { x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE), 10, 10);
    const b = withDimensions(createShapeElement("rectangle", { x: 40, y: 0 }, DEFAULT_ELEMENT_STYLE), 10, 10);
    const c = withDimensions(createShapeElement("rectangle", { x: 100, y: 0 }, DEFAULT_ELEMENT_STYLE), 10, 10);
    const result = distributeElements([a, b, c], [a.id, b.id, c.id], "horizontal");
    const bx = result.find((el) => el.id === b.id)?.x;
    expect(bx).toBeCloseTo(50);
  });
});

describe("enlace de flechas a formas (binding)", () => {
  it("findBindableElementAt encuentra la forma bajo el punto", () => {
    const rectangle = makeRectangle({ id: "r1", x: 0, y: 0, width: 100, height: 50 });
    expect(findBindableElementAt([rectangle], { x: 50, y: 25 })?.id).toBe("r1");
    expect(findBindableElementAt([rectangle], { x: 500, y: 500 })).toBeNull();
  });

  it("bindArrowEndpoints ancla ambos extremos y ajusta los puntos al borde de cada forma", () => {
    const a = makeRectangle({ id: "a", x: 0, y: 0, width: 100, height: 50 });
    const b = makeRectangle({ id: "b", x: 300, y: 0, width: 100, height: 50 });
    const arrow: ArrowElement = {
      ...makeArrow({ id: "arrow-1", x: 0, y: 0 }),
      points: [
        { x: 60, y: 25 },
        { x: 320, y: 25 },
      ],
    };
    const bound = bindArrowEndpoints([a, b], arrow);
    expect(bound.startBinding?.elementId).toBe("a");
    expect(bound.endBinding?.elementId).toBe("b");
    expect(bound.points[0].x).toBeCloseTo(100);
    expect(bound.points[bound.points.length - 1].x).toBeCloseTo(300);
  });

  it("updateBoundArrows vuelve a anclar el extremo cuando la forma enlazada se mueve", () => {
    const a = makeRectangle({ id: "a", x: 0, y: 0, width: 100, height: 50 });
    const b = makeRectangle({ id: "b", x: 300, y: 0, width: 100, height: 50 });
    const arrow: ArrowElement = {
      ...makeArrow({ id: "arrow-1", x: 0, y: 0 }),
      points: [
        { x: 100, y: 25 },
        { x: 300, y: 25 },
      ],
      startBinding: { elementId: "a" },
      endBinding: { elementId: "b" },
    };
    const movedB = { ...b, x: 500 };
    const result = updateBoundArrows([a, movedB, arrow], new Set(["b"]));
    const updatedArrow = result.find((el) => el.id === "arrow-1") as ArrowElement;
    expect(updatedArrow.points[updatedArrow.points.length - 1].x).toBeCloseTo(500);
  });
});

describe("applyStyleToElement", () => {
  it("repinta los iconos recoloreables al cambiar el color de trazo", () => {
    const icon: ImageElement = {
      ...createImageElement({ x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE, "data:old", 10, 10),
      recolorSvg: '<svg stroke="currentColor"/>',
    };
    const styled = applyStyleToElement(icon, { ...DEFAULT_ELEMENT_STYLE, strokeColor: "#e03131" });
    expect(styled.strokeColor).toBe("#e03131");
    expect(styled.type === "image" && atob(styled.src.split(",")[1])).toBe('<svg stroke="#e03131"/>');
  });

  it("no toca las imágenes normales", () => {
    const image: ImageElement = createImageElement({ x: 0, y: 0 }, DEFAULT_ELEMENT_STYLE, "data:png", 10, 10);
    const styled = applyStyleToElement(image, { ...DEFAULT_ELEMENT_STYLE, strokeColor: "#e03131" });
    expect(styled.type === "image" && styled.src).toBe("data:png");
  });
});
