import { getStroke } from "perfect-freehand";
import type { Point } from "./types";

/** Contorno (polígono) del trazo a mano alzada, con ancho variable según la velocidad del trazo. */
export function getFreehandOutline(points: readonly Point[], strokeWidth: number): number[][] {
  return getStroke(
    points.map((point) => [point.x, point.y]),
    {
      size: strokeWidth * 4,
      thinning: 0.6,
      smoothing: 0.5,
      streamline: 0.5,
    },
  );
}

/** Construye un Path2D suavizado a partir del contorno, para dibujarlo en un <canvas>. */
export function outlineToPath2D(outline: readonly number[][]): Path2D {
  const path: Path2D = new Path2D();
  if (outline.length === 0) {
    return path;
  }

  path.moveTo(outline[0][0], outline[0][1]);
  for (let i = 1; i < outline.length; i += 1) {
    path.lineTo(outline[i][0], outline[i][1]);
  }
  path.closePath();
  return path;
}

/** Construye el atributo "d" de un <path> SVG a partir del contorno, para exportación vectorial. */
export function outlineToSvgPathData(outline: readonly number[][]): string {
  if (outline.length === 0) {
    return "";
  }
  const commands: string[] = outline.map(
    ([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(2)},${y.toFixed(2)}`,
  );
  return `${commands.join(" ")} Z`;
}
