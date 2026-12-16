"use client";

import { useCallback, useRef, useState } from "react";
import { BackgroundColorButton } from "./BackgroundColorButton";
import { CloudUploadIcon, DownloadIcon, FolderOpenIcon, GridIcon, LibraryIcon, TrashIcon } from "./Icons";
import { LibraryPanel } from "./LibraryPanel";
import type { CloudUploadState } from "./LibraryPanel";
import { useDismissOnOutsideClick } from "./lib/useDismissOnOutsideClick";
import type { SavedBoard } from "./lib/storage";

interface TopMenuProps {
  boards: readonly SavedBoard[];
  boardUploadStates: Readonly<Record<string, CloudUploadState>>;
  onUploadBoardToGoogleDrive: (id: string) => void;
  onUploadCurrentToGoogleDrive: () => void;
  onSaveCurrentAsNew: () => void;
  onOpenBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onClearBoard: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  gridEnabled: boolean;
  onToggleGrid: () => void;
  effectiveBackgroundColor: string;
  customBackgroundColor: string;
  backgroundColorAuto: boolean;
  onSelectAutoBackground: () => void;
  onSelectBackgroundColor: (color: string) => void;
}

export function TopMenu({
  boards,
  boardUploadStates,
  onUploadBoardToGoogleDrive,
  onUploadCurrentToGoogleDrive,
  onSaveCurrentAsNew,
  onOpenBoard,
  onDeleteBoard,
  onClearBoard,
  onExportPng,
  onExportSvg,
  onExportJson,
  onImportJson,
  gridEnabled,
  onToggleGrid,
  effectiveBackgroundColor,
  customBackgroundColor,
  backgroundColorAuto,
  onSelectAutoBackground,
  onSelectBackgroundColor,
}: TopMenuProps): React.JSX.Element {
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const libraryRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const closeLibrary = useCallback((): void => setIsLibraryOpen(false), []);
  const closeExport = useCallback((): void => setIsExportOpen(false), []);
  useDismissOnOutsideClick(libraryRef, isLibraryOpen, closeLibrary);
  useDismissOnOutsideClick(exportRef, isExportOpen, closeExport);

  return (
    <div className="pointer-events-auto flex items-start gap-2">
      <div ref={libraryRef} className="relative">
        <button
          type="button"
          title="Mis pizarras"
          onClick={() => {
            setIsLibraryOpen((open) => !open);
            setIsExportOpen(false);
          }}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[.08] bg-white text-zinc-600 shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[.08]"
        >
          <LibraryIcon />
        </button>
        {isLibraryOpen && (
          <div className="absolute left-0 top-full mt-2">
            <LibraryPanel
              boards={boards}
              uploadStates={boardUploadStates}
              onUploadToGoogleDrive={onUploadBoardToGoogleDrive}
              onSaveCurrentAsNew={onSaveCurrentAsNew}
              onOpen={(id) => {
                onOpenBoard(id);
                setIsLibraryOpen(false);
              }}
              onDelete={onDeleteBoard}
              onClose={() => setIsLibraryOpen(false)}
            />
          </div>
        )}
      </div>

      <div ref={exportRef} className="relative">
        <button
          type="button"
          title="Exportar / Importar"
          onClick={() => {
            setIsExportOpen((open) => !open);
            setIsLibraryOpen(false);
          }}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[.08] bg-white text-zinc-600 shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[.08]"
        >
          <DownloadIcon />
        </button>
        {isExportOpen && (
          <div className="absolute left-0 top-full mt-2 flex w-44 flex-col gap-1 rounded-xl border border-black/[.08] bg-white p-1.5 text-sm shadow-lg dark:border-white/[.145] dark:bg-zinc-900">
            <button
              type="button"
              onClick={() => {
                onExportPng();
                setIsExportOpen(false);
              }}
              className="rounded-lg px-2 py-1.5 text-left text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
            >
              Exportar como PNG
            </button>
            <button
              type="button"
              onClick={() => {
                onExportSvg();
                setIsExportOpen(false);
              }}
              className="rounded-lg px-2 py-1.5 text-left text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
            >
              Exportar como SVG
            </button>
            <button
              type="button"
              onClick={() => {
                onExportJson();
                setIsExportOpen(false);
              }}
              className="rounded-lg px-2 py-1.5 text-left text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
            >
              Exportar como JSON
            </button>
            <button
              type="button"
              onClick={() => {
                onUploadCurrentToGoogleDrive();
                setIsExportOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
            >
              <CloudUploadIcon /> Subir a Google Drive
            </button>
            <div className="my-1 h-px bg-black/[.08] dark:bg-white/[.145]" />
            <button
              type="button"
              onClick={() => {
                onImportJson();
                setIsExportOpen(false);
              }}
              className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
            >
              <FolderOpenIcon /> Importar JSON
            </button>
          </div>
        )}
      </div>

      <BackgroundColorButton
        effectiveColor={effectiveBackgroundColor}
        customColor={customBackgroundColor}
        isAuto={backgroundColorAuto}
        onSelectAuto={onSelectAutoBackground}
        onSelectColor={onSelectBackgroundColor}
      />

      <button
        type="button"
        title="Mostrar cuadrícula"
        aria-pressed={gridEnabled}
        onClick={onToggleGrid}
        className={`flex h-10 w-10 items-center justify-center rounded-xl border shadow-lg transition-colors ${
          gridEnabled
            ? "border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
            : "border-black/[.08] bg-white text-zinc-600 hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[.08]"
        }`}
      >
        <GridIcon />
      </button>

      <button
        type="button"
        title="Vaciar pizarra"
        onClick={onClearBoard}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[.08] bg-white text-zinc-600 shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <TrashIcon />
      </button>
    </div>
  );
}
