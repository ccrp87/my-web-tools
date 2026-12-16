import rough from "roughjs/bin/rough";
import type { RoughCanvas } from "roughjs/bin/canvas";
import type { Options } from "roughjs/bin/core";
import { isColorDark } from "./color";
import { getFreehandOutline, outlineToPath2D } from "./freehandPath";
import { buildRoundedRectPath, getBoundsCenter, getDiamondVertices } from "./geometry";
import type { Bounds } from "./geometry";
import type { Point, SceneElement, Sloppiness, Viewport } from "./types";

const SLOPPINESS_TO_ROUGHNESS: Record<Sloppiness, number> = { 0: 0.4, 1: 1.2, 2: 2.6 };

export function createRoughCanvas(canvas: HTMLCanvasElement): RoughCanvas {
  return rough.canvas(canvas);
}

export function getRoughOptions(element: SceneElement): Options {
  const hasFill: boolean = element.fillStyle !== "none" && element.backgroundColor !== "transparent";
  const options: Options = {
    stroke: element.strokeColor,
    fill: hasFill ? element.backgroundColor : undefined,
    fillStyle: hasFill ? element.fillStyle : undefined,
    strokeWidth: element.strokeWidth,
    roughness: SLOPPINESS_TO_ROUGHNESS[element.sloppiness],
    seed: element.seed,
  };
  if (element.strokeStyle === "dashed") {
    options.strokeLineDash = [element.strokeWidth * 4, element.strokeWidth * 3];
  } else if (element.strokeStyle === "dotted") {
    options.strokeLineDash = [element.strokeWidth, element.strokeWidth * 2.2];
  }
  return options;
}

export function getArrowHeadLines(start: Point, end: Point, strokeWidth: number): [Point, Point, Point, Point] {
  const headLength: number = 10 + strokeWidth * 4;
  const angle: number = Math.atan2(end.y - start.y, end.x - start.x);
  const leftAngle: number = angle + Math.PI / 7;
  const rightAngle: number = angle - Math.PI / 7;
  return [
    end,
    { x: end.x - headLength * Math.cos(leftAngle), y: end.y - headLength * Math.sin(leftAngle) },
    end,
    { x: end.x - headLength * Math.cos(rightAngle), y: end.y - headLength * Math.sin(rightAngle) },
  ];
}

const imageCache = new Map<string, HTMLImageElement>();

export function getCachedImage(src: string): HTMLImageElement | null {
  const img = imageCache.get(src);
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

export function preloadImage(src: string, onLoad: () => void): void {
  const existing = imageCache.get(src);
  if (existing) {
    if (existing.complete) {
      onLoad();
    }
    return;
  }
  const img = new Image();
  img.onload = (): void => onLoad();
  img.src = src;
  imageCache.set(src, img);
}

function toTuples(points: readonly Point[]): [number, number][] {
  return points.map((p) => [p.x, p.y]);
}

function drawShapeContent(rc: RoughCanvas, ctx: CanvasRenderingContext2D, element: SceneElement): void {
  const options: Options = getRoughOptions(element);

  if (element.type === "rectangle" || element.type === "frame") {
    const bounds: Bounds = {
      minX: Math.min(element.x, element.x + element.width),
      minY: Math.min(element.y, element.y + element.height),
      maxX: Math.max(element.x, element.x + element.width),
      maxY: Math.max(element.y, element.y + element.height),
    };
    if (element.type === "rectangle" && element.roundness === "round") {
      rc.draw(rc.generator.path(buildRoundedRectPath(bounds), options));
    } else {
      rc.draw(rc.generator.rectangle(element.x, element.y, element.width, element.height, options));
    }
    return;
  }

  if (element.type === "diamond") {
    const vertices = getDiamondVertices({
      minX: Math.min(element.x, element.x + element.width),
      minY: Math.min(element.y, element.y + element.height),
      maxX: Math.max(element.x, element.x + element.width),
      maxY: Math.max(element.y, element.y + element.height),
    });
    rc.draw(rc.generator.polygon(toTuples(vertices), options));
    return;
  }

  if (element.type === "ellipse") {
    rc.draw(
      rc.generator.ellipse(
        element.x + element.width / 2,
        element.y + element.height / 2,
        element.width,
        element.height,
        options,
      ),
    );
    return;
  }

  if (element.type === "line" || element.type === "arrow") {
    const absolutePoints: Point[] = element.points.map((p) => ({ x: element.x + p.x, y: element.y + p.y }));
    if (absolutePoints.length >= 2) {
      rc.draw(rc.generator.linearPath(toTuples(absolutePoints), options));
    }
    if (element.type === "arrow" && absolutePoints.length >= 2) {
      const start = absolutePoints[absolutePoints.length - 2];
      const end = absolutePoints[absolutePoints.length - 1];
      const [p1, p2, p3, p4] = getArrowHeadLines(start, end, element.strokeWidth);
      rc.draw(rc.generator.line(p1.x, p1.y, p2.x, p2.y, options));
      rc.draw(rc.generator.line(p3.x, p3.y, p4.x, p4.y, options));
    }
    return;
  }

  if (element.type === "freehand") {
    const absolutePoints: Point[] = element.points.map((p) => ({ x: element.x + p.x, y: element.y + p.y }));
    const outline: number[][] = getFreehandOutline(absolutePoints, element.strokeWidth);
    ctx.fillStyle = element.strokeColor;
    ctx.fill(outlineToPath2D(outline));
    return;
  }

  if (element.type === "image") {
    const img = getCachedImage(element.src);
    if (img) {
      ctx.drawImage(img, element.x, element.y, element.width, element.height);
    } else {
      ctx.strokeStyle = "#ced4da";
      ctx.setLineDash([4, 4]);
      ctx.strokeRect(element.x, element.y, element.width, element.height);
      ctx.setLineDash([]);
    }
    return;
  }

  if (element.type === "text") {
    ctx.fillStyle = element.strokeColor;
    ctx.font = `${element.fontSize}px "Comic Sans MS", "Segoe Print", cursive, sans-serif`;
    ctx.textBaseline = "top";
    const lines: string[] = element.text.split("\n");
    lines.forEach((line, index) => {
      ctx.fillText(line, element.x, element.y + index * element.fontSize * 1.25);
    });
  }
}

export function drawElement(rc: RoughCanvas, ctx: CanvasRenderingContext2D, element: SceneElement): void {
  const bounds: Bounds = {
    minX: Math.min(element.x, element.x + element.width),
    minY: Math.min(element.y, element.y + element.height),
    maxX: Math.max(element.x, element.x + element.width),
    maxY: Math.max(element.y, element.y + element.height),
  };
  const center: Point = getBoundsCenter(bounds);

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, element.opacity / 100));
  if (element.angle !== 0) {
    ctx.translate(center.x, center.y);
    ctx.rotate(element.angle);
    ctx.translate(-center.x, -center.y);
  }

  if (element.type === "frame") {
    ctx.strokeStyle = "#868e96";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 4]);
    ctx.strokeRect(element.x, element.y, element.width, element.height);
    ctx.setLineDash([]);
    ctx.fillStyle = "#868e96";
    ctx.font = "12px sans-serif";
    ctx.textBaseline = "bottom";
    ctx.fillText(element.name, element.x, element.y - 4);
  } else {
    drawShapeContent(rc, ctx, element);
  }

  ctx.restore();
}

export function drawSelectionOverlay(
  ctx: CanvasRenderingContext2D,
  bounds: Bounds,
  zoom: number,
  showHandles: boolean,
  angle: number = 0,
  showRotationHandle: boolean = false,
): void {
  const center: Point = getBoundsCenter(bounds);
  ctx.save();
  if (angle !== 0) {
    ctx.translate(center.x, center.y);
    ctx.rotate(angle);
    ctx.translate(-center.x, -center.y);
  }

  ctx.strokeStyle = "#6965db";
  ctx.lineWidth = 1 / zoom;
  ctx.setLineDash([4 / zoom, 4 / zoom]);
  ctx.strokeRect(bounds.minX, bounds.minY, bounds.maxX - bounds.minX, bounds.maxY - bounds.minY);

  if (showHandles) {
    const handleSize: number = 8 / zoom;
    ctx.setLineDash([]);
    ctx.fillStyle = "#ffffff";
    const corners: Point[] = [
      { x: bounds.minX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.minY },
      { x: bounds.maxX, y: bounds.maxY },
      { x: bounds.minX, y: bounds.maxY },
      { x: (bounds.minX + bounds.maxX) / 2, y: bounds.minY },
      { x: (bounds.minX + bounds.maxX) / 2, y: bounds.maxY },
      { x: bounds.minX, y: (bounds.minY + bounds.maxY) / 2 },
      { x: bounds.maxX, y: (bounds.minY + bounds.maxY) / 2 },
    ];
    corners.forEach((corner) => {
      ctx.fillRect(corner.x - handleSize / 2, corner.y - handleSize / 2, handleSize, handleSize);
      ctx.strokeRect(corner.x - handleSize / 2, corner.y - handleSize / 2, handleSize, handleSize);
    });

    if (showRotationHandle) {
      const midX: number = (bounds.minX + bounds.maxX) / 2;
      const handleY: number = bounds.minY - 28 / zoom;
      ctx.beginPath();
      ctx.moveTo(midX, bounds.minY);
      ctx.lineTo(midX, handleY);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(midX, handleY, handleSize / 1.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function drawSnapGuides(
  ctx: CanvasRenderingContext2D,
  guides: readonly { axis: "x" | "y"; position: number }[],
  viewBounds: Bounds,
  zoom: number,
): void {
  if (guides.length === 0) {
    return;
  }
  ctx.save();
  ctx.strokeStyle = "#e03131";
  ctx.lineWidth = 1 / zoom;
  guides.forEach((guide) => {
    ctx.beginPath();
    if (guide.axis === "x") {
      ctx.moveTo(guide.position, viewBounds.minY);
      ctx.lineTo(guide.position, viewBounds.maxY);
    } else {
      ctx.moveTo(viewBounds.minX, guide.position);
      ctx.lineTo(viewBounds.maxX, guide.position);
    }
    ctx.stroke();
  });
  ctx.restore();
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  viewBounds: Bounds,
  gridSize: number,
  zoom: number,
  backgroundColor: string,
): void {
  ctx.save();
  ctx.strokeStyle = isColorDark(backgroundColor) ? "rgba(255, 255, 255, 0.12)" : "rgba(0, 0, 0, 0.08)";
  ctx.lineWidth = 1 / zoom;
  const startX: number = Math.floor(viewBounds.minX / gridSize) * gridSize;
  const startY: number = Math.floor(viewBounds.minY / gridSize) * gridSize;
  for (let x = startX; x <= viewBounds.maxX; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, viewBounds.minY);
    ctx.lineTo(x, viewBounds.maxY);
    ctx.stroke();
  }
  for (let y = startY; y <= viewBounds.maxY; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(viewBounds.minX, y);
    ctx.lineTo(viewBounds.maxX, y);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawScene(
  canvas: HTMLCanvasElement,
  rc: RoughCanvas,
  elements: readonly SceneElement[],
  viewport: Viewport,
  backgroundColor: string,
  showGrid: boolean = false,
  gridSize: number = 20,
): void {
  const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d");
  if (!ctx) {
    return;
  }

  const dpr: number = window.devicePixelRatio || 1;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  ctx.translate(viewport.offsetX, viewport.offsetY);
  ctx.scale(viewport.zoom, viewport.zoom);

  if (showGrid) {
    const viewBounds: Bounds = {
      minX: -viewport.offsetX / viewport.zoom,
      minY: -viewport.offsetY / viewport.zoom,
      maxX: (canvas.width / dpr - viewport.offsetX) / viewport.zoom,
      maxY: (canvas.height / dpr - viewport.offsetY) / viewport.zoom,
    };
    drawGrid(ctx, viewBounds, gridSize, viewport.zoom, backgroundColor);
  }

  elements.filter((el) => el.type === "frame").forEach((element) => drawElement(rc, ctx, element));
  elements.filter((el) => el.type !== "frame").forEach((element) => drawElement(rc, ctx, element));

  ctx.restore();
}
