import { EMPTY_HISTORY, pushHistory, redo as redoHistory, undo as undoHistory } from "./history";
import type { History } from "./history";
import type { SceneElement } from "./types";

export interface SceneState {
  elements: readonly SceneElement[];
  history: History;
  selectedIds: readonly string[];
}

export type SceneAction =
  | { type: "commit"; elements: SceneElement[]; recordHistory: boolean }
  | { type: "setSelection"; ids: readonly string[] }
  | { type: "undo" }
  | { type: "redo" }
  | { type: "load"; elements: readonly SceneElement[] }
  | { type: "clear" };

export function createInitialSceneState(elements: readonly SceneElement[] = []): SceneState {
  return { elements, history: EMPTY_HISTORY, selectedIds: [] };
}

export function sceneReducer(state: SceneState, action: SceneAction): SceneState {
  switch (action.type) {
    case "commit": {
      const history: History = action.recordHistory ? pushHistory(state.history, state.elements) : state.history;
      return { ...state, elements: action.elements, history };
    }
    case "setSelection":
      return { ...state, selectedIds: action.ids };
    case "undo": {
      const result = undoHistory(state.history, state.elements);
      if (!result) {
        return state;
      }
      return { elements: result.elements, history: result.history, selectedIds: [] };
    }
    case "redo": {
      const result = redoHistory(state.history, state.elements);
      if (!result) {
        return state;
      }
      return { elements: result.elements, history: result.history, selectedIds: [] };
    }
    case "load":
      return { elements: action.elements, history: EMPTY_HISTORY, selectedIds: [] };
    case "clear":
      return { elements: [], history: pushHistory(state.history, state.elements), selectedIds: [] };
    default:
      return state;
  }
}
