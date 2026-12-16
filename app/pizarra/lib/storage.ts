import type { SceneElement } from "./types";

const CURRENT_BOARD_STORAGE_KEY: string = "pizarra:current-board";
const LIBRARY_STORAGE_KEY: string = "pizarra:saved-boards";
const PREFERENCES_STORAGE_KEY: string = "pizarra:preferences";

export interface BoardPreferences {
  backgroundColor: string;
  backgroundColorAuto: boolean;
  gridEnabled: boolean;
}

const DEFAULT_PREFERENCES: BoardPreferences = {
  backgroundColor: "#ffffff",
  backgroundColorAuto: true,
  gridEnabled: false,
};

export function readPreferences(): BoardPreferences {
  try {
    const raw: string | null = window.localStorage.getItem(PREFERENCES_STORAGE_KEY);
    return raw ? { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<BoardPreferences>) } : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function writePreferences(preferences: BoardPreferences): void {
  try {
    window.localStorage.setItem(PREFERENCES_STORAGE_KEY, JSON.stringify(preferences));
  } catch {
    // El almacenamiento local puede no estar disponible (modo privado, cuota excedida, etc.).
  }
}

export interface SavedBoard {
  id: string;
  name: string;
  elements: readonly SceneElement[];
  updatedAt: number;
}

export function readCurrentBoard(): SceneElement[] | null {
  try {
    const raw: string | null = window.localStorage.getItem(CURRENT_BOARD_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SceneElement[]) : null;
  } catch {
    return null;
  }
}

export function writeCurrentBoard(elements: readonly SceneElement[]): void {
  try {
    window.localStorage.setItem(CURRENT_BOARD_STORAGE_KEY, JSON.stringify(elements));
  } catch {
    // El almacenamiento local puede no estar disponible (modo privado, cuota excedida, etc.).
  }
}

export function readSavedBoards(): SavedBoard[] {
  try {
    const raw: string | null = window.localStorage.getItem(LIBRARY_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as SavedBoard[]) : [];
  } catch {
    return [];
  }
}

export function writeSavedBoards(boards: readonly SavedBoard[]): void {
  try {
    window.localStorage.setItem(LIBRARY_STORAGE_KEY, JSON.stringify(boards));
  } catch {
    // El almacenamiento local puede no estar disponible (modo privado, cuota excedida, etc.).
  }
}

/** Más recientes primero, para que lo último guardado aparezca arriba de la lista. */
export function sortByUpdatedAtDesc(boards: readonly SavedBoard[]): SavedBoard[] {
  return [...boards].sort((a, b) => b.updatedAt - a.updatedAt);
}

const ACTIVE_BOARD_STORAGE_KEY: string = "pizarra:active-board-id";

/** Pizarra de "Mis pizarras" que está abierta y recibe los cambios automáticamente. */
export function readActiveBoardId(): string | null {
  try {
    return window.localStorage.getItem(ACTIVE_BOARD_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function writeActiveBoardId(boardId: string | null): void {
  try {
    if (boardId) {
      window.localStorage.setItem(ACTIVE_BOARD_STORAGE_KEY, boardId);
    } else {
      window.localStorage.removeItem(ACTIVE_BOARD_STORAGE_KEY);
    }
  } catch {
    // El almacenamiento local puede no estar disponible (modo privado, cuota excedida, etc.).
  }
}
