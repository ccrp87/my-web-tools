"use client";

import { useEffect, useState } from "react";
import { buildSvgMarkup } from "./exportBoard";
import type { SavedBoard } from "./storage";

/** Miniaturas ya generadas, por pizarra y versión, para no recalcularlas al reabrir el panel. */
const thumbnailCache: Map<string, string | null> = new Map<string, string | null>();

function cacheKey(board: SavedBoard, backgroundColor: string): string {
  return `${board.id}:${board.updatedAt}:${backgroundColor}`;
}

async function buildThumbnail(board: SavedBoard, backgroundColor: string): Promise<string | null> {
  const markup: string | null = await buildSvgMarkup(board.elements, backgroundColor);
  return markup ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}` : null;
}

/**
 * Devuelve la miniatura (data URL SVG) de una pizarra guardada sobre el mismo
 * fondo que el lienzo, para que se vea igual que al abrirla; `undefined`
 * mientras se genera y `null` si la pizarra está vacía o falla.
 */
export function useBoardThumbnail(board: SavedBoard, backgroundColor: string): string | null | undefined {
  const key: string = cacheKey(board, backgroundColor);
  const [generated, setGenerated] = useState<{ key: string; url: string | null } | null>(null);

  useEffect(() => {
    if (thumbnailCache.has(key)) {
      return;
    }
    let cancelled: boolean = false;
    buildThumbnail(board, backgroundColor)
      .catch((): null => null)
      .then((url: string | null) => {
        thumbnailCache.set(key, url);
        if (!cancelled) {
          setGenerated({ key, url });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [board, backgroundColor, key]);

  if (thumbnailCache.has(key)) {
    return thumbnailCache.get(key) ?? null;
  }
  return generated?.key === key ? generated.url : undefined;
}
