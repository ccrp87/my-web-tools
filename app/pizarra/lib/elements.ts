import { generateId, generateSeed } from "./id";
import type { Bounds, ResizeHandle } from "./geometry";
import { getElementBounds, getShapeEdgePoint, isBindableElement, unrotatePoint, getBoundsCenter } from "./geometry";
import { buildRecoloredIconSrc } from "./svgIcon";
import type { ArrowElement, ElementStyle, FrameElement, ImageElement, Point, SceneElement, ToolType } from "./types";

type ShapeToolType = "rectangle" | "diamond" | "ellipse" | "line" | "arrow" | "text";

function createBase(origin: Point, style: ElementStyle) {
  return {
    id: generateId(),
    x: origin.x,
    y: origin.y,
    width: 0,
    height: 0,
    angle: 0,
    seed: generateSeed(),
    groupId: null,
    frameId: null,
    locked: false,
    boundArrowIds: [],
    ...style,
  };
}

export function createShapeElement(tool: ShapeToolType, origin: Point, style: ElementStyle): SceneElement {
  const base = createBase(origin, style);

  if (tool === "line" || tool === "arrow") {
    const points = [
      { x: 0, y: 0 },
      { x: 0, y: 0 },
    ];
    return tool === "arrow"
      ? { ...base, type: "arrow", points, startBinding: null, endBinding: null }
      : { ...base, type: "line", points };
  }

  if (tool === "text") {
    return {
      ...base,
      type: "text",
      text: "",
      height: style.fontSize * 1.25,
    };
  }

  return { ...base, type: tool };
}

export function createFreehandElement(origin: Point, style: ElementStyle): SceneElement {
  return {
    ...createBase(origin, style),
    type: "freehand",
    points: [{ x: 0, y: 0 }],
  };
}

export function createFrameElement(origin: Point, style: ElementStyle, name: string): FrameElement {
  return { ...createBase(origin, style), type: "frame", name };
}

export function createImageElement(
  origin: Point,
  style: ElementStyle,
  src: string,
  width: number,
  height: number,
): ImageElement {
  return { ...createBase(origin, style), type: "image", src, x: origin.x - width / 2, y: origin.y - height / 2, width, height };
}

/**
 * Aplica el estilo a un elemento. Los iconos recoloreables se repintan con el
 * color de trazo, para poder cambiarles el color después de insertarlos.
 */
export function applyStyleToElement(element: SceneElement, style: ElementStyle): SceneElement {
  const styled: SceneElement = { ...element, ...style };
  if (styled.type === "image" && styled.recolorSvg && style.strokeColor !== element.strokeColor) {
    return { ...styled, src: buildRecoloredIconSrc(styled.recolorSvg, style.strokeColor) };
  }
  return styled;
}

/** Actualiza el punto final de una forma en construcción (rectángulo, elipse, línea, flecha). */
export function updateShapeEndpoint(element: SceneElement, origin: Point, current: Point): SceneElement {
  if (element.type === "line" || element.type === "arrow") {
    return {
      ...element,
      points: [
        { x: 0, y: 0 },
        { x: current.x - origin.x, y: current.y - origin.y },
      ],
    };
  }

  if (element.type === "text" || element.type === "image") {
    return element;
  }

  return {
    ...element,
    width: current.x - origin.x,
    height: current.y - origin.y,
  };
}

export function appendFreehandPoint(element: SceneElement, origin: Point, current: Point): SceneElement {
  if (element.type !== "freehand") {
    return element;
  }
  return {
    ...element,
    points: [...element.points, { x: current.x - origin.x, y: current.y - origin.y }],
  };
}

/** Añade un punto a una línea/flecha en construcción con varios segmentos. */
export function appendLinePoint(element: SceneElement, origin: Point, current: Point): SceneElement {
  if (element.type !== "line" && element.type !== "arrow") {
    return element;
  }
  const newPoint: Point = { x: current.x - origin.x, y: current.y - origin.y };
  return { ...element, points: [...element.points, newPoint] };
}

/** Normaliza elementos con ancho/alto negativo (dibujados hacia arriba/izquierda). */
export function normalizeElement(element: SceneElement): SceneElement {
  if (element.type === "line" || element.type === "arrow" || element.type === "freehand" || element.type === "text") {
    return element;
  }
  const bounds: Bounds = getElementBounds(element);
  return {
    ...element,
    x: bounds.minX,
    y: bounds.minY,
    width: bounds.maxX - bounds.minX,
    height: bounds.maxY - bounds.minY,
  };
}

export function moveElement(element: SceneElement, dx: number, dy: number): SceneElement {
  return { ...element, x: element.x + dx, y: element.y + dy };
}

export function duplicateElement(element: SceneElement, dx: number = 12, dy: number = 12): SceneElement {
  return { ...element, id: generateId(), x: element.x + dx, y: element.y + dy, groupId: null };
}

/**
 * Redimensiona un elemento a partir de los límites que tenía ANTES de empezar a arrastrar
 * (fijos durante todo el gesto) y un punto ya transformado al espacio local sin rotar.
 * Usar los límites originales -no los del elemento ya mutado- es lo que permite "voltear"
 * la forma al cruzar el handle sobre el lado opuesto sin que el ancla salte de lugar.
 */
export function resizeElement(
  element: SceneElement,
  handle: ResizeHandle,
  localPoint: Point,
  originalBounds: Bounds,
): SceneElement {
  let { minX, minY, maxX, maxY } = originalBounds;

  if (handle.includes("w")) minX = localPoint.x;
  if (handle.includes("e")) maxX = localPoint.x;
  if (handle.includes("n")) minY = localPoint.y;
  if (handle.includes("s")) maxY = localPoint.y;

  const newWidth: number = maxX - minX;
  const newHeight: number = maxY - minY;

  if (element.type === "line" || element.type === "arrow" || element.type === "freehand") {
    const originalWidth: number = originalBounds.maxX - originalBounds.minX;
    const originalHeight: number = originalBounds.maxY - originalBounds.minY;
    const scaleX: number = originalWidth === 0 ? 1 : newWidth / originalWidth;
    const scaleY: number = originalHeight === 0 ? 1 : newHeight / originalHeight;
    return {
      ...element,
      x: minX,
      y: minY,
      points: element.points.map((p) => ({
        x: (element.x + p.x - originalBounds.minX) * scaleX,
        y: (element.y + p.y - originalBounds.minY) * scaleY,
      })),
    };
  }

  return { ...element, x: minX, y: minY, width: newWidth, height: newHeight };
}

export function rotateElement(element: SceneElement, angle: number): SceneElement {
  return { ...element, angle };
}

/** Ángulo (radianes) del handle de rotación hacia el puntero, con "arriba" como ángulo 0. */
export function computeRotationAngle(center: Point, pointer: Point, snapToStep: boolean): number {
  let angle: number = Math.atan2(pointer.y - center.y, pointer.x - center.x) + Math.PI / 2;
  if (snapToStep) {
    const step: number = Math.PI / 12;
    angle = Math.round(angle / step) * step;
  }
  return angle;
}

/** Usa el centro de los límites ORIGINALES (fijos durante el gesto), no los del elemento ya mutado. */
export function toLocalResizePoint(angle: number, originalBounds: Bounds, screenPoint: Point): Point {
  const center: Point = getBoundsCenter(originalBounds);
  return unrotatePoint(screenPoint, center, angle);
}

export function isDrawingTool(tool: ToolType): tool is ShapeToolType | "freehand" {
  return (
    tool === "rectangle" ||
    tool === "diamond" ||
    tool === "ellipse" ||
    tool === "line" ||
    tool === "arrow" ||
    tool === "text" ||
    tool === "freehand"
  );
}

export function bringToFront(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const idSet = new Set(ids);
  return [...elements.filter((el) => !idSet.has(el.id)), ...elements.filter((el) => idSet.has(el.id))];
}

export function sendToBack(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const idSet = new Set(ids);
  return [...elements.filter((el) => idSet.has(el.id)), ...elements.filter((el) => !idSet.has(el.id))];
}

export function bringForwardOne(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const idSet = new Set(ids);
  const result = [...elements];
  for (let i = result.length - 2; i >= 0; i -= 1) {
    if (idSet.has(result[i].id) && !idSet.has(result[i + 1].id)) {
      [result[i], result[i + 1]] = [result[i + 1], result[i]];
    }
  }
  return result;
}

export function sendBackwardOne(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const idSet = new Set(ids);
  const result = [...elements];
  for (let i = 1; i < result.length; i += 1) {
    if (idSet.has(result[i].id) && !idSet.has(result[i - 1].id)) {
      [result[i], result[i - 1]] = [result[i - 1], result[i]];
    }
  }
  return result;
}

export function groupElements(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const idSet = new Set(ids);
  const groupId: string = generateId();
  return elements.map((el) => (idSet.has(el.id) ? { ...el, groupId } : el));
}

export function ungroupElements(elements: readonly SceneElement[], ids: readonly string[]): SceneElement[] {
  const groupIds = new Set(
    elements.filter((el) => ids.includes(el.id) && el.groupId).map((el) => el.groupId as string),
  );
  return elements.map((el) => (el.groupId && groupIds.has(el.groupId) ? { ...el, groupId: null } : el));
}

export function setElementsLocked(
  elements: readonly SceneElement[],
  ids: readonly string[],
  locked: boolean,
): SceneElement[] {
  const idSet = new Set(ids);
  return elements.map((el) => (idSet.has(el.id) ? { ...el, locked } : el));
}

export type AlignEdge = "left" | "centerH" | "right" | "top" | "middleV" | "bottom";

/** Alinea los elementos seleccionados respecto a los límites conjuntos de la selección. */
export function alignElements(elements: readonly SceneElement[], ids: readonly string[], edge: AlignEdge): SceneElement[] {
  const selected = elements.filter((el) => ids.includes(el.id));
  if (selected.length < 2) {
    return [...elements];
  }
  const boundsList = selected.map((el) => ({ el, bounds: getElementBounds(el) }));
  const minX = Math.min(...boundsList.map((b) => b.bounds.minX));
  const maxX = Math.max(...boundsList.map((b) => b.bounds.maxX));
  const minY = Math.min(...boundsList.map((b) => b.bounds.minY));
  const maxY = Math.max(...boundsList.map((b) => b.bounds.maxY));

  const targetFor = (bounds: Bounds): { dx: number; dy: number } => {
    switch (edge) {
      case "left":
        return { dx: minX - bounds.minX, dy: 0 };
      case "centerH":
        return { dx: (minX + maxX) / 2 - (bounds.minX + bounds.maxX) / 2, dy: 0 };
      case "right":
        return { dx: maxX - bounds.maxX, dy: 0 };
      case "top":
        return { dx: 0, dy: minY - bounds.minY };
      case "middleV":
        return { dx: 0, dy: (minY + maxY) / 2 - (bounds.minY + bounds.maxY) / 2 };
      case "bottom":
        return { dx: 0, dy: maxY - bounds.maxY };
      default:
        return { dx: 0, dy: 0 };
    }
  };

  const deltaById = new Map(boundsList.map(({ el, bounds }) => [el.id, targetFor(bounds)]));
  return elements.map((el) => {
    const delta = deltaById.get(el.id);
    return delta ? moveElement(el, delta.dx, delta.dy) : el;
  });
}

/** Distribuye espaciado uniforme entre los elementos seleccionados a lo largo de un eje. */
export function distributeElements(
  elements: readonly SceneElement[],
  ids: readonly string[],
  axis: "horizontal" | "vertical",
): SceneElement[] {
  const selected = elements.filter((el) => ids.includes(el.id));
  if (selected.length < 3) {
    return [...elements];
  }
  const withBounds = selected
    .map((el) => ({ el, bounds: getElementBounds(el) }))
    .sort((a, b) => (axis === "horizontal" ? a.bounds.minX - b.bounds.minX : a.bounds.minY - b.bounds.minY));

  const first = withBounds[0];
  const last = withBounds[withBounds.length - 1];
  const totalSpan: number =
    axis === "horizontal" ? last.bounds.maxX - first.bounds.minX : last.bounds.maxY - first.bounds.minY;
  const totalSize: number = withBounds.reduce(
    (sum, { bounds }) => sum + (axis === "horizontal" ? bounds.maxX - bounds.minX : bounds.maxY - bounds.minY),
    0,
  );
  const gap: number = (totalSpan - totalSize) / (withBounds.length - 1);

  const deltaById = new Map<string, { dx: number; dy: number }>();
  let cursor: number = axis === "horizontal" ? first.bounds.minX : first.bounds.minY;
  withBounds.forEach(({ el, bounds }) => {
    const size = axis === "horizontal" ? bounds.maxX - bounds.minX : bounds.maxY - bounds.minY;
    const target = cursor;
    const current = axis === "horizontal" ? bounds.minX : bounds.minY;
    deltaById.set(el.id, axis === "horizontal" ? { dx: target - current, dy: 0 } : { dx: 0, dy: target - current });
    cursor += size + gap;
  });

  return elements.map((el) => {
    const delta = deltaById.get(el.id);
    return delta ? moveElement(el, delta.dx, delta.dy) : el;
  });
}

/** Asigna como hijos del marco a los elementos cuyo centro cae dentro de sus límites; libera a los que ya no caben. */
export function assignFrameChildren(elements: readonly SceneElement[], frame: SceneElement): SceneElement[] {
  if (frame.type !== "frame") {
    return [...elements];
  }
  const frameBounds: Bounds = getElementBounds(frame);
  return elements.map((el) => {
    if (el.id === frame.id || el.type === "frame") {
      return el;
    }
    const center: Point = getBoundsCenter(getElementBounds(el));
    const isInside: boolean =
      center.x >= frameBounds.minX && center.x <= frameBounds.maxX && center.y >= frameBounds.minY && center.y <= frameBounds.maxY;
    if (isInside) {
      return el.frameId === frame.id ? el : { ...el, frameId: frame.id };
    }
    return el.frameId === frame.id ? { ...el, frameId: null } : el;
  });
}

const BIND_SEARCH_PADDING: number = 4;

/** Busca una forma enlazable cuyo área contenga el punto, para anclar un extremo de flecha. */
export function findBindableElementAt(elements: readonly SceneElement[], point: Point): SceneElement | null {
  for (let i = elements.length - 1; i >= 0; i -= 1) {
    const element = elements[i];
    if (!isBindableElement(element) || element.locked) {
      continue;
    }
    const bounds = getElementBounds(element);
    if (
      point.x >= bounds.minX - BIND_SEARCH_PADDING &&
      point.x <= bounds.maxX + BIND_SEARCH_PADDING &&
      point.y >= bounds.minY - BIND_SEARCH_PADDING &&
      point.y <= bounds.maxY + BIND_SEARCH_PADDING
    ) {
      return element;
    }
  }
  return null;
}

/** Al finalizar una flecha, ancla sus extremos a las formas bajo el cursor y ajusta los puntos a su borde. */
export function bindArrowEndpoints(elements: readonly SceneElement[], arrow: ArrowElement): ArrowElement {
  if (arrow.points.length < 2) {
    return arrow;
  }
  const startAbs: Point = { x: arrow.x + arrow.points[0].x, y: arrow.y + arrow.points[0].y };
  const endAbs: Point = {
    x: arrow.x + arrow.points[arrow.points.length - 1].x,
    y: arrow.y + arrow.points[arrow.points.length - 1].y,
  };

  const startTarget = findBindableElementAt(elements, startAbs);
  const endTarget = findBindableElementAt(
    elements.filter((el) => el.id !== startTarget?.id),
    endAbs,
  );

  const points = [...arrow.points];
  let startBinding = arrow.startBinding;
  let endBinding = arrow.endBinding;

  if (startTarget) {
    const edge = getShapeEdgePoint(startTarget, endAbs);
    points[0] = { x: edge.x - arrow.x, y: edge.y - arrow.y };
    startBinding = { elementId: startTarget.id };
  }
  if (endTarget) {
    const edge = getShapeEdgePoint(endTarget, startAbs);
    points[points.length - 1] = { x: edge.x - arrow.x, y: edge.y - arrow.y };
    endBinding = { elementId: endTarget.id };
  }

  return { ...arrow, points, startBinding, endBinding };
}

/** Tras mover/redimensionar/rotar elementos, vuelve a anclar las flechas enlazadas a sus formas. */
export function updateBoundArrows(elements: readonly SceneElement[], movedIds: ReadonlySet<string>): SceneElement[] {
  const byId = new Map(elements.map((el) => [el.id, el]));
  return elements.map((el) => {
    if (el.type !== "arrow" || el.points.length < 2) {
      return el;
    }
    if (!el.startBinding && !el.endBinding) {
      return el;
    }
    const points = [...el.points];
    let changed = false;

    if (el.endBinding && movedIds.has(el.endBinding.elementId)) {
      const target = byId.get(el.endBinding.elementId);
      if (target) {
        const startAbs = { x: el.x + points[0].x, y: el.y + points[0].y };
        const edge = getShapeEdgePoint(target, startAbs);
        points[points.length - 1] = { x: edge.x - el.x, y: edge.y - el.y };
        changed = true;
      }
    }
    if (el.startBinding && movedIds.has(el.startBinding.elementId)) {
      const target = byId.get(el.startBinding.elementId);
      if (target) {
        const endAbs = { x: el.x + points[points.length - 1].x, y: el.y + points[points.length - 1].y };
        const edge = getShapeEdgePoint(target, endAbs);
        points[0] = { x: edge.x - el.x, y: edge.y - el.y };
        changed = true;
      }
    }

    return changed ? { ...el, points } : el;
  });
}
