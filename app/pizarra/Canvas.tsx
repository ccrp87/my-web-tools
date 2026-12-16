"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  appendFreehandPoint,
  appendLinePoint,
  assignFrameChildren,
  bindArrowEndpoints,
  computeRotationAngle,
  createFrameElement,
  createFreehandElement,
  createShapeElement,
  normalizeElement,
  resizeElement,
  rotateElement,
  toLocalResizePoint,
  updateBoundArrows,
  updateShapeEndpoint,
} from "./lib/elements";
import type { Bounds, ResizeHandle, SnapGuide } from "./lib/geometry";
import {
  getBoundsCenter,
  getElementBounds,
  getResizeHandleAtPoint,
  hitTestElement,
  isPointOnRotationHandle,
  computeSnapOffset,
  snapToGrid,
  unionBounds,
} from "./lib/geometry";
import { createRoughCanvas, drawScene, drawSelectionOverlay, drawSnapGuides, preloadImage } from "./lib/render";
import type { ElementStyle, Point, SceneElement, ToolType, Viewport } from "./lib/types";

const MIN_ZOOM: number = 0.1;
const MAX_ZOOM: number = 4;
const TEXT_PLACEHOLDER_SIZE: number = 1;

type PointerAction =
  | { kind: "none" }
  | { kind: "panning"; lastClientX: number; lastClientY: number }
  | { kind: "drawing"; elementId: string; origin: Point }
  | { kind: "moving"; origin: Point; startPositions: ReadonlyMap<string, { x: number; y: number }> }
  | { kind: "resizing"; elementId: string; handle: ResizeHandle; originalBounds: Bounds; angle: number }
  | { kind: "rotating"; elementId: string; center: Point }
  | { kind: "marquee"; origin: Point }
  | { kind: "erasing" };

interface CanvasProps {
  elements: readonly SceneElement[];
  selectedIds: ReadonlySet<string>;
  tool: ToolType;
  style: ElementStyle;
  viewport: Viewport;
  backgroundColor: string;
  gridEnabled: boolean;
  editingTextId: string | null;
  onViewportChange: (viewport: Viewport) => void;
  onElementsChange: (elements: SceneElement[], recordHistory: boolean) => void;
  onSelectionChange: (ids: string[]) => void;
  onToolChange: (tool: ToolType) => void;
  onStartTextEdit: (id: string) => void;
  onCommitTextEdit: (id: string, text: string) => void;
  onCancelTextEdit: (id: string) => void;
  onRequestContextMenu?: (clientX: number, clientY: number) => void;
}

const GRID_SIZE: number = 20;

export function Canvas({
  elements,
  selectedIds,
  tool,
  style,
  viewport,
  backgroundColor,
  gridEnabled,
  editingTextId,
  onViewportChange,
  onElementsChange,
  onSelectionChange,
  onToolChange,
  onStartTextEdit,
  onCommitTextEdit,
  onCancelTextEdit,
  onRequestContextMenu,
}: CanvasProps): React.JSX.Element {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roughCanvasRef = useRef<ReturnType<typeof createRoughCanvas> | null>(null);
  const actionRef = useRef<PointerAction>({ kind: "none" });
  const isSpacePressedRef = useRef<boolean>(false);
  const multiPointRef = useRef<{ elementId: string; origin: Point } | null>(null);
  const [marqueeRect, setMarqueeRect] = useState<Bounds | null>(null);
  const [snapGuides, setSnapGuides] = useState<readonly SnapGuide[]>([]);
  const renderRef = useRef<() => void>(() => {});

  useEffect(() => {
    const sources = Array.from(new Set(elements.filter((el) => el.type === "image").map((el) => el.src)));
    sources.forEach((src) => preloadImage(src, () => renderRef.current()));
  }, [elements]);

  const screenToScene = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = canvasRef.current?.getBoundingClientRect();
      const sx: number = clientX - (rect?.left ?? 0);
      const sy: number = clientY - (rect?.top ?? 0);
      return {
        x: (sx - viewport.offsetX) / viewport.zoom,
        y: (sy - viewport.offsetY) / viewport.zoom,
      };
    },
    [viewport],
  );

  const render = useCallback(() => {
    const canvas = canvasRef.current;
    const rc = roughCanvasRef.current;
    if (!canvas || !rc) {
      return;
    }
    drawScene(canvas, rc, elements, viewport, backgroundColor, gridEnabled, GRID_SIZE);

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }
    const dpr: number = window.devicePixelRatio || 1;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(viewport.offsetX, viewport.offsetY);
    ctx.scale(viewport.zoom, viewport.zoom);

    const selectedElements = elements.filter((element) => selectedIds.has(element.id));
    if (selectedElements.length === 1) {
      const bounds = getElementBounds(selectedElements[0]);
      drawSelectionOverlay(ctx, bounds, viewport.zoom, true, selectedElements[0].angle, !selectedElements[0].locked);
    } else if (selectedElements.length > 1) {
      const bounds = unionBounds(selectedElements.map(getElementBounds));
      if (bounds) {
        drawSelectionOverlay(ctx, bounds, viewport.zoom, true, 0, false);
      }
    }

    if (snapGuides.length > 0) {
      const viewBounds: Bounds = {
        minX: -viewport.offsetX / viewport.zoom,
        minY: -viewport.offsetY / viewport.zoom,
        maxX: (canvas.width / dpr - viewport.offsetX) / viewport.zoom,
        maxY: (canvas.height / dpr - viewport.offsetY) / viewport.zoom,
      };
      drawSnapGuides(ctx, snapGuides, viewBounds, viewport.zoom);
    }

    if (marqueeRect) {
      ctx.save();
      ctx.strokeStyle = "#6965db";
      ctx.fillStyle = "rgba(105, 101, 219, 0.08)";
      ctx.lineWidth = 1 / viewport.zoom;
      ctx.fillRect(
        marqueeRect.minX,
        marqueeRect.minY,
        marqueeRect.maxX - marqueeRect.minX,
        marqueeRect.maxY - marqueeRect.minY,
      );
      ctx.strokeRect(
        marqueeRect.minX,
        marqueeRect.minY,
        marqueeRect.maxX - marqueeRect.minX,
        marqueeRect.maxY - marqueeRect.minY,
      );
      ctx.restore();
    }

    ctx.restore();
  }, [elements, viewport, backgroundColor, gridEnabled, selectedIds, marqueeRect, snapGuides]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) {
      return;
    }
    roughCanvasRef.current = createRoughCanvas(canvas);

    const resize = (): void => {
      const dpr: number = window.devicePixelRatio || 1;
      const { width, height } = container.getBoundingClientRect();
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      renderRef.current();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(container);
    resize();
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    renderRef.current = render;
    render();
  }, [render]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.code === "Space") {
        isSpacePressedRef.current = true;
      }
    };
    const handleKeyUp = (event: KeyboardEvent): void => {
      if (event.code === "Space") {
        isSpacePressedRef.current = false;
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const handleWheel = useCallback(
    (event: React.WheelEvent<HTMLCanvasElement>): void => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        const rect = canvasRef.current?.getBoundingClientRect();
        const sx: number = event.clientX - (rect?.left ?? 0);
        const sy: number = event.clientY - (rect?.top ?? 0);
        const sceneX: number = (sx - viewport.offsetX) / viewport.zoom;
        const sceneY: number = (sy - viewport.offsetY) / viewport.zoom;
        const newZoom: number = Math.min(
          MAX_ZOOM,
          Math.max(MIN_ZOOM, viewport.zoom * Math.exp(-event.deltaY * 0.001)),
        );
        onViewportChange({
          zoom: newZoom,
          offsetX: sx - sceneX * newZoom,
          offsetY: sy - sceneY * newZoom,
        });
        return;
      }
      onViewportChange({
        ...viewport,
        offsetX: viewport.offsetX - event.deltaX,
        offsetY: viewport.offsetY - event.deltaY,
      });
    },
    [viewport, onViewportChange],
  );

  const findElementAtPoint = useCallback(
    (point: Point, includeLocked: boolean = true): SceneElement | null => {
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const element = elements[i];
        if (element.type === "frame") {
          continue;
        }
        if (!includeLocked && element.locked) {
          continue;
        }
        if (hitTestElement(element, point, viewport.zoom)) {
          return element;
        }
      }
      for (let i = elements.length - 1; i >= 0; i -= 1) {
        const element = elements[i];
        if (element.type === "frame" && (includeLocked || !element.locked) && hitTestElement(element, point, viewport.zoom)) {
          return element;
        }
      }
      return null;
    },
    [elements, viewport.zoom],
  );

  const expandToGroup = useCallback(
    (ids: readonly string[]): string[] => {
      const groupIds = new Set(
        elements.filter((el) => ids.includes(el.id) && el.groupId).map((el) => el.groupId as string),
      );
      if (groupIds.size === 0) {
        return [...ids];
      }
      const expanded = elements
        .filter((el) => (el.groupId && groupIds.has(el.groupId)) || ids.includes(el.id))
        .map((el) => el.id);
      return Array.from(new Set(expanded));
    },
    [elements],
  );

  const finalizeMultiPoint = useCallback(
    (cancelLast: boolean) => {
      const pending = multiPointRef.current;
      if (!pending) {
        return;
      }
      multiPointRef.current = null;
      const current = elements.find((el) => el.id === pending.elementId);
      if (!current || (current.type !== "line" && current.type !== "arrow")) {
        onToolChange("selection");
        return;
      }
      let points = [...current.points];
      if (cancelLast && points.length > 1) {
        points = points.slice(0, -1);
      }
      if (points.length < 2) {
        onElementsChange(
          elements.filter((el) => el.id !== current.id),
          false,
        );
        onSelectionChange([]);
        onToolChange("selection");
        return;
      }
      let finalElement: SceneElement = { ...current, points };
      if (finalElement.type === "arrow") {
        finalElement = bindArrowEndpoints(
          elements.filter((el) => el.id !== current.id),
          finalElement,
        );
      }
      onElementsChange(
        elements.map((el) => (el.id === finalElement.id ? finalElement : el)),
        false,
      );
      onSelectionChange([finalElement.id]);
      onToolChange("selection");
    },
    [elements, onElementsChange, onSelectionChange, onToolChange],
  );

  useEffect(() => {
    if (tool !== "line" && tool !== "arrow" && multiPointRef.current) {
      finalizeMultiPoint(false);
    }
  }, [tool, finalizeMultiPoint]);

  useEffect(() => {
    const handleMultiPointKeyDown = (event: KeyboardEvent): void => {
      if (!multiPointRef.current) {
        return;
      }
      if (event.key === "Enter") {
        finalizeMultiPoint(false);
      } else if (event.key === "Escape") {
        finalizeMultiPoint(true);
      }
    };
    window.addEventListener("keydown", handleMultiPointKeyDown);
    return () => window.removeEventListener("keydown", handleMultiPointKeyDown);
  }, [finalizeMultiPoint]);

  const handlePointerDown = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>): void => {
      if (editingTextId) {
        return;
      }

      const point: Point = screenToScene(event.clientX, event.clientY);

      if (multiPointRef.current && (tool === "line" || tool === "arrow")) {
        const pending = multiPointRef.current;
        const current = elements.find((el) => el.id === pending.elementId);
        if (current && (current.type === "line" || current.type === "arrow")) {
          const updated = appendLinePoint(current, pending.origin, point);
          onElementsChange(
            elements.map((el) => (el.id === updated.id ? updated : el)),
            false,
          );
        }
        return;
      }

      if (tool === "text") {
        const element = createShapeElement("text", point, style);
        onElementsChange([...elements, element], true);
        onSelectionChange([element.id]);
        onStartTextEdit(element.id);
        return;
      }

      (event.target as Element).setPointerCapture(event.pointerId);

      if (isSpacePressedRef.current || event.button === 1) {
        actionRef.current = { kind: "panning", lastClientX: event.clientX, lastClientY: event.clientY };
        return;
      }

      if (tool === "eraser") {
        onElementsChange([...elements], true);
        actionRef.current = { kind: "erasing" };
        const hit = findElementAtPoint(point, false);
        if (hit) {
          onElementsChange(
            elements.filter((el) => el.id !== hit.id),
            false,
          );
        }
        return;
      }

      if (tool === "selection") {
        const selectedElements = elements.filter((el) => selectedIds.has(el.id));
        if (selectedElements.length === 1 && !selectedElements[0].locked) {
          const single = selectedElements[0];
          const bounds = getElementBounds(single);
          if (isPointOnRotationHandle(bounds, point, viewport.zoom, single.angle)) {
            onElementsChange([...elements], true);
            actionRef.current = { kind: "rotating", elementId: single.id, center: getBoundsCenter(bounds) };
            return;
          }
          const handle = getResizeHandleAtPoint(bounds, point, viewport.zoom, single.angle);
          if (handle) {
            onElementsChange([...elements], true);
            actionRef.current = {
              kind: "resizing",
              elementId: single.id,
              handle,
              originalBounds: bounds,
              angle: single.angle,
            };
            return;
          }
        }

        const hit = findElementAtPoint(point, true);
        if (hit) {
          const alreadySelected: boolean = selectedIds.has(hit.id);
          let nextSelection: string[];
          if (event.shiftKey) {
            nextSelection = alreadySelected
              ? [...selectedIds].filter((id) => id !== hit.id)
              : expandToGroup([...selectedIds, hit.id]);
          } else {
            nextSelection = alreadySelected ? [...selectedIds] : expandToGroup([hit.id]);
          }
          onSelectionChange(nextSelection);

          if (hit.locked) {
            return;
          }

          onElementsChange([...elements], true);
          const movingIdSet = new Set(nextSelection);
          const startPositions = new Map<string, { x: number; y: number }>();
          elements
            .filter((el) => movingIdSet.has(el.id) || (el.frameId && movingIdSet.has(el.frameId)))
            .forEach((el) => startPositions.set(el.id, { x: el.x, y: el.y }));
          actionRef.current = { kind: "moving", origin: point, startPositions };
          return;
        }

        if (!event.shiftKey) {
          onSelectionChange([]);
        }
        actionRef.current = { kind: "marquee", origin: point };
        return;
      }

      if (tool === "image") {
        return;
      }

      const newElement: SceneElement =
        tool === "freehand"
          ? createFreehandElement(point, style)
          : tool === "frame"
            ? createFrameElement(point, style, `Marco ${elements.filter((el) => el.type === "frame").length + 1}`)
            : createShapeElement(tool, point, style);
      onElementsChange([...elements, newElement], true);
      onSelectionChange([newElement.id]);
      actionRef.current = { kind: "drawing", elementId: newElement.id, origin: point };
    },
    [
      elements,
      tool,
      style,
      selectedIds,
      editingTextId,
      viewport.zoom,
      screenToScene,
      findElementAtPoint,
      expandToGroup,
      onElementsChange,
      onSelectionChange,
      onStartTextEdit,
    ],
  );

  const handlePointerMove = useCallback(
    (event: React.PointerEvent<HTMLCanvasElement>): void => {
      const action = actionRef.current;

      if (action.kind === "none" && multiPointRef.current) {
        const pending = multiPointRef.current;
        const current = elements.find((el) => el.id === pending.elementId);
        if (current && (current.type === "line" || current.type === "arrow") && current.points.length > 0) {
          const point: Point = screenToScene(event.clientX, event.clientY);
          const points = [...current.points];
          points[points.length - 1] = { x: point.x - pending.origin.x, y: point.y - pending.origin.y };
          onElementsChange(
            elements.map((el) => (el.id === current.id ? { ...current, points } : el)),
            false,
          );
        }
        return;
      }

      if (action.kind === "none") {
        return;
      }

      if (action.kind === "panning") {
        const dx: number = event.clientX - action.lastClientX;
        const dy: number = event.clientY - action.lastClientY;
        onViewportChange({ ...viewport, offsetX: viewport.offsetX + dx, offsetY: viewport.offsetY + dy });
        actionRef.current = { ...action, lastClientX: event.clientX, lastClientY: event.clientY };
        return;
      }

      const point: Point = screenToScene(event.clientX, event.clientY);

      if (action.kind === "erasing") {
        const hit = findElementAtPoint(point, false);
        if (hit) {
          onElementsChange(
            elements.filter((el) => el.id !== hit.id),
            false,
          );
        }
        return;
      }

      if (action.kind === "drawing") {
        const current = elements.find((el) => el.id === action.elementId);
        if (!current) {
          return;
        }
        const updated =
          current.type === "freehand"
            ? appendFreehandPoint(current, action.origin, point)
            : updateShapeEndpoint(current, action.origin, point);
        onElementsChange(
          elements.map((el) => (el.id === updated.id ? updated : el)),
          false,
        );
        return;
      }

      if (action.kind === "moving") {
        let dx: number = point.x - action.origin.x;
        let dy: number = point.y - action.origin.y;
        const movingIds = new Set(action.startPositions.keys());

        if (gridEnabled && !event.altKey) {
          const [firstId] = movingIds;
          const firstStart = action.startPositions.get(firstId);
          if (firstStart) {
            dx = snapToGrid(firstStart.x + dx, GRID_SIZE) - firstStart.x;
            dy = snapToGrid(firstStart.y + dy, GRID_SIZE) - firstStart.y;
          }
          if (snapGuides.length > 0) {
            setSnapGuides([]);
          }
        } else if (!event.altKey) {
          const movingBoundsList = elements
            .filter((el) => movingIds.has(el.id))
            .map((el) => {
              const start = action.startPositions.get(el.id);
              if (!start) return getElementBounds(el);
              return getElementBounds({ ...el, x: start.x + dx, y: start.y + dy });
            });
          const movingBounds = unionBounds(movingBoundsList);
          const otherBoundsList = elements.filter((el) => !movingIds.has(el.id)).map(getElementBounds);
          if (movingBounds) {
            const snap = computeSnapOffset(movingBounds, otherBoundsList, viewport.zoom);
            dx += snap.dx;
            dy += snap.dy;
            setSnapGuides(snap.guides);
          }
        } else if (snapGuides.length > 0) {
          setSnapGuides([]);
        }

        const moved = elements.map((el) => {
          const start = action.startPositions.get(el.id);
          if (!start) {
            return el;
          }
          return { ...el, x: start.x + dx, y: start.y + dy };
        });
        onElementsChange(updateBoundArrows(moved, movingIds), false);
        return;
      }

      if (action.kind === "resizing") {
        const localPoint = toLocalResizePoint(action.angle, action.originalBounds, point);
        const resized = elements.map((el) =>
          el.id === action.elementId ? resizeElement(el, action.handle, localPoint, action.originalBounds) : el,
        );
        onElementsChange(updateBoundArrows(resized, new Set([action.elementId])), false);
        return;
      }

      if (action.kind === "rotating") {
        const rotated = elements.map((el) =>
          el.id === action.elementId
            ? rotateElement(el, computeRotationAngle(action.center, point, event.shiftKey))
            : el,
        );
        onElementsChange(updateBoundArrows(rotated, new Set([action.elementId])), false);
        return;
      }

      if (action.kind === "marquee") {
        const bounds: Bounds = {
          minX: Math.min(action.origin.x, point.x),
          minY: Math.min(action.origin.y, point.y),
          maxX: Math.max(action.origin.x, point.x),
          maxY: Math.max(action.origin.y, point.y),
        };
        setMarqueeRect(bounds);
        const idsInRect = elements
          .filter((el) => el.type !== "frame")
          .filter((el) => {
            const elementBounds = getElementBounds(el);
            return (
              elementBounds.minX >= bounds.minX &&
              elementBounds.maxX <= bounds.maxX &&
              elementBounds.minY >= bounds.minY &&
              elementBounds.maxY <= bounds.maxY
            );
          })
          .map((el) => el.id);
        onSelectionChange(expandToGroup(idsInRect));
      }
    },
    [elements, viewport, gridEnabled, screenToScene, findElementAtPoint, expandToGroup, onElementsChange, onSelectionChange, onViewportChange, snapGuides],
  );

  const handlePointerUp = useCallback((): void => {
    const action = actionRef.current;

    if (action.kind === "drawing") {
      const current = elements.find((el) => el.id === action.elementId);
      if (current) {
        const normalized = normalizeElement(current);
        const bounds = getElementBounds(normalized);
        const isDegenerate: boolean =
          normalized.type === "freehand"
            ? normalized.points.length < 2
            : Math.abs(bounds.maxX - bounds.minX) < TEXT_PLACEHOLDER_SIZE &&
              Math.abs(bounds.maxY - bounds.minY) < TEXT_PLACEHOLDER_SIZE;

        if (isDegenerate && (normalized.type === "line" || normalized.type === "arrow")) {
          multiPointRef.current = { elementId: normalized.id, origin: action.origin };
          actionRef.current = { kind: "none" };
          return;
        }

        let finalElements = isDegenerate
          ? elements.filter((el) => el.id !== normalized.id)
          : elements.map((el) => (el.id === normalized.id ? normalized : el));
        if (!isDegenerate && normalized.type === "frame") {
          finalElements = assignFrameChildren(finalElements, normalized);
        }
        if (!isDegenerate && normalized.type === "arrow") {
          const bound = bindArrowEndpoints(
            elements.filter((el) => el.id !== normalized.id),
            normalized,
          );
          finalElements = finalElements.map((el) => (el.id === bound.id ? bound : el));
        }
        onElementsChange(finalElements, false);
        if (isDegenerate) {
          onSelectionChange([]);
        }
      }
      onToolChange("selection");
    }

    if (action.kind === "resizing") {
      const current = elements.find((el) => el.id === action.elementId);
      if (current) {
        const normalized = normalizeElement(current);
        const updated =
          normalized.type === "frame"
            ? assignFrameChildren(
                elements.map((el) => (el.id === normalized.id ? normalized : el)),
                normalized,
              )
            : elements.map((el) => (el.id === normalized.id ? normalized : el));
        onElementsChange(updated, false);
      }
    }

    if (action.kind === "moving") {
      let updated = [...elements];
      elements
        .filter((el) => el.type === "frame")
        .forEach((frame) => {
          const current = updated.find((el) => el.id === frame.id);
          if (current) {
            updated = assignFrameChildren(updated, current);
          }
        });
      onElementsChange(updated, false);
    }

    setMarqueeRect(null);
    setSnapGuides([]);
    actionRef.current = { kind: "none" };
  }, [elements, onElementsChange, onSelectionChange, onToolChange]);

  const handleContextMenu = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>): void => {
      event.preventDefault();
      if (editingTextId || multiPointRef.current) {
        return;
      }
      const point: Point = screenToScene(event.clientX, event.clientY);
      const hit = findElementAtPoint(point, true);
      if (hit && !selectedIds.has(hit.id)) {
        onSelectionChange(expandToGroup([hit.id]));
      } else if (!hit) {
        onSelectionChange([]);
      }
      onRequestContextMenu?.(event.clientX, event.clientY);
    },
    [editingTextId, screenToScene, findElementAtPoint, selectedIds, expandToGroup, onSelectionChange, onRequestContextMenu],
  );

  const cursor = useMemo((): string => {
    if (tool === "selection") return "default";
    if (tool === "eraser") return "cell";
    if (tool === "text") return "text";
    return "crosshair";
  }, [tool]);

  const editingElement = editingTextId ? elements.find((el) => el.id === editingTextId) : undefined;
  const textEditorStyle = useMemo(() => {
    if (!editingElement || editingElement.type !== "text") {
      return null;
    }
    return {
      left: editingElement.x * viewport.zoom + viewport.offsetX,
      top: editingElement.y * viewport.zoom + viewport.offsetY,
      fontSize: editingElement.fontSize * viewport.zoom,
      color: editingElement.strokeColor,
    };
  }, [editingElement, viewport]);

  return (
    <div ref={containerRef} className="relative h-full w-full touch-none overflow-hidden">
      <canvas
        ref={canvasRef}
        className="absolute inset-0"
        style={{ cursor }}
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        onDoubleClick={() => finalizeMultiPoint(false)}
      />
      {editingElement && editingElement.type === "text" && textEditorStyle && (
        <textarea
          key={editingElement.id}
          ref={(node) => {
            if (node) {
              window.setTimeout(() => node.focus(), 0);
            }
          }}
          defaultValue={editingElement.text}
          onBlur={(event) => {
            const value: string = event.target.value;
            if (value.trim().length === 0) {
              onCancelTextEdit(editingElement.id);
            } else {
              onCommitTextEdit(editingElement.id, value);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              (event.target as HTMLTextAreaElement).blur();
            }
          }}
          onInput={(event) => {
            const target = event.target as HTMLTextAreaElement;
            target.style.height = "auto";
            target.style.height = `${target.scrollHeight}px`;
          }}
          className="absolute min-w-[120px] resize-none overflow-hidden border-none bg-transparent font-sans outline-none"
          style={{
            left: textEditorStyle.left,
            top: textEditorStyle.top,
            fontSize: textEditorStyle.fontSize,
            color: textEditorStyle.color,
            lineHeight: 1.25,
          }}
        />
      )}
    </div>
  );
}
