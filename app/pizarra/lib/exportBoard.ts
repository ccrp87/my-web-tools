import rough from "roughjs/bin/rough";
import type { RoughSVG } from "roughjs/bin/svg";
import { outlineToSvgPathData, getFreehandOutline } from "./freehandPath";
import type { Bounds } from "./geometry";
import { buildRoundedRectPath, getBoundsCenter, getDiamondVertices, getElementBounds, unionBounds } from "./geometry";
import { createRoughCanvas, drawElement, getCachedImage, getRoughOptions, preloadImage } from "./render";
import type { Point, SceneElement } from "./types";

const EXPORT_PADDING: number = 24;
const PNG_EXPORT_SCALE: number = 2;
const SVG_NAMESPACE = "http://www.w3.org/2000/svg" as const;

export function computeSceneBounds(elements: readonly SceneElement[]): Bounds | null {
  return unionBounds(elements.map(getElementBounds));
}

function downloadBlob(blob: Blob, fileName: string): void {
  const url: string = URL.createObjectURL(blob);
  try {
    const link: HTMLAnchorElement = document.createElement("a");
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function downloadPngBlob(blob: Blob, fileName: string = "pizarra.png"): void {
  downloadBlob(blob, fileName);
}

export function downloadSvgMarkup(svgMarkup: string, fileName: string = "pizarra.svg"): void {
  const blob: Blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  downloadBlob(blob, fileName);
}

export function downloadTextFile(content: string, fileName: string): void {
  const blob: Blob = new Blob([content], { type: "application/json;charset=utf-8" });
  downloadBlob(blob, fileName);
}

function waitForImages(elements: readonly SceneElement[]): Promise<void> {
  const sources = Array.from(new Set(elements.filter((el) => el.type === "image").map((el) => el.src)));
  return Promise.all(
    sources.map(
      (src) =>
        new Promise<void>((resolve) => {
          if (getCachedImage(src)) {
            resolve();
            return;
          }
          preloadImage(src, resolve);
        }),
    ),
  ).then(() => undefined);
}

export async function exportSceneToPngBlob(
  elements: readonly SceneElement[],
  backgroundColor: string,
): Promise<Blob | null> {
  const bounds: Bounds | null = computeSceneBounds(elements);
  if (!bounds) {
    return null;
  }
  await waitForImages(elements);

  const width: number = bounds.maxX - bounds.minX + EXPORT_PADDING * 2;
  const height: number = bounds.maxY - bounds.minY + EXPORT_PADDING * 2;

  const canvas: HTMLCanvasElement = document.createElement("canvas");
  canvas.width = Math.ceil(width * PNG_EXPORT_SCALE);
  canvas.height = Math.ceil(height * PNG_EXPORT_SCALE);

  const ctx: CanvasRenderingContext2D | null = canvas.getContext("2d");
  if (!ctx) {
    return null;
  }

  ctx.fillStyle = backgroundColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.scale(PNG_EXPORT_SCALE, PNG_EXPORT_SCALE);
  ctx.translate(EXPORT_PADDING - bounds.minX, EXPORT_PADDING - bounds.minY);

  const rc = createRoughCanvas(canvas);
  elements.filter((el) => el.type === "frame").forEach((element) => drawElement(rc, ctx, element));
  elements.filter((el) => el.type !== "frame").forEach((element) => drawElement(rc, ctx, element));

  return new Promise<Blob | null>((resolve) => {
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

function appendRotatedGroup(parent: SVGElement, element: SceneElement): SVGGElement {
  const g: SVGGElement = document.createElementNS(SVG_NAMESPACE, "g");
  const center: Point = getBoundsCenter(getElementBounds(element));
  const degrees: number = (element.angle * 180) / Math.PI;
  const transforms: string[] = [];
  if (degrees !== 0) {
    transforms.push(`rotate(${degrees} ${center.x} ${center.y})`);
  }
  if (transforms.length > 0) {
    g.setAttribute("transform", transforms.join(" "));
  }
  if (element.opacity !== 100) {
    g.setAttribute("opacity", String(Math.max(0, Math.min(1, element.opacity / 100))));
  }
  parent.appendChild(g);
  return g;
}

export async function buildSvgMarkup(
  elements: readonly SceneElement[],
  backgroundColor: string,
): Promise<string | null> {
  const bounds: Bounds | null = computeSceneBounds(elements);
  if (!bounds) {
    return null;
  }
  await waitForImages(elements);

  const width: number = bounds.maxX - bounds.minX + EXPORT_PADDING * 2;
  const height: number = bounds.maxY - bounds.minY + EXPORT_PADDING * 2;
  const offsetX: number = EXPORT_PADDING - bounds.minX;
  const offsetY: number = EXPORT_PADDING - bounds.minY;

  const svg: SVGSVGElement = document.createElementNS(SVG_NAMESPACE, "svg");
  svg.setAttribute("xmlns", SVG_NAMESPACE);
  svg.setAttribute("width", String(Math.ceil(width)));
  svg.setAttribute("height", String(Math.ceil(height)));
  svg.setAttribute("viewBox", `0 0 ${Math.ceil(width)} ${Math.ceil(height)}`);

  const background: SVGRectElement = document.createElementNS(SVG_NAMESPACE, "rect");
  background.setAttribute("x", "0");
  background.setAttribute("y", "0");
  background.setAttribute("width", "100%");
  background.setAttribute("height", "100%");
  background.setAttribute("fill", backgroundColor);
  svg.appendChild(background);

  const root: SVGGElement = document.createElementNS(SVG_NAMESPACE, "g");
  root.setAttribute("transform", `translate(${offsetX}, ${offsetY})`);
  svg.appendChild(root);

  const rc: RoughSVG = rough.svg(svg);
  const ordered = [...elements.filter((el) => el.type === "frame"), ...elements.filter((el) => el.type !== "frame")];

  ordered.forEach((element) => {
    const group: SVGGElement = appendRotatedGroup(root, element);

    if (element.type === "frame") {
      const rect: SVGRectElement = document.createElementNS(SVG_NAMESPACE, "rect");
      rect.setAttribute("x", String(element.x));
      rect.setAttribute("y", String(element.y));
      rect.setAttribute("width", String(element.width));
      rect.setAttribute("height", String(element.height));
      rect.setAttribute("fill", "none");
      rect.setAttribute("stroke", "#868e96");
      rect.setAttribute("stroke-dasharray", "6 4");
      group.appendChild(rect);
      return;
    }

    const options = getRoughOptions(element);

    if (element.type === "rectangle") {
      if (element.roundness === "round") {
        group.appendChild(rc.path(buildRoundedRectPath(getElementBounds(element)), options));
      } else {
        group.appendChild(rc.rectangle(element.x, element.y, element.width, element.height, options));
      }
      return;
    }

    if (element.type === "diamond") {
      const vertices = getDiamondVertices(getElementBounds(element));
      group.appendChild(rc.polygon(vertices.map((p) => [p.x, p.y]) as [number, number][], options));
      return;
    }

    if (element.type === "ellipse") {
      group.appendChild(
        rc.ellipse(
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
        group.appendChild(rc.linearPath(absolutePoints.map((p) => [p.x, p.y]) as [number, number][], options));
      }
      if (element.type === "arrow" && absolutePoints.length >= 2) {
        const start = absolutePoints[absolutePoints.length - 2];
        const end = absolutePoints[absolutePoints.length - 1];
        const headLength = 10 + element.strokeWidth * 4;
        const angle = Math.atan2(end.y - start.y, end.x - start.x);
        const leftAngle = angle + Math.PI / 7;
        const rightAngle = angle - Math.PI / 7;
        group.appendChild(
          rc.line(
            end.x,
            end.y,
            end.x - headLength * Math.cos(leftAngle),
            end.y - headLength * Math.sin(leftAngle),
            options,
          ),
        );
        group.appendChild(
          rc.line(
            end.x,
            end.y,
            end.x - headLength * Math.cos(rightAngle),
            end.y - headLength * Math.sin(rightAngle),
            options,
          ),
        );
      }
      return;
    }

    if (element.type === "freehand") {
      const absolutePoints: Point[] = element.points.map((p) => ({ x: element.x + p.x, y: element.y + p.y }));
      const outline: number[][] = getFreehandOutline(absolutePoints, element.strokeWidth);
      const path: SVGPathElement = document.createElementNS(SVG_NAMESPACE, "path");
      path.setAttribute("d", outlineToSvgPathData(outline));
      path.setAttribute("fill", element.strokeColor);
      group.appendChild(path);
      return;
    }

    if (element.type === "image") {
      const image: SVGImageElement = document.createElementNS(SVG_NAMESPACE, "image");
      image.setAttribute("x", String(element.x));
      image.setAttribute("y", String(element.y));
      image.setAttribute("width", String(element.width));
      image.setAttribute("height", String(element.height));
      image.setAttributeNS("http://www.w3.org/1999/xlink", "href", element.src);
      image.setAttribute("href", element.src);
      group.appendChild(image);
      return;
    }

    if (element.type === "text") {
      element.text.split("\n").forEach((line, index) => {
        const textNode: SVGTextElement = document.createElementNS(SVG_NAMESPACE, "text");
        textNode.setAttribute("x", String(element.x));
        textNode.setAttribute("y", String(element.y + index * element.fontSize * 1.25 + element.fontSize * 0.85));
        textNode.setAttribute("font-size", String(element.fontSize));
        textNode.setAttribute("font-family", '"Comic Sans MS", "Segoe Print", cursive, sans-serif');
        textNode.setAttribute("fill", element.strokeColor);
        textNode.textContent = line;
        group.appendChild(textNode);
      });
    }
  });

  return new XMLSerializer().serializeToString(svg);
}
