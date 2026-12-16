import type { Point, SceneElement } from "./types";

export interface Bounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

const HIT_PADDING: number = 6;

/** Devuelve los límites normalizados (minX <= maxX) de un elemento, en coordenadas locales (sin rotar). */
export function getElementBounds(element: SceneElement): Bounds {
  if (element.type === "line" || element.type === "arrow" || element.type === "freehand") {
    const xs: number[] = element.points.map((point) => element.x + point.x);
    const ys: number[] = element.points.map((point) => element.y + point.y);
    return {
      minX: Math.min(...xs),
      minY: Math.min(...ys),
      maxX: Math.max(...xs),
      maxY: Math.max(...ys),
    };
  }

  return {
    minX: Math.min(element.x, element.x + element.width),
    minY: Math.min(element.y, element.y + element.height),
    maxX: Math.max(element.x, element.x + element.width),
    maxY: Math.max(element.y, element.y + element.height),
  };
}

export function getBoundsCenter(bounds: Bounds): Point {
  return { x: (bounds.minX + bounds.maxX) / 2, y: (bounds.minY + bounds.maxY) / 2 };
}

const BINDABLE_TYPES: readonly SceneElement["type"][] = ["rectangle", "diamond", "ellipse", "text", "image"];

export function isBindableElement(element: SceneElement): boolean {
  return BINDABLE_TYPES.includes(element.type);
}

/** Punto donde el borde de la forma corta el rayo desde su centro hacia `towardPoint`. */
export function getShapeEdgePoint(element: SceneElement, towardPoint: Point): Point {
  const bounds: Bounds = getElementBounds(element);
  const center: Point = getBoundsCenter(bounds);
  const local: Point = unrotatePoint(towardPoint, center, element.angle);
  const dx: number = local.x - center.x;
  const dy: number = local.y - center.y;
  const halfW: number = (bounds.maxX - bounds.minX) / 2 || 1;
  const halfH: number = (bounds.maxY - bounds.minY) / 2 || 1;

  let edge: Point;
  if (dx === 0 && dy === 0) {
    edge = center;
  } else if (element.type === "ellipse") {
    const angle: number = Math.atan2(dy, dx);
    edge = { x: center.x + halfW * Math.cos(angle), y: center.y + halfH * Math.sin(angle) };
  } else {
    const scale: number = 1 / Math.max(Math.abs(dx) / halfW, Math.abs(dy) / halfH, 1e-6);
    edge = { x: center.x + dx * scale, y: center.y + dy * scale };
  }

  return rotatePoint(edge, center, element.angle);
}

export function getElementCenter(element: SceneElement): Point {
  return getBoundsCenter(getElementBounds(element));
}

/** Rota un punto alrededor de un centro por un ángulo (radianes), en sentido horario en coordenadas de pantalla. */
export function rotatePoint(point: Point, center: Point, angle: number): Point {
  if (angle === 0) {
    return point;
  }
  const cos: number = Math.cos(angle);
  const sin: number = Math.sin(angle);
  const dx: number = point.x - center.x;
  const dy: number = point.y - center.y;
  return {
    x: center.x + dx * cos - dy * sin,
    y: center.y + dx * sin + dy * cos,
  };
}

/** Inversa de rotatePoint: lleva un punto de pantalla al espacio local (sin rotar) del elemento. */
export function unrotatePoint(point: Point, center: Point, angle: number): Point {
  return rotatePoint(point, center, -angle);
}

export function unionBounds(boundsList: readonly Bounds[]): Bounds | null {
  if (boundsList.length === 0) {
    return null;
  }
  return boundsList.reduce((acc, bounds) => ({
    minX: Math.min(acc.minX, bounds.minX),
    minY: Math.min(acc.minY, bounds.minY),
    maxX: Math.max(acc.maxX, bounds.maxX),
    maxY: Math.max(acc.maxY, bounds.maxY),
  }));
}

export function boundsToRect(bounds: Bounds): { x: number; y: number; width: number; height: number } {
  return {
    x: bounds.minX,
    y: bounds.minY,
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
  };
}

export function distanceToSegment(point: Point, a: Point, b: Point): number {
  const dx: number = b.x - a.x;
  const dy: number = b.y - a.y;
  const lengthSquared: number = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(point.x - a.x, point.y - a.y);
  }

  let t: number = ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSquared;
  t = Math.max(0, Math.min(1, t));

  const closestX: number = a.x + t * dx;
  const closestY: number = a.y + t * dy;
  return Math.hypot(point.x - closestX, point.y - closestY);
}

function isPointInBounds(point: Point, bounds: Bounds, padding: number): boolean {
  return (
    point.x >= bounds.minX - padding &&
    point.x <= bounds.maxX + padding &&
    point.y >= bounds.minY - padding &&
    point.y <= bounds.maxY + padding
  );
}

function isPointInPolygon(point: Point, polygon: readonly Point[]): boolean {
  let inside: boolean = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi: number = polygon[i].x;
    const yi: number = polygon[i].y;
    const xj: number = polygon[j].x;
    const yj: number = polygon[j].y;
    const intersects: boolean =
      yi > point.y !== yj > point.y && point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersects) {
      inside = !inside;
    }
  }
  return inside;
}

const MAX_CORNER_RADIUS: number = 24;

export function getRectRadius(bounds: Bounds): number {
  return Math.min(Math.abs(bounds.maxX - bounds.minX), Math.abs(bounds.maxY - bounds.minY)) * 0.15;
}

/** Construye el "d" de un rectángulo con esquinas redondeadas, para dibujarlo como path (canvas o SVG). */
export function buildRoundedRectPath(bounds: Bounds): string {
  const radius: number = Math.min(getRectRadius(bounds), MAX_CORNER_RADIUS);
  const { minX: x, minY: y, maxX, maxY } = bounds;
  const w: number = maxX - x;
  const h: number = maxY - y;
  if (radius <= 0) {
    return `M${x},${y} L${x + w},${y} L${x + w},${y + h} L${x},${y + h} Z`;
  }
  return [
    `M${x + radius},${y}`,
    `L${x + w - radius},${y}`,
    `Q${x + w},${y} ${x + w},${y + radius}`,
    `L${x + w},${y + h - radius}`,
    `Q${x + w},${y + h} ${x + w - radius},${y + h}`,
    `L${x + radius},${y + h}`,
    `Q${x},${y + h} ${x},${y + h - radius}`,
    `L${x},${y + radius}`,
    `Q${x},${y} ${x + radius},${y}`,
    "Z",
  ].join(" ");
}

export function getDiamondVertices(bounds: Bounds): readonly [Point, Point, Point, Point] {
  const midX: number = (bounds.minX + bounds.maxX) / 2;
  const midY: number = (bounds.minY + bounds.maxY) / 2;
  return [
    { x: midX, y: bounds.minY },
    { x: bounds.maxX, y: midY },
    { x: midX, y: bounds.maxY },
    { x: bounds.minX, y: midY },
  ];
}

/** Prueba de colisión en coordenadas de escena, usada para selección y el borrador. Tiene en cuenta la rotación. */
export function hitTestElement(element: SceneElement, screenPoint: Point, zoom: number): boolean {
  const padding: number = HIT_PADDING / zoom;
  const bounds: Bounds = getElementBounds(element);
  const center: Point = getBoundsCenter(bounds);
  const point: Point = unrotatePoint(screenPoint, center, element.angle);

  if (!isPointInBounds(point, bounds, padding)) {
    return false;
  }

  if (
    element.type === "rectangle" ||
    element.type === "text" ||
    element.type === "image" ||
    element.type === "frame"
  ) {
    return true;
  }

  if (element.type === "diamond") {
    return isPointInPolygon(point, getDiamondVertices(bounds));
  }

  if (element.type === "ellipse") {
    const rx: number = (bounds.maxX - bounds.minX) / 2 || 1;
    const ry: number = (bounds.maxY - bounds.minY) / 2 || 1;
    const cx: number = (bounds.minX + bounds.maxX) / 2;
    const cy: number = (bounds.minY + bounds.maxY) / 2;
    const normalized: number =
      ((point.x - cx) ** 2) / ((rx + padding) ** 2) + ((point.y - cy) ** 2) / ((ry + padding) ** 2);
    return normalized <= 1;
  }

  const absolutePoints: Point[] = element.points.map((p) => ({ x: element.x + p.x, y: element.y + p.y }));
  for (let i = 0; i < absolutePoints.length - 1; i += 1) {
    if (distanceToSegment(point, absolutePoints[i], absolutePoints[i + 1]) <= padding) {
      return true;
    }
  }
  return absolutePoints.length === 1 && Math.hypot(point.x - absolutePoints[0].x, point.y - absolutePoints[0].y) <= padding;
}

export type ResizeHandle = "nw" | "n" | "ne" | "e" | "se" | "s" | "sw" | "w";

export const RESIZE_HANDLES: readonly ResizeHandle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];

/** Posición local (sin rotar) de un handle de redimensionado. */
export function getResizeHandlePosition(bounds: Bounds, handle: ResizeHandle): Point {
  const midX: number = (bounds.minX + bounds.maxX) / 2;
  const midY: number = (bounds.minY + bounds.maxY) / 2;
  switch (handle) {
    case "nw":
      return { x: bounds.minX, y: bounds.minY };
    case "n":
      return { x: midX, y: bounds.minY };
    case "ne":
      return { x: bounds.maxX, y: bounds.minY };
    case "e":
      return { x: bounds.maxX, y: midY };
    case "se":
      return { x: bounds.maxX, y: bounds.maxY };
    case "s":
      return { x: midX, y: bounds.maxY };
    case "sw":
      return { x: bounds.minX, y: bounds.maxY };
    case "w":
      return { x: bounds.minX, y: midY };
    default:
      return { x: midX, y: midY };
  }
}

const ROTATION_HANDLE_OFFSET: number = 28;

/** Posición local (sin rotar) del handle de rotación, por encima del centro superior. */
export function getRotationHandlePosition(bounds: Bounds, zoom: number): Point {
  return { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY - ROTATION_HANDLE_OFFSET / zoom };
}

export function getResizeHandleAtPoint(
  bounds: Bounds,
  screenPoint: Point,
  zoom: number,
  angle: number = 0,
): ResizeHandle | null {
  const point: Point = unrotatePoint(screenPoint, getBoundsCenter(bounds), angle);
  const tolerance: number = 8 / zoom;
  for (const handle of RESIZE_HANDLES) {
    const handlePosition: Point = getResizeHandlePosition(bounds, handle);
    if (Math.hypot(point.x - handlePosition.x, point.y - handlePosition.y) <= tolerance) {
      return handle;
    }
  }
  return null;
}

export function isPointOnRotationHandle(
  bounds: Bounds,
  screenPoint: Point,
  zoom: number,
  angle: number = 0,
): boolean {
  const point: Point = unrotatePoint(screenPoint, getBoundsCenter(bounds), angle);
  const handlePosition: Point = getRotationHandlePosition(bounds, zoom);
  const tolerance: number = 8 / zoom;
  return Math.hypot(point.x - handlePosition.x, point.y - handlePosition.y) <= tolerance;
}

export const RESIZE_HANDLE_CURSORS: Record<ResizeHandle, string> = {
  nw: "nwse-resize",
  n: "ns-resize",
  ne: "nesw-resize",
  e: "ew-resize",
  se: "nwse-resize",
  s: "ns-resize",
  sw: "nesw-resize",
  w: "ew-resize",
};

const SNAP_THRESHOLD: number = 6;

export interface SnapGuide {
  axis: "x" | "y";
  position: number;
}

/** Calcula ajustes de posición (snap) y las guías a dibujar al mover una selección cerca de otros elementos. */
export function computeSnapOffset(
  movingBounds: Bounds,
  otherBoundsList: readonly Bounds[],
  zoom: number,
): { dx: number; dy: number; guides: SnapGuide[] } {
  const threshold: number = SNAP_THRESHOLD / zoom;
  const movingXs: number[] = [movingBounds.minX, (movingBounds.minX + movingBounds.maxX) / 2, movingBounds.maxX];
  const movingYs: number[] = [movingBounds.minY, (movingBounds.minY + movingBounds.maxY) / 2, movingBounds.maxY];

  let bestDx: number = 0;
  let bestDxDistance: number = threshold;
  let bestDy: number = 0;
  let bestDyDistance: number = threshold;
  const guides: SnapGuide[] = [];

  otherBoundsList.forEach((other) => {
    const otherXs: number[] = [other.minX, (other.minX + other.maxX) / 2, other.maxX];
    const otherYs: number[] = [other.minY, (other.minY + other.maxY) / 2, other.maxY];

    movingXs.forEach((mx) => {
      otherXs.forEach((ox) => {
        const distance: number = Math.abs(mx - ox);
        if (distance < bestDxDistance) {
          bestDxDistance = distance;
          bestDx = ox - mx;
        }
      });
    });

    movingYs.forEach((my) => {
      otherYs.forEach((oy) => {
        const distance: number = Math.abs(my - oy);
        if (distance < bestDyDistance) {
          bestDyDistance = distance;
          bestDy = oy - my;
        }
      });
    });
  });

  if (bestDxDistance < threshold) {
    const snappedX: number = movingXs[1] + bestDx;
    otherBoundsList.forEach((other) => {
      [other.minX, (other.minX + other.maxX) / 2, other.maxX].forEach((ox) => {
        if (Math.abs(ox - (movingXs[0] + bestDx)) < 0.5 || Math.abs(ox - snappedX) < 0.5 || Math.abs(ox - (movingXs[2] + bestDx)) < 0.5) {
          guides.push({ axis: "x", position: ox });
        }
      });
    });
  }
  if (bestDyDistance < threshold) {
    const snappedY: number = movingYs[1] + bestDy;
    otherBoundsList.forEach((other) => {
      [other.minY, (other.minY + other.maxY) / 2, other.maxY].forEach((oy) => {
        if (Math.abs(oy - (movingYs[0] + bestDy)) < 0.5 || Math.abs(oy - snappedY) < 0.5 || Math.abs(oy - (movingYs[2] + bestDy)) < 0.5) {
          guides.push({ axis: "y", position: oy });
        }
      });
    });
  }

  return {
    dx: bestDxDistance < threshold ? bestDx : 0,
    dy: bestDyDistance < threshold ? bestDy : 0,
    guides,
  };
}

export function snapToGrid(value: number, gridSize: number): number {
  return Math.round(value / gridSize) * gridSize;
}
