"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { BackgroundColorButton } from "./BackgroundColorButton";
import { ChevronDownIcon, GridIcon, LibraryIcon, TrashIcon } from "./Icons";
import { FileMenu } from "./FileMenu";
import { LibraryPanel } from "./LibraryPanel";
import type { CloudUploadState } from "./LibraryPanel";
import { useDismissOnOutsideClick } from "./lib/useDismissOnOutsideClick";
import type { SavedBoard } from "./lib/storage";

interface TopMenuProps {
  /** Pizarras visibles: locales y las de Drive de la cuenta conectada. */
  boards: readonly SavedBoard[];
  /** Pizarras de Drive de otras cuentas, ocultas. */
  hiddenBoardCount: number;
  driveAccountEmail: string | null;
  onSwitchDriveAccount: () => void;
  onDisconnectDriveAccount: () => void;
  activeBoardId: string | null;
  driveFileIds: Readonly<Record<string, string>>;
  boardUploadStates: Readonly<Record<string, CloudUploadState>>;
  onUploadBoardToGoogleDrive: (id: string) => void;
  onUploadCurrentToGoogleDrive: () => void;
  onSaveCurrentAsNew: () => void;
  onOpenBoard: (id: string) => void;
  onDeleteBoard: (id: string) => void;
  onClearBoard: () => void;
  onNewBoard: () => void;
  onRenameBoard: (id: string) => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
  onImportJson: () => void;
  onImportFromGoogleDrive: () => void;
  gridEnabled: boolean;
  onToggleGrid: () => void;
  effectiveBackgroundColor: string;
  customBackgroundColor: string;
  backgroundColorAuto: boolean;
  onSelectAutoBackground: () => void;
  onSelectBackgroundColor: (color: string) => void;
  /** Avisa cuando se abre o se cierra cualquiera de los menús desplegables. */
  onMenuOpenChange: (open: boolean) => void;
}

export function TopMenu({
  boards,
  hiddenBoardCount,
  driveAccountEmail,
  onSwitchDriveAccount,
  onDisconnectDriveAccount,
  activeBoardId,
  driveFileIds,
  boardUploadStates,
  onUploadBoardToGoogleDrive,
  onUploadCurrentToGoogleDrive,
  onSaveCurrentAsNew,
  onOpenBoard,
  onDeleteBoard,
  onClearBoard,
  onNewBoard,
  onRenameBoard,
  onExportPng,
  onExportSvg,
  onExportJson,
  onImportJson,
  onImportFromGoogleDrive,
  gridEnabled,
  onToggleGrid,
  effectiveBackgroundColor,
  customBackgroundColor,
  backgroundColorAuto,
  onSelectAutoBackground,
  onSelectBackgroundColor,
  onMenuOpenChange,
}: TopMenuProps): React.JSX.Element {
  const [isLibraryOpen, setIsLibraryOpen] = useState<boolean>(false);
  const [isExportOpen, setIsExportOpen] = useState<boolean>(false);
  const libraryRef = useRef<HTMLDivElement>(null);
  const exportRef = useRef<HTMLDivElement>(null);
  const closeLibrary = useCallback((): void => setIsLibraryOpen(false), []);
  const closeExport = useCallback((): void => setIsExportOpen(false), []);
  useDismissOnOutsideClick(libraryRef, isLibraryOpen, closeLibrary);
  useDismissOnOutsideClick(exportRef, isExportOpen, closeExport);
  const [isBackgroundOpen, setIsBackgroundOpen] = useState<boolean>(false);
  const isAnyMenuOpen: boolean = isLibraryOpen || isExportOpen || isBackgroundOpen;

  useEffect(() => {
    onMenuOpenChange(isAnyMenuOpen);
  }, [isAnyMenuOpen, onMenuOpenChange]);

  return (
    <div className="pointer-events-auto flex items-start gap-2">
      <div ref={libraryRef} className="relative">
        <button
          type="button"
          title="Abrir y guardar pizarras"
          aria-expanded={isLibraryOpen}
          onClick={() => {
            setIsLibraryOpen((open) => !open);
            setIsExportOpen(false);
          }}
          className="flex h-10 items-center gap-1.5 rounded-xl border border-black/[.08] bg-white pl-2.5 pr-2 text-sm font-medium text-zinc-700 shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[.08]"
        >
          <LibraryIcon />
          <span>Mis pizarras</span>
          {boards.length > 0 && (
            <span className="rounded-full bg-zinc-100 px-1.5 text-[11px] font-medium leading-5 text-zinc-600 dark:bg-white/[.08] dark:text-zinc-300">
              {boards.length}
            </span>
          )}
          <span className={`text-zinc-400 transition-transform ${isLibraryOpen ? "rotate-180" : ""}`}>
            <ChevronDownIcon />
          </span>
        </button>
        {isLibraryOpen && (
          <div className="absolute left-0 top-full mt-2">
            <LibraryPanel
              boards={boards}
              canvasBackgroundColor={effectiveBackgroundColor}
              activeBoardId={activeBoardId}
              driveFileIds={driveFileIds}
              hiddenBoardCount={hiddenBoardCount}
              driveAccountEmail={driveAccountEmail}
              uploadStates={boardUploadStates}
              onUploadToGoogleDrive={onUploadBoardToGoogleDrive}
              onSaveCurrentAsNew={onSaveCurrentAsNew}
              onNewBoard={() => {
                onNewBoard();
                setIsLibraryOpen(false);
              }}
              onOpen={(id) => {
                onOpenBoard(id);
                setIsLibraryOpen(false);
              }}
              onDelete={onDeleteBoard}
              onRename={onRenameBoard}
              onClose={() => setIsLibraryOpen(false)}
            />
          </div>
        )}
      </div>

      <div ref={exportRef} className="relative">
        <FileMenu
          isOpen={isExportOpen}
          onToggle={() => {
            setIsExportOpen((open) => !open);
            setIsLibraryOpen(false);
          }}
          onClose={closeExport}
          onUploadToGoogleDrive={onUploadCurrentToGoogleDrive}
          onImportFromGoogleDrive={onImportFromGoogleDrive}
          onNewBoard={onNewBoard}
          driveAccountEmail={driveAccountEmail}
          onSwitchDriveAccount={onSwitchDriveAccount}
          onDisconnectDriveAccount={onDisconnectDriveAccount}
          onImportJson={onImportJson}
          onExportPng={onExportPng}
          onExportSvg={onExportSvg}
          onExportJson={onExportJson}
        />
      </div>

      <BackgroundColorButton
        effectiveColor={effectiveBackgroundColor}
        customColor={customBackgroundColor}
        isAuto={backgroundColorAuto}
        onSelectAuto={onSelectAutoBackground}
        onSelectColor={onSelectBackgroundColor}
        onOpenChange={setIsBackgroundOpen}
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
