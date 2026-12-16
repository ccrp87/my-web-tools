import type { SceneElement } from "./types";

const MAX_HISTORY_SIZE: number = 100;

export interface History {
  past: readonly SceneElement[][];
  future: readonly SceneElement[][];
}

export const EMPTY_HISTORY: History = { past: [], future: [] };

/** Apila el estado anterior antes de aplicar un cambio, limpiando el futuro (redo). */
export function pushHistory(history: History, previousElements: readonly SceneElement[]): History {
  const past: SceneElement[][] = [...history.past, [...previousElements]].slice(-MAX_HISTORY_SIZE);
  return { past, future: [] };
}

export function undo(
  history: History,
  currentElements: readonly SceneElement[],
): { history: History; elements: SceneElement[] } | null {
  if (history.past.length === 0) {
    return null;
  }
  const previous: SceneElement[] = history.past[history.past.length - 1];
  const past: SceneElement[][] = history.past.slice(0, -1);
  const future: SceneElement[][] = [[...currentElements], ...history.future].slice(0, MAX_HISTORY_SIZE);
  return { history: { past, future }, elements: previous };
}

export function redo(
  history: History,
  currentElements: readonly SceneElement[],
): { history: History; elements: SceneElement[] } | null {
  if (history.future.length === 0) {
    return null;
  }
  const next: SceneElement[] = history.future[0];
  const future: SceneElement[][] = history.future.slice(1);
  const past: SceneElement[][] = [...history.past, [...currentElements]].slice(-MAX_HISTORY_SIZE);
  return { history: { past, future }, elements: next };
}
