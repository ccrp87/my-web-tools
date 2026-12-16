export type ToolType =
  | "selection"
  | "rectangle"
  | "diamond"
  | "ellipse"
  | "line"
  | "arrow"
  | "freehand"
  | "text"
  | "image"
  | "frame"
  | "eraser";

export type FillStyle = "hachure" | "solid" | "none";

export type StrokeWidth = 1 | 2 | 4;

export type StrokeStyle = "solid" | "dashed" | "dotted";

export type Roundness = "sharp" | "round";

export type Sloppiness = 0 | 1 | 2;

export interface Point {
  x: number;
  y: number;
}

export interface ElementStyle {
  strokeColor: string;
  backgroundColor: string;
  fillStyle: FillStyle;
  strokeWidth: StrokeWidth;
  fontSize: number;
  strokeStyle: StrokeStyle;
  opacity: number;
  sloppiness: Sloppiness;
  roundness: Roundness;
}

interface BaseElement extends ElementStyle {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  seed: number;
  groupId: string | null;
  frameId: string | null;
  locked: boolean;
  boundArrowIds: readonly string[];
}

export interface RectangleElement extends BaseElement {
  type: "rectangle";
}

export interface DiamondElement extends BaseElement {
  type: "diamond";
}

export interface EllipseElement extends BaseElement {
  type: "ellipse";
}

export type BindingTarget = { elementId: string } | null;

export interface LineElement extends BaseElement {
  type: "line";
  points: readonly Point[];
}

export interface ArrowElement extends BaseElement {
  type: "arrow";
  points: readonly Point[];
  startBinding: BindingTarget;
  endBinding: BindingTarget;
}

export interface FreehandElement extends BaseElement {
  type: "freehand";
  points: readonly Point[];
}

export interface TextElement extends BaseElement {
  type: "text";
  text: string;
}

export interface ImageElement extends BaseElement {
  type: "image";
  src: string;
  /** SVG original con `currentColor` de los iconos genéricos: el color de trazo los repinta. */
  recolorSvg?: string;
}

export interface FrameElement extends BaseElement {
  type: "frame";
  name: string;
}

export type SceneElement =
  | RectangleElement
  | DiamondElement
  | EllipseElement
  | LineElement
  | ArrowElement
  | FreehandElement
  | TextElement
  | ImageElement
  | FrameElement;

export interface Viewport {
  offsetX: number;
  offsetY: number;
  zoom: number;
}

export const DEFAULT_ELEMENT_STYLE: ElementStyle = {
  strokeColor: "#1e1e1e",
  backgroundColor: "transparent",
  fillStyle: "hachure",
  strokeWidth: 2,
  fontSize: 20,
  strokeStyle: "solid",
  opacity: 100,
  sloppiness: 1,
  roundness: "sharp",
};

export const DEFAULT_VIEWPORT: Viewport = {
  offsetX: 0,
  offsetY: 0,
  zoom: 1,
};
