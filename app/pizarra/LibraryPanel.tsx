"use client";

import { CloseIcon, CloudUploadIcon, TrashIcon } from "./Icons";
import { sortByUpdatedAtDesc } from "./lib/storage";
import type { SavedBoard } from "./lib/storage";

export type CloudUploadState = "idle" | "working" | "done" | "error";

interface LibraryPanelProps {
  boards: readonly SavedBoard[];
  uploadStates: Readonly<Record<string, CloudUploadState>>;
  onUploadToGoogleDrive: (id: string) => void;
  onSaveCurrentAsNew: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

function formatUpdatedAt(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const UPLOAD_TITLES: Record<CloudUploadState, string> = {
  idle: "Subir a Google Drive",
  working: "Subiendo a Google Drive...",
  done: "Subida a Google Drive",
  error: "Error al subir; reintentar",
};

const UPLOAD_COLORS: Record<CloudUploadState, string> = {
  idle: "text-zinc-500 hover:bg-sky-50 hover:text-sky-600 dark:text-zinc-400 dark:hover:bg-sky-950/40 dark:hover:text-sky-400",
  working: "animate-pulse text-sky-600 dark:text-sky-400",
  done: "text-emerald-600 dark:text-emerald-400",
  error: "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40",
};

export function LibraryPanel({
  boards,
  uploadStates,
  onUploadToGoogleDrive,
  onSaveCurrentAsNew,
  onOpen,
  onDelete,
  onClose,
}: LibraryPanelProps): React.JSX.Element {
  const sorted = sortByUpdatedAtDesc(boards);

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className="pointer-events-auto flex w-80 flex-col gap-2 rounded-xl border border-black/[.08] bg-white p-3 text-sm shadow-lg dark:border-white/[.145] dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Mis pizarras</span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onSaveCurrentAsNew}
            className="rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            Guardar como...
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="rounded-md p-1 text-zinc-500 hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.08]"
          >
            <CloseIcon />
          </button>
        </div>
      </div>

      <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
        {sorted.length === 0 && (
          <p className="py-2 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Todavía no has guardado ninguna pizarra.
          </p>
        )}
        {sorted.map((board) => (
          <div
            key={board.id}
            className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-black/[.04] dark:hover:bg-white/[.06]"
          >
            <button
              type="button"
              onClick={() => onOpen(board.id)}
              className="flex min-w-0 flex-1 flex-col items-start text-left"
            >
              <span className="w-full truncate text-sm text-zinc-900 dark:text-zinc-100">{board.name}</span>
              <span className="text-xs text-zinc-500 dark:text-zinc-400">{formatUpdatedAt(board.updatedAt)}</span>
            </button>
            <button
              type="button"
              onClick={() => onUploadToGoogleDrive(board.id)}
              disabled={(uploadStates[board.id] ?? "idle") === "working"}
              title={UPLOAD_TITLES[uploadStates[board.id] ?? "idle"]}
              aria-label={`${UPLOAD_TITLES[uploadStates[board.id] ?? "idle"]}: ${board.name}`}
              className={`shrink-0 rounded-md p-1 transition-colors ${UPLOAD_COLORS[uploadStates[board.id] ?? "idle"]}`}
            >
              <CloudUploadIcon />
            </button>
            <button
              type="button"
              onClick={() => onDelete(board.id)}
              aria-label={`Eliminar ${board.name}`}
              className="shrink-0 rounded-md p-1 text-zinc-500 transition-colors hover:bg-red-50 hover:text-red-600 dark:text-zinc-400 dark:hover:bg-red-950/40 dark:hover:text-red-400"
            >
              <TrashIcon />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
