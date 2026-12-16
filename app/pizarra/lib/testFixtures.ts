import type { ArrowElement, EllipseElement, RectangleElement } from "./types";

export function makeRectangle(overrides: Partial<RectangleElement> = {}): RectangleElement {
  return {
    id: "rect-1",
    type: "rectangle",
    x: 10,
    y: 10,
    width: 100,
    height: 50,
    angle: 0,
    seed: 1,
    groupId: null,
    frameId: null,
    locked: false,
    boundArrowIds: [],
    strokeColor: "#1e1e1e",
    backgroundColor: "transparent",
    fillStyle: "hachure",
    strokeWidth: 2,
    fontSize: 20,
    strokeStyle: "solid",
    opacity: 100,
    sloppiness: 1,
    roundness: "sharp",
    ...overrides,
  };
}

export function makeEllipse(overrides: Partial<Omit<EllipseElement, "type">> = {}): EllipseElement {
  return { ...makeRectangle(overrides), type: "ellipse" };
}

export function makeArrow(overrides: Partial<Omit<ArrowElement, "type">> = {}): ArrowElement {
  return {
    ...makeRectangle(overrides),
    type: "arrow",
    points: [
      { x: 0, y: 0 },
      { x: 10, y: 10 },
    ],
    startBinding: null,
    endBinding: null,
  };
}
