"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Canvas } from "./Canvas";
import { CloudIconsPanel } from "./CloudIconsPanel";
import { fetchCloudIconAsDataUrl, fetchCloudIconSvg } from "./lib/cloudIcons";
import { buildRecoloredIconSrc } from "./lib/svgIcon";
import type { CloudIcon, CloudIconProvider } from "./lib/cloudIcons";
import {
  alignElements,
  applyStyleToElement,
  bringToFront,
  createImageElement,
  distributeElements,
  duplicateElement,
  groupElements,
  moveElement,
  sendToBack,
  setElementsLocked,
  ungroupElements,
} from "./lib/elements";
import type { AlignEdge } from "./lib/elements";
import {
  computeSceneBounds,
  downloadPngBlob,
  downloadSvgMarkup,
  downloadTextFile,
  exportSceneToPngBlob,
  buildSvgMarkup,
} from "./lib/exportBoard";
import { isColorDark } from "./lib/color";
import { generateId } from "./lib/id";
import {
  buildBoardFileName,
  claimDriveLinksForAccount,
  findBoardIdByDriveFileId,
  forgetDriveFileId,
  importBoardFromGoogleDrive,
  isDriveFileMissing,
  isDrivePending,
  readDriveLinks,
  rememberDriveFileId,
  setDrivePending,
  syncBoardToGoogleDrive,
  uploadBoardToGoogleDrive,
} from "./lib/googleDriveBoards";
import type { DriveSyncResult } from "./lib/googleDriveBoards";
import { BoardStatus } from "./BoardStatus";
import { useDriveFolderChooser } from "./useDriveFolderChooser";
import type { DriveSyncStatus, LocalSaveStatus } from "./BoardStatus";
import type { ImportedBoard } from "./lib/googleDriveBoards";
import { isGoogleDriveCancellation } from "@/app/lib/googleDrive";
import {
  disconnectGoogleDriveAccount,
  readGoogleDriveAccount,
  subscribeGoogleDriveAccount,
  switchGoogleDriveAccount,
} from "@/app/lib/googleDriveAccount";
import type { GoogleDriveAccount } from "@/app/lib/googleDriveAccount";
import { useGoogleDriveAccount } from "@/app/lib/useGoogleDriveAccount";
import { fileIdsForAccount, isBoardVisible } from "./lib/driveLinks";
import type { DriveLink } from "./lib/driveLinks";
import type { DrivePickedFile } from "@/app/lib/googleDrive";
import type { CloudUploadState } from "./LibraryPanel";
import { createInitialSceneState, sceneReducer } from "./lib/sceneReducer";
import {
  readActiveBoardId,
  readCurrentBoard,
  readPreferences,
  readSavedBoards,
  writeActiveBoardId,
  writeCurrentBoard,
  writePreferences,
  writeSavedBoards,
} from "./lib/storage";
import type { SavedBoard } from "./lib/storage";
import { StylePanel } from "./StylePanel";
import { Toolbar } from "./Toolbar";
import { TopMenu } from "./TopMenu";
import { DEFAULT_ELEMENT_STYLE, DEFAULT_VIEWPORT } from "./lib/types";
import type { ElementStyle, ImageElement, SceneElement, ToolType, Viewport } from "./lib/types";
import { ZoomControl } from "./ZoomControl";

const AUTOSAVE_DELAY_MS: number = 400;
/** Espera tras el último cambio antes de subirlo a Drive, para no hacer una petición por trazo. */
const DRIVE_SYNC_DELAY_MS: number = 2500;
const FIT_PADDING: number = 80;
const MIN_ZOOM: number = 0.1;
const MAX_ZOOM: number = 4;
const MAX_IMAGE_DIMENSION: number = 420;
const CLOUD_ICON_SIZE: number = 64;
const NUDGE_STEP: number = 1;
const NUDGE_STEP_LARGE: number = 10;
const LIGHT_AUTO_BACKGROUND: string = "#ffffff";
const DARK_AUTO_BACKGROUND: string = "#1a1b1e";
const LIGHT_DEFAULT_STROKE: string = "#1e1e1e";
const DARK_DEFAULT_STROKE: string = "#f1f3f5";

function useSiteDarkMode(): boolean {
  const [isDark, setIsDark] = useState<boolean>(false);
  useEffect(() => {
    const target = document.documentElement;
    const update = (): void => setIsDark(target.classList.contains("dark"));
    update();
    const observer = new MutationObserver(update);
    observer.observe(target, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);
  return isDark;
}

const TOOL_SHORTCUTS: Record<string, ToolType> = {
  v: "selection",
  r: "rectangle",
  d: "diamond",
  o: "ellipse",
  l: "line",
  a: "arrow",
  p: "freehand",
  t: "text",
  f: "frame",
  e: "eraser",
};

export function Whiteboard(): React.JSX.Element {
  const [scene, dispatch] = useReducer(sceneReducer, undefined, () => createInitialSceneState([]));
  const [tool, setTool] = useState<ToolType>("selection");
  const [style, setStyle] = useState<ElementStyle>(DEFAULT_ELEMENT_STYLE);
  const [viewport, setViewport] = useState<Viewport>(DEFAULT_VIEWPORT);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [boards, setBoards] = useState<SavedBoard[]>([]);
  const [isCloudIconsOpen, setIsCloudIconsOpen] = useState<boolean>(false);
  /** Con un menú superior abierto se oculta el panel de estilo, que ocupa el mismo sitio. */
  const [isTopMenuOpen, setIsTopMenuOpen] = useState<boolean>(false);
  const [boardUploadStates, setBoardUploadStates] = useState<Record<string, CloudUploadState>>({});
  /** Pizarra activa de "Mis pizarras": los cambios se guardan en ella automáticamente. */
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  /** Vínculos pizarra → archivo de Drive, con la cuenta dueña de cada archivo. */
  const [driveLinks, setDriveLinks] = useState<Record<string, DriveLink>>({});
  /** Elementos que ya están en Drive (misma referencia = sin cambios pendientes). */
  const [driveSyncedElements, setDriveSyncedElements] = useState<readonly SceneElement[] | null>(null);
  const [driveErrorElements, setDriveErrorElements] = useState<readonly SceneElement[] | null>(null);
  const [isDriveSyncing, setIsDriveSyncing] = useState<boolean>(false);
  const [driveNeedsAuth, setDriveNeedsAuth] = useState<boolean>(false);
  const [backgroundColor, setBackgroundColor] = useState<string>("#ffffff");
  const [backgroundColorAuto, setBackgroundColorAuto] = useState<boolean>(true);
  const [gridEnabled, setGridEnabled] = useState<boolean>(false);
  const hasLoadedRef = useRef<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const clipboardRef = useRef<SceneElement[]>([]);
  const isSiteDark = useSiteDarkMode();
  const { chooseDriveFolder, driveFolderDialog } = useDriveFolderChooser();

  const effectiveBackgroundColor: string = backgroundColorAuto
    ? isSiteDark
      ? DARK_AUTO_BACKGROUND
      : LIGHT_AUTO_BACKGROUND
    : backgroundColor;

  useEffect(() => {
    const savedBoards: SavedBoard[] = readSavedBoards();
    const account: GoogleDriveAccount | null = readGoogleDriveAccount();
    if (account) {
      claimDriveLinksForAccount(account.email);
    }
    const links: Record<string, DriveLink> = readDriveLinks();
    const storedActiveId: string | null = readActiveBoardId();
    // Una pizarra de Drive de otra cuenta no se reabre.
    const storedActive: SavedBoard | undefined = savedBoards.find(
      (board) => board.id === storedActiveId && isBoardVisible(board.id, links, account?.email ?? null),
    );
    if (storedActive) {
      dispatch({ type: "load", elements: storedActive.elements });
      setActiveBoardId(storedActive.id);
      setDriveSyncedElements(isDrivePending(storedActive.id) ? null : storedActive.elements);
    } else {
      writeActiveBoardId(null);
      const saved = readCurrentBoard();
      if (saved && saved.length > 0) {
        dispatch({ type: "load", elements: saved });
      }
    }
    setBoards(savedBoards);
    setDriveLinks(links);
    const preferences = readPreferences();
    setBackgroundColor(preferences.backgroundColor);
    setBackgroundColorAuto(preferences.backgroundColorAuto);
    setGridEnabled(preferences.gridEnabled);
    hasLoadedRef.current = true;
  }, []);

  useEffect(() => {
    if (!hasLoadedRef.current) {
      return;
    }
    const timeoutId = window.setTimeout(() => writeCurrentBoard(scene.elements), AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [scene.elements]);

  const driveAccount: GoogleDriveAccount | null = useGoogleDriveAccount();
  const driveAccountEmail: string | null = driveAccount ? driveAccount.email : null;
  /** Solo los archivos de Drive de la cuenta conectada; los de otras cuentas se ocultan. */
  const driveFileIds: Record<string, string> = useMemo(
    () => fileIdsForAccount(driveLinks, driveAccountEmail),
    [driveLinks, driveAccountEmail],
  );
  const visibleBoards: SavedBoard[] = useMemo(
    () => boards.filter((board) => isBoardVisible(board.id, driveLinks, driveAccountEmail)),
    [boards, driveLinks, driveAccountEmail],
  );
  const hiddenBoardCount: number = boards.length - visibleBoards.length;

  const activeBoard: SavedBoard | undefined = useMemo(
    () => visibleBoards.find((board) => board.id === activeBoardId),
    [visibleBoards, activeBoardId],
  );
  const activeDriveFileId: string | undefined = activeBoardId ? driveFileIds[activeBoardId] : undefined;
  const isDriveDirty: boolean = activeDriveFileId !== undefined && driveSyncedElements !== scene.elements;
  const hasDriveErrorForScene: boolean = driveErrorElements !== null && driveErrorElements === scene.elements;
  const localSaveStatus: LocalSaveStatus = !activeBoard
    ? "unsaved"
    : activeBoard.elements === scene.elements
      ? "saved"
      : "saving";
  const driveSyncStatus: DriveSyncStatus = !activeDriveFileId
    ? "none"
    : isDriveSyncing
      ? "syncing"
      : driveNeedsAuth && isDriveDirty
        ? "needs-auth"
        : hasDriveErrorForScene
          ? "error"
          : isDriveDirty
            ? "pending"
            : "synced";

  const activateBoard = useCallback((boardId: string | null): void => {
    setActiveBoardId(boardId);
    writeActiveBoardId(boardId);
    setDriveErrorElements(null);
  }, []);

  // Guarda cada cambio en la pizarra activa de "Mis pizarras".
  useEffect(() => {
    if (!activeBoard || activeBoard.elements === scene.elements) {
      return;
    }
    const boardId: string = activeBoard.id;
    const elements: readonly SceneElement[] = scene.elements;
    const isLinkedToDrive: boolean = activeDriveFileId !== undefined;
    const timeoutId = window.setTimeout(() => {
      setBoards((current) => {
        const next: SavedBoard[] = current.map((board) =>
          board.id === boardId ? { ...board, elements, updatedAt: Date.now() } : board,
        );
        writeSavedBoards(next);
        return next;
      });
      if (isLinkedToDrive) {
        setDrivePending(boardId, true);
      }
    }, AUTOSAVE_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [activeBoard, activeDriveFileId, scene.elements]);

  /** Guarda ya los cambios pendientes de la pizarra activa (antes de cambiar a otra). */
  const flushActiveBoard = useCallback((): void => {
    if (!activeBoard || activeBoard.elements === scene.elements) {
      return;
    }
    const boardId: string = activeBoard.id;
    const elements: readonly SceneElement[] = scene.elements;
    setBoards((current) => {
      const next: SavedBoard[] = current.map((board) =>
        board.id === boardId ? { ...board, elements, updatedAt: Date.now() } : board,
      );
      writeSavedBoards(next);
      return next;
    });
    if (activeDriveFileId) {
      setDrivePending(boardId, true);
    }
  }, [activeBoard, activeDriveFileId, scene.elements]);

  const syncActiveBoardToDrive = useCallback(
    async (interactive: boolean): Promise<void> => {
      if (!activeBoard || !activeDriveFileId) {
        return;
      }
      const boardId: string = activeBoard.id;
      const elements: readonly SceneElement[] = scene.elements;
      setIsDriveSyncing(true);
      try {
        const result: DriveSyncResult = await syncBoardToGoogleDrive(
          activeDriveFileId,
          activeBoard.name,
          elements,
          interactive,
        );
        if (result === "needs-auth") {
          setDriveNeedsAuth(true);
          return;
        }
        setDriveNeedsAuth(false);
        setDriveErrorElements(null);
        setDriveSyncedElements(elements);
        setDrivePending(boardId, false);
      } catch (error: unknown) {
        if (isGoogleDriveCancellation(error)) {
          console.info("[pizarra] Reconexión con Google Drive cancelada:", error);
          return;
        }
        if (isDriveFileMissing(error)) {
          console.info("[pizarra] El archivo de Drive ya no existe; la pizarra queda solo en este equipo.");
          forgetDriveFileId(boardId);
          setDriveLinks(readDriveLinks());
          return;
        }
        console.error("[pizarra] No se pudo sincronizar la pizarra con Google Drive:", error);
        setDriveErrorElements(elements);
      } finally {
        setIsDriveSyncing(false);
      }
    },
    [activeBoard, activeDriveFileId, scene.elements],
  );

  // Sube a Drive los cambios de la pizarra activa si está vinculada a un archivo.
  useEffect(() => {
    if (!isDriveDirty || isDriveSyncing || driveNeedsAuth || hasDriveErrorForScene) {
      return;
    }
    const timeoutId = window.setTimeout(() => {
      void syncActiveBoardToDrive(false);
    }, DRIVE_SYNC_DELAY_MS);
    return () => window.clearTimeout(timeoutId);
  }, [isDriveDirty, isDriveSyncing, driveNeedsAuth, hasDriveErrorForScene, syncActiveBoardToDrive]);

  const handleReconnectDrive = useCallback((): void => {
    void syncActiveBoardToDrive(true);
  }, [syncActiveBoardToDrive]);

  useEffect(() => {
    if (!hasLoadedRef.current) {
      return;
    }
    writePreferences({ backgroundColor, backgroundColorAuto, gridEnabled });
  }, [backgroundColor, backgroundColorAuto, gridEnabled]);

  useEffect(() => {
    const isDarkBackground = isColorDark(effectiveBackgroundColor);
    setStyle((current) => {
      if (isDarkBackground && current.strokeColor === LIGHT_DEFAULT_STROKE) {
        return { ...current, strokeColor: DARK_DEFAULT_STROKE };
      }
      if (!isDarkBackground && current.strokeColor === DARK_DEFAULT_STROKE) {
        return { ...current, strokeColor: LIGHT_DEFAULT_STROKE };
      }
      return current;
    });
  }, [effectiveBackgroundColor]);

  const selectedIdSet = useMemo(() => new Set(scene.selectedIds), [scene.selectedIds]);
  const selectedElements = useMemo(
    () => scene.elements.filter((element) => selectedIdSet.has(element.id)),
    [scene.elements, selectedIdSet],
  );

  const handleElementsChange = useCallback((elements: SceneElement[], recordHistory: boolean) => {
    dispatch({ type: "commit", elements, recordHistory });
  }, []);

  const handleSelectionChange = useCallback((ids: string[]) => {
    dispatch({ type: "setSelection", ids });
  }, []);

  const handleToolChange = useCallback((nextTool: ToolType) => {
    setTool(nextTool);
    if (nextTool !== "selection") {
      dispatch({ type: "setSelection", ids: [] });
    }
  }, []);

  const handleStartTextEdit = useCallback((id: string) => setEditingTextId(id), []);

  const handleCommitTextEdit = useCallback(
    (id: string, text: string) => {
      dispatch({
        type: "commit",
        elements: scene.elements.map((element) =>
          element.id === id && element.type === "text" ? { ...element, text } : element,
        ),
        recordHistory: false,
      });
      setEditingTextId(null);
      setTool("selection");
    },
    [scene.elements],
  );

  const handleCancelTextEdit = useCallback(
    (id: string) => {
      dispatch({ type: "commit", elements: scene.elements.filter((element) => element.id !== id), recordHistory: false });
      dispatch({ type: "setSelection", ids: [] });
      setEditingTextId(null);
      setTool("selection");
    },
    [scene.elements],
  );

  const handleStyleChange = useCallback(
    (nextStyle: ElementStyle) => {
      setStyle(nextStyle);
      if (selectedElements.length > 0) {
        dispatch({
          type: "commit",
          elements: scene.elements.map((element) =>
            selectedIdSet.has(element.id) ? applyStyleToElement(element, nextStyle) : element,
          ),
          recordHistory: true,
        });
      }
    },
    [scene.elements, selectedElements.length, selectedIdSet],
  );

  const handleDeleteSelection = useCallback(() => {
    if (selectedElements.length === 0) {
      return;
    }
    dispatch({
      type: "commit",
      elements: scene.elements.filter((element) => !selectedIdSet.has(element.id)),
      recordHistory: true,
    });
    dispatch({ type: "setSelection", ids: [] });
  }, [scene.elements, selectedElements.length, selectedIdSet]);

  const handleDuplicateSelection = useCallback(() => {
    if (selectedElements.length === 0) {
      return;
    }
    const groupIdMap = new Map<string, string>();
    const duplicates = selectedElements.map((element) => {
      const duplicate = duplicateElement(element);
      if (element.groupId) {
        if (!groupIdMap.has(element.groupId)) {
          groupIdMap.set(element.groupId, generateId());
        }
        duplicate.groupId = groupIdMap.get(element.groupId) ?? null;
      }
      return duplicate;
    });
    dispatch({ type: "commit", elements: [...scene.elements, ...duplicates], recordHistory: true });
    dispatch({ type: "setSelection", ids: duplicates.map((element) => element.id) });
  }, [scene.elements, selectedElements]);

  const handleGroupSelection = useCallback(() => {
    if (selectedElements.length < 2) {
      return;
    }
    dispatch({
      type: "commit",
      elements: groupElements(scene.elements, scene.selectedIds),
      recordHistory: true,
    });
  }, [scene.elements, scene.selectedIds, selectedElements.length]);

  const handleUngroupSelection = useCallback(() => {
    dispatch({
      type: "commit",
      elements: ungroupElements(scene.elements, scene.selectedIds),
      recordHistory: true,
    });
  }, [scene.elements, scene.selectedIds]);

  const isLocked: boolean = selectedElements.length > 0 && selectedElements.every((element) => element.locked);

  const handleToggleLock = useCallback(() => {
    if (selectedElements.length === 0) {
      return;
    }
    dispatch({
      type: "commit",
      elements: setElementsLocked(scene.elements, scene.selectedIds, !isLocked),
      recordHistory: true,
    });
  }, [scene.elements, scene.selectedIds, selectedElements.length, isLocked]);

  const handleAlign = useCallback(
    (edge: AlignEdge) => {
      dispatch({ type: "commit", elements: alignElements(scene.elements, scene.selectedIds, edge), recordHistory: true });
    },
    [scene.elements, scene.selectedIds],
  );

  const handleDistribute = useCallback(
    (axis: "horizontal" | "vertical") => {
      dispatch({
        type: "commit",
        elements: distributeElements(scene.elements, scene.selectedIds, axis),
        recordHistory: true,
      });
    },
    [scene.elements, scene.selectedIds],
  );

  const handleInsertImage = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleInsertCloudIcon = useCallback(
    async (icon: CloudIcon, provider: CloudIconProvider): Promise<void> => {
      try {
        const center = {
          x: (window.innerWidth / 2 - viewport.offsetX) / viewport.zoom,
          y: (window.innerHeight / 2 - viewport.offsetY) / viewport.zoom,
        };
        let element: ImageElement;
        if (provider.recolorable) {
          // Se guarda el SVG original para poder cambiarle el color luego desde "Trazo".
          const rawSvg: string = await fetchCloudIconSvg(icon);
          const src: string = buildRecoloredIconSrc(rawSvg, style.strokeColor);
          element = { ...createImageElement(center, style, src, CLOUD_ICON_SIZE, CLOUD_ICON_SIZE), recolorSvg: rawSvg };
        } else {
          const src: string = await fetchCloudIconAsDataUrl(icon);
          element = createImageElement(center, style, src, CLOUD_ICON_SIZE, CLOUD_ICON_SIZE);
        }
        dispatch({ type: "commit", elements: [...scene.elements, element], recordHistory: true });
        dispatch({ type: "setSelection", ids: [element.id] });
        setTool("selection");
      } catch (error: unknown) {
        window.alert(error instanceof Error ? error.message : "No se pudo insertar el icono.");
      }
    },
    [scene.elements, style, viewport],
  );

  const handleFileSelected = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const file: File | undefined = event.target.files?.[0];
      event.target.value = "";
      if (!file) {
        return;
      }
      const reader = new FileReader();
      reader.onload = (): void => {
        const src = reader.result;
        if (typeof src !== "string") {
          return;
        }
        const image = new Image();
        image.onload = (): void => {
          const scale: number = Math.min(1, MAX_IMAGE_DIMENSION / Math.max(image.naturalWidth, image.naturalHeight));
          const width: number = image.naturalWidth * scale;
          const height: number = image.naturalHeight * scale;
          const center = {
            x: (window.innerWidth / 2 - viewport.offsetX) / viewport.zoom,
            y: (window.innerHeight / 2 - viewport.offsetY) / viewport.zoom,
          };
          const element = createImageElement(center, style, src, width, height);
          dispatch({ type: "commit", elements: [...scene.elements, element], recordHistory: true });
          dispatch({ type: "setSelection", ids: [element.id] });
        };
        image.src = src;
      };
      reader.readAsDataURL(file);
    },
    [scene.elements, style, viewport],
  );

  const handleCopySelection = useCallback(() => {
    if (selectedElements.length > 0) {
      clipboardRef.current = selectedElements.map((element) => ({ ...element }));
    }
  }, [selectedElements]);

  const handlePasteClipboard = useCallback(() => {
    if (clipboardRef.current.length === 0) {
      return;
    }
    const groupIdMap = new Map<string, string>();
    const pasted = clipboardRef.current.map((element) => {
      const duplicate = duplicateElement(element, 24, 24);
      if (element.groupId) {
        if (!groupIdMap.has(element.groupId)) {
          groupIdMap.set(element.groupId, generateId());
        }
        duplicate.groupId = groupIdMap.get(element.groupId) ?? null;
      }
      return duplicate;
    });
    clipboardRef.current = pasted.map((element) => ({ ...element }));
    dispatch({ type: "commit", elements: [...scene.elements, ...pasted], recordHistory: true });
    dispatch({ type: "setSelection", ids: pasted.map((element) => element.id) });
  }, [scene.elements]);

  const handleBringForward = useCallback(() => {
    if (selectedElements.length === 0) {
      return;
    }
    dispatch({ type: "commit", elements: bringToFront(scene.elements, scene.selectedIds), recordHistory: true });
  }, [scene.elements, scene.selectedIds, selectedElements.length]);

  const handleSendBackward = useCallback(() => {
    if (selectedElements.length === 0) {
      return;
    }
    dispatch({ type: "commit", elements: sendToBack(scene.elements, scene.selectedIds), recordHistory: true });
  }, [scene.elements, scene.selectedIds, selectedElements.length]);

  const handleUndo = useCallback(() => dispatch({ type: "undo" }), []);
  const handleRedo = useCallback(() => dispatch({ type: "redo" }), []);

  const handleClearBoard = useCallback(() => {
    if (scene.elements.length === 0) {
      return;
    }
    if (!window.confirm("¿Vaciar toda la pizarra? Esta acción se puede deshacer con Ctrl+Z.")) {
      return;
    }
    dispatch({ type: "clear" });
  }, [scene.elements.length]);

  const handleSaveCurrentAsNew = useCallback(() => {
    const name: string | null = activeBoard
      ? window.prompt(
          `Nombre de la copia nueva.\n"${activeBoard.name}" se queda como está y la copia pasa a ser la pizarra activa:`,
          `${activeBoard.name} (copia)`,
        )
      : window.prompt("Nombre para esta pizarra:", "");
    if (!name) {
      return;
    }
    flushActiveBoard();
    const board: SavedBoard = {
      id: generateId(),
      name,
      elements: scene.elements,
      updatedAt: Date.now(),
    };
    setBoards((current) => {
      const next = [...current, board];
      writeSavedBoards(next);
      return next;
    });
    activateBoard(board.id);
  }, [activeBoard, activateBoard, flushActiveBoard, scene.elements]);

  const handleRenameBoard = useCallback(
    (id: string): void => {
      const board: SavedBoard | undefined = boards.find((candidate) => candidate.id === id);
      if (!board) {
        return;
      }
      const name: string | undefined = window.prompt("Nuevo nombre de la pizarra:", board.name)?.trim();
      if (!name || name === board.name) {
        return;
      }
      setBoards((current) => {
        const next: SavedBoard[] = current.map((candidate) => (candidate.id === id ? { ...candidate, name } : candidate));
        writeSavedBoards(next);
        return next;
      });
      // Si está en Drive, el nombre del archivo se actualiza en la próxima sincronización.
      if (driveFileIds[id]) {
        setDrivePending(id, true);
        if (id === activeBoardId) {
          setDriveSyncedElements(null);
        }
      }
    },
    [boards, driveFileIds, activeBoardId],
  );

  // Al cambiar de cuenta de Drive: los vínculos sin cuenta pasan a la nueva y,
  // si la pizarra activa es de la cuenta anterior, se guarda y se cierra.
  const handleDriveAccountChanged = useCallback(
    (account: GoogleDriveAccount | null): void => {
      if (account) {
        claimDriveLinksForAccount(account.email);
      }
      const links: Record<string, DriveLink> = readDriveLinks();
      setDriveLinks(links);
      setDriveNeedsAuth(false);
      if (activeBoardId && !isBoardVisible(activeBoardId, links, account ? account.email : null)) {
        flushActiveBoard();
        dispatch({ type: "load", elements: [] });
        activateBoard(null);
        setDriveSyncedElements(null);
      }
    },
    [activeBoardId, activateBoard, flushActiveBoard],
  );
  const handleDriveAccountChangedRef = useRef<(account: GoogleDriveAccount | null) => void>(handleDriveAccountChanged);
  useEffect(() => {
    handleDriveAccountChangedRef.current = handleDriveAccountChanged;
  });
  useEffect(
    () =>
      subscribeGoogleDriveAccount((account: GoogleDriveAccount | null) => handleDriveAccountChangedRef.current(account)),
    [],
  );

  const handleSwitchDriveAccount = useCallback(async (): Promise<void> => {
    if (
      driveAccount &&
      !window.confirm(
        `Estás conectado a Google Drive como ${driveAccount.email}.\n\n` +
          "Al cambiar de cuenta, las pizarras de Drive de esta cuenta dejarán de aparecer hasta que vuelvas a conectarla. " +
          "Las pizarras locales se mantienen en el listado.\n\n¿Cambiar de cuenta?",
      )
    ) {
      return;
    }
    flushActiveBoard();
    try {
      await switchGoogleDriveAccount();
    } catch (error: unknown) {
      if (isGoogleDriveCancellation(error)) {
        console.info("[pizarra] Cambio de cuenta de Google Drive cancelado:", error);
        return;
      }
      console.error("[pizarra] No se pudo cambiar de cuenta de Google Drive:", error);
    }
  }, [driveAccount, flushActiveBoard]);

  const handleDisconnectDriveAccount = useCallback(async (): Promise<void> => {
    if (
      !driveAccount ||
      !window.confirm(
        `¿Desconectar Google Drive (${driveAccount.email})?

` +
          "Se retira el permiso de esta app en tu cuenta. Las pizarras de Drive dejarán de aparecer hasta que vuelvas a conectarla; " +
          "las pizarras locales se mantienen.",
      )
    ) {
      return;
    }
    flushActiveBoard();
    await disconnectGoogleDriveAccount();
  }, [driveAccount, flushActiveBoard]);

  const handleNewBoard = useCallback((): void => {
    if (
      !activeBoard &&
      scene.elements.length > 0 &&
      !window.confirm("La pizarra actual no está guardada y se perderá. ¿Empezar una nueva?")
    ) {
      return;
    }
    flushActiveBoard();
    dispatch({ type: "load", elements: [] });
    activateBoard(null);
    setDriveSyncedElements(null);
  }, [activeBoard, activateBoard, flushActiveBoard, scene.elements.length]);

  const handleOpenBoard = useCallback(
    (id: string) => {
      const board = boards.find((candidate) => candidate.id === id);
      if (!board || id === activeBoardId) {
        return;
      }
      flushActiveBoard();
      dispatch({ type: "load", elements: board.elements });
      activateBoard(id);
      setDriveSyncedElements(isDrivePending(id) ? null : board.elements);
    },
    [boards, activeBoardId, activateBoard, flushActiveBoard],
  );

  const handleDeleteBoard = useCallback(
    (id: string) => {
      setBoards((current) => {
        const next = current.filter((board) => board.id !== id);
        writeSavedBoards(next);
        return next;
      });
      // El archivo de Drive no se borra; solo deja de estar vinculado.
      forgetDriveFileId(id);
      setDriveLinks(readDriveLinks());
      if (id === activeBoardId) {
        activateBoard(null);
      }
    },
    [activeBoardId, activateBoard],
  );

  const handleUploadBoardToGoogleDrive = useCallback(
    async (id: string): Promise<void> => {
      const board: SavedBoard | undefined = boards.find((candidate) => candidate.id === id);
      if (!board) {
        return;
      }
      setBoardUploadStates((current) => ({ ...current, [id]: "working" }));
      try {
        const uploaded: DrivePickedFile | null = await uploadBoardToGoogleDrive(
          board.name,
          board.elements,
          board.id,
          chooseDriveFolder,
        );
        setBoardUploadStates((current) => ({ ...current, [id]: uploaded ? "done" : "idle" }));
        if (uploaded) {
          setDriveLinks(readDriveLinks());
          setDriveNeedsAuth(false);
          setDrivePending(id, false);
          if (id === activeBoardId) {
            setDriveSyncedElements(board.elements);
          }
        }
      } catch (error: unknown) {
        if (isGoogleDriveCancellation(error)) {
          console.info("[pizarra] Subida a Google Drive cancelada:", error);
          setBoardUploadStates((current) => ({ ...current, [id]: "idle" }));
          return;
        }
        console.error("[pizarra] No se pudo subir la pizarra a Google Drive:", error);
        setBoardUploadStates((current) => ({ ...current, [id]: "error" }));
      }
    },
    [boards, activeBoardId, chooseDriveFolder],
  );

  const handleUploadCurrentToGoogleDrive = useCallback(async (): Promise<void> => {
    if (scene.elements.length === 0) {
      console.info("[pizarra] La pizarra está vacía; no hay nada que subir.");
      return;
    }
    const elements: readonly SceneElement[] = scene.elements;
    const name: string | null = activeBoard
      ? activeBoard.name
      : window.prompt("Nombre de la pizarra (se guarda en Mis pizarras y en Google Drive):", "pizarra");
    if (!name) {
      return;
    }
    const boardId: string = activeBoard ? activeBoard.id : generateId();
    try {
      const uploaded: DrivePickedFile | null = await uploadBoardToGoogleDrive(name, elements, boardId, chooseDriveFolder);
      if (!uploaded) {
        return;
      }
      console.info(`[pizarra] Pizarra subida a Google Drive: ${buildBoardFileName(name)}`);
      if (!activeBoard) {
        const board: SavedBoard = { id: boardId, name, elements, updatedAt: Date.now() };
        setBoards((current) => {
          const next: SavedBoard[] = [...current, board];
          writeSavedBoards(next);
          return next;
        });
        activateBoard(boardId);
      }
      setDriveLinks(readDriveLinks());
      setDriveNeedsAuth(false);
      setDrivePending(boardId, false);
      setDriveSyncedElements(elements);
    } catch (error: unknown) {
      if (isGoogleDriveCancellation(error)) {
        console.info("[pizarra] Subida a Google Drive cancelada:", error);
        return;
      }
      console.error("[pizarra] No se pudo subir la pizarra a Google Drive:", error);
    }
  }, [activeBoard, activateBoard, scene.elements, chooseDriveFolder]);

  const handleExportPng = useCallback(async () => {
    const blob = await exportSceneToPngBlob(scene.elements, effectiveBackgroundColor);
    if (blob) {
      downloadPngBlob(blob);
    }
  }, [scene.elements, effectiveBackgroundColor]);

  const handleExportSvg = useCallback(async () => {
    const markup = await buildSvgMarkup(scene.elements, effectiveBackgroundColor);
    if (markup) {
      downloadSvgMarkup(markup);
    }
  }, [scene.elements, effectiveBackgroundColor]);

  const handleExportJson = useCallback(() => {
    downloadTextFile(JSON.stringify(scene.elements, null, 2), "pizarra.json");
  }, [scene.elements]);

  const handleImportJsonClick = useCallback(() => {
    jsonInputRef.current?.click();
  }, []);

  const handleJsonFileSelected = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const file: File | undefined = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    const reader = new FileReader();
    reader.onload = (): void => {
      try {
        const parsed: unknown = JSON.parse(String(reader.result));
        if (Array.isArray(parsed)) {
          flushActiveBoard();
          dispatch({ type: "load", elements: parsed as SceneElement[] });
          activateBoard(null);
        }
      } catch {
        window.alert("El archivo no contiene una pizarra válida.");
      }
    };
    reader.readAsText(file);
  }, [activateBoard, flushActiveBoard]);

  const handleImportFromGoogleDrive = useCallback(async (): Promise<void> => {
    try {
      const imported: ImportedBoard | null = await importBoardFromGoogleDrive();
      if (!imported) {
        return;
      }
      // Si ese archivo ya estaba vinculado a una pizarra local, se reutiliza en vez de duplicarla.
      const linkedId: string | undefined = findBoardIdByDriveFileId(imported.fileId);
      const boardId: string =
        linkedId && boards.some((board) => board.id === linkedId) ? linkedId : generateId();
      const board: SavedBoard = {
        id: boardId,
        name: imported.name,
        elements: imported.elements,
        updatedAt: Date.now(),
      };
      flushActiveBoard();
      setBoards((current) => {
        const next: SavedBoard[] = current.some((candidate) => candidate.id === boardId)
          ? current.map((candidate) => (candidate.id === boardId ? board : candidate))
          : [...current, board];
        writeSavedBoards(next);
        return next;
      });
      rememberDriveFileId(boardId, imported.fileId);
      setDrivePending(boardId, false);
      setDriveLinks(readDriveLinks());
      dispatch({ type: "load", elements: imported.elements });
      activateBoard(boardId);
      setDriveSyncedElements(imported.elements);
      setDriveNeedsAuth(false);
    } catch (error: unknown) {
      if (isGoogleDriveCancellation(error)) {
        console.info("[pizarra] Importación desde Google Drive cancelada:", error);
        return;
      }
      console.error("[pizarra] No se pudo importar la pizarra desde Google Drive:", error);
    }
  }, [boards, activateBoard, flushActiveBoard]);

  const handleFitToContent = useCallback(() => {
    const targetElements = selectedElements.length > 0 ? selectedElements : scene.elements;
    const bounds = computeSceneBounds(targetElements);
    if (!bounds) {
      return;
    }
    const width: number = bounds.maxX - bounds.minX;
    const height: number = bounds.maxY - bounds.minY;
    if (width <= 0 || height <= 0) {
      return;
    }
    const zoom: number = Math.min(
      MAX_ZOOM,
      Math.max(
        MIN_ZOOM,
        Math.min(
          (window.innerWidth - FIT_PADDING * 2) / width,
          (window.innerHeight - FIT_PADDING * 2) / height,
        ),
      ),
    );
    const centerX: number = (bounds.minX + bounds.maxX) / 2;
    const centerY: number = (bounds.minY + bounds.maxY) / 2;
    setViewport({
      zoom,
      offsetX: window.innerWidth / 2 - centerX * zoom,
      offsetY: window.innerHeight / 2 - centerY * zoom,
    });
  }, [scene.elements, selectedElements]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      const target = event.target as HTMLElement | null;
      if (target && (target.tagName === "TEXTAREA" || target.tagName === "INPUT")) {
        return;
      }

      const isModifierPressed: boolean = event.ctrlKey || event.metaKey;

      if (isModifierPressed && event.key.toLowerCase() === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "y") {
        event.preventDefault();
        handleRedo();
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "d") {
        event.preventDefault();
        handleDuplicateSelection();
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "g") {
        event.preventDefault();
        if (event.shiftKey) {
          handleUngroupSelection();
        } else {
          handleGroupSelection();
        }
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "c") {
        handleCopySelection();
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "x") {
        event.preventDefault();
        handleCopySelection();
        handleDeleteSelection();
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "v") {
        handlePasteClipboard();
        return;
      }
      if (isModifierPressed && event.key.toLowerCase() === "a") {
        event.preventDefault();
        handleSelectionChange(scene.elements.filter((element) => !element.locked).map((element) => element.id));
        return;
      }
      if (event.shiftKey && event.key === "1") {
        event.preventDefault();
        handleFitToContent();
        return;
      }
      if (event.key === "Delete" || event.key === "Backspace") {
        handleDeleteSelection();
        return;
      }
      if (event.key === "Escape") {
        handleSelectionChange([]);
        return;
      }
      if (event.key.startsWith("Arrow") && selectedElements.length > 0) {
        event.preventDefault();
        const step: number = event.shiftKey ? NUDGE_STEP_LARGE : NUDGE_STEP;
        const dx: number = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
        const dy: number = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
        dispatch({
          type: "commit",
          elements: scene.elements.map((element) =>
            selectedIdSet.has(element.id) && !element.locked ? moveElement(element, dx, dy) : element,
          ),
          recordHistory: true,
        });
        return;
      }

      const shortcutTool: ToolType | undefined = TOOL_SHORTCUTS[event.key.toLowerCase()];
      if (shortcutTool && !isModifierPressed) {
        handleToolChange(shortcutTool);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleDuplicateSelection,
    handleGroupSelection,
    handleUngroupSelection,
    handleDeleteSelection,
    handleSelectionChange,
    handleToolChange,
    handleCopySelection,
    handlePasteClipboard,
    handleFitToContent,
    scene.elements,
    selectedElements.length,
    selectedIdSet,
  ]);

  const hasTextSelectionOrTool: boolean = tool === "text" || selectedElements.some((element) => element.type === "text");
  const showFillControls: boolean =
    tool !== "text" &&
    tool !== "freehand" &&
    (selectedElements.length === 0
      ? tool === "rectangle" || tool === "ellipse"
      : selectedElements.some((element) => element.type === "rectangle" || element.type === "ellipse"));
  const canGroup: boolean = selectedElements.length >= 2;
  const canUngroup: boolean = selectedElements.some((element) => element.groupId !== null);
  const showStylePanel: boolean =
    !isTopMenuOpen && ((tool !== "selection" && tool !== "eraser") || selectedElements.length > 0);
  const showRoundness: boolean =
    tool === "rectangle" || selectedElements.some((element) => element.type === "rectangle");
  const canAlign: boolean = selectedElements.length >= 2;
  const canDistribute: boolean = selectedElements.length >= 3;

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-100 dark:bg-zinc-950">
      <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleFileSelected} />
      <input ref={jsonInputRef} type="file" accept="application/json" className="hidden" onChange={handleJsonFileSelected} />
      <Canvas
        elements={scene.elements}
        selectedIds={selectedIdSet}
        tool={tool}
        style={style}
        viewport={viewport}
        backgroundColor={effectiveBackgroundColor}
        gridEnabled={gridEnabled}
        editingTextId={editingTextId}
        onViewportChange={setViewport}
        onElementsChange={handleElementsChange}
        onSelectionChange={handleSelectionChange}
        onToolChange={handleToolChange}
        onStartTextEdit={handleStartTextEdit}
        onCommitTextEdit={handleCommitTextEdit}
        onCancelTextEdit={handleCancelTextEdit}
      />

      <div className="pointer-events-none absolute left-3 top-3 z-10">
        <TopMenu
          boards={visibleBoards}
          hiddenBoardCount={hiddenBoardCount}
          driveAccountEmail={driveAccountEmail}
          onSwitchDriveAccount={() => void handleSwitchDriveAccount()}
          onDisconnectDriveAccount={() => void handleDisconnectDriveAccount()}
          activeBoardId={activeBoard ? activeBoard.id : null}
          driveFileIds={driveFileIds}
          boardUploadStates={boardUploadStates}
          onUploadBoardToGoogleDrive={handleUploadBoardToGoogleDrive}
          onUploadCurrentToGoogleDrive={handleUploadCurrentToGoogleDrive}
          onSaveCurrentAsNew={handleSaveCurrentAsNew}
          onOpenBoard={handleOpenBoard}
          onDeleteBoard={handleDeleteBoard}
          onClearBoard={handleClearBoard}
          onNewBoard={handleNewBoard}
          onRenameBoard={handleRenameBoard}
          onExportPng={handleExportPng}
          onExportSvg={handleExportSvg}
          onExportJson={handleExportJson}
          onImportJson={handleImportJsonClick}
          onImportFromGoogleDrive={handleImportFromGoogleDrive}
          gridEnabled={gridEnabled}
          onToggleGrid={() => setGridEnabled((enabled) => !enabled)}
          effectiveBackgroundColor={effectiveBackgroundColor}
          customBackgroundColor={backgroundColor}
          backgroundColorAuto={backgroundColorAuto}
          onSelectAutoBackground={() => setBackgroundColorAuto(true)}
          onSelectBackgroundColor={(color) => {
            setBackgroundColorAuto(false);
            setBackgroundColor(color);
          }}
          onMenuOpenChange={setIsTopMenuOpen}
        />
      </div>

      {/* Estado de guardado en la esquina inferior izquierda, libre de las barras superiores. */}
      <div className="pointer-events-none absolute bottom-3 left-3 z-10">
        <BoardStatus
          boardName={activeBoard ? activeBoard.name : null}
          localStatus={localSaveStatus}
          driveStatus={driveSyncStatus}
          onSaveBoard={handleSaveCurrentAsNew}
          onRenameBoard={() => {
            if (activeBoard) {
              handleRenameBoard(activeBoard.id);
            }
          }}
          onReconnectDrive={handleReconnectDrive}
        />
      </div>

      <div className="pointer-events-none absolute left-1/2 top-3 z-10 -translate-x-1/2">
        <Toolbar
          tool={tool}
          onToolChange={handleToolChange}
          onInsertImage={handleInsertImage}
          isCloudIconsOpen={isCloudIconsOpen}
          onToggleCloudIcons={() => setIsCloudIconsOpen((open) => !open)}
          canUndo={scene.history.past.length > 0}
          canRedo={scene.history.future.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
        />
      </div>

      {showStylePanel && (
        <div className="pointer-events-none absolute left-3 top-16 z-10">
          <StylePanel
            style={style}
            onStyleChange={handleStyleChange}
            showFillControls={showFillControls}
            showFontSize={hasTextSelectionOrTool}
            showRoundness={showRoundness}
            hasSelection={selectedElements.length > 0}
            selectionCount={selectedElements.length}
            canGroup={canGroup}
            canUngroup={canUngroup}
            canAlign={canAlign}
            canDistribute={canDistribute}
            isLocked={isLocked}
            onDuplicate={handleDuplicateSelection}
            onDelete={handleDeleteSelection}
            onGroup={handleGroupSelection}
            onUngroup={handleUngroupSelection}
            onBringForward={handleBringForward}
            onSendBackward={handleSendBackward}
            onToggleLock={handleToggleLock}
            onAlign={handleAlign}
            onDistribute={handleDistribute}
          />
        </div>
      )}

      {isCloudIconsOpen && (
        <div className="pointer-events-none absolute right-3 top-3 z-10">
          <CloudIconsPanel onInsertIcon={handleInsertCloudIcon} onClose={() => setIsCloudIconsOpen(false)} />
        </div>
      )}

      <div className="pointer-events-none absolute bottom-3 right-3 z-10">
        <ZoomControl
          zoom={viewport.zoom}
          onZoomIn={() => setViewport((v) => ({ ...v, zoom: Math.min(MAX_ZOOM, v.zoom * 1.2) }))}
          onZoomOut={() => setViewport((v) => ({ ...v, zoom: Math.max(MIN_ZOOM, v.zoom / 1.2) }))}
          onResetZoom={() => setViewport(DEFAULT_VIEWPORT)}
          onFitToContent={handleFitToContent}
        />
      </div>

      {driveFolderDialog}
    </div>
  );
}
