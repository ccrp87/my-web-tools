"use client";

import { useMemo, useState } from "react";
import {
  CloseIcon,
  CloudUploadIcon,
  GoogleDriveLogoIcon,
  HardDriveIcon,
  LibraryIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  TrashIcon,
} from "./Icons";
import { formatRelativeTime } from "./lib/relativeTime";
import { sortByUpdatedAtDesc } from "./lib/storage";
import type { SavedBoard } from "./lib/storage";
import { useBoardThumbnail } from "./lib/useBoardThumbnail";

export type CloudUploadState = "idle" | "working" | "done" | "error";

interface LibraryPanelProps {
  boards: readonly SavedBoard[];
  /** Fondo actual del lienzo: las miniaturas se dibujan sobre él. */
  canvasBackgroundColor: string;
  activeBoardId: string | null;
  driveFileIds: Readonly<Record<string, string>>;
  /** Pizarras de Drive de otras cuentas que no se muestran. */
  hiddenBoardCount: number;
  driveAccountEmail: string | null;
  uploadStates: Readonly<Record<string, CloudUploadState>>;
  onUploadToGoogleDrive: (id: string) => void;
  onSaveCurrentAsNew: () => void;
  onNewBoard: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string) => void;
  onClose: () => void;
}

interface BoardCardProps {
  board: SavedBoard;
  canvasBackgroundColor: string;
  isActive: boolean;
  isLinkedToDrive: boolean;
  uploadState: CloudUploadState;
  onUploadToGoogleDrive: (id: string) => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
  onRename: (id: string) => void;
}

/** A partir de cuántas pizarras se muestra el buscador. */
const SEARCH_THRESHOLD: number = 4;

const UPLOAD_TITLES: Record<CloudUploadState, string> = {
  idle: "Subir a Google Drive",
  working: "Subiendo a Google Drive...",
  done: "Subida a Google Drive",
  error: "Error al subir; reintentar",
};

const UPLOAD_COLORS: Record<CloudUploadState, string> = {
  idle: "text-zinc-600 hover:text-sky-600 dark:text-zinc-300 dark:hover:text-sky-400",
  working: "animate-pulse text-sky-600 dark:text-sky-400",
  done: "text-emerald-600 dark:text-emerald-400",
  error: "text-red-600 dark:text-red-400",
};

const CARD_ACTION: string =
  "flex h-7 w-7 items-center justify-center rounded-md bg-white/90 shadow-sm ring-1 ring-black/[.06] backdrop-blur transition-colors dark:bg-zinc-900/90 dark:ring-white/[.1]";

function normalize(value: string): string {
  return value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

interface BoardThumbnailProps {
  board: SavedBoard;
  backgroundColor: string;
}

function BoardThumbnail({ board, backgroundColor }: BoardThumbnailProps): React.JSX.Element {
  const thumbnail: string | null | undefined = useBoardThumbnail(board, backgroundColor);
  if (thumbnail === undefined) {
    return <div className="h-full w-full animate-pulse bg-zinc-100 dark:bg-zinc-800" />;
  }
  if (thumbnail === null) {
    return (
      <div className="flex h-full w-full items-center justify-center text-xs text-zinc-400 dark:text-zinc-500">
        Vacía
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element -- data URL generada en el navegador.
  return <img src={thumbnail} alt="" className="h-full w-full object-contain p-1.5" />;
}

function BoardCard({
  board,
  canvasBackgroundColor,
  isActive,
  isLinkedToDrive,
  uploadState,
  onUploadToGoogleDrive,
  onOpen,
  onDelete,
  onRename,
}: BoardCardProps): React.JSX.Element {
  const showActionsAlways: boolean = uploadState !== "idle";

  return (
    <div
      className={`group relative flex flex-col overflow-hidden rounded-lg border bg-white transition-shadow hover:shadow-md focus-within:shadow-md dark:bg-zinc-900 ${
        isActive
          ? "border-violet-500 ring-2 ring-violet-500/30 dark:border-violet-400"
          : "border-black/[.08] dark:border-white/[.1]"
      }`}
    >
      <button
        type="button"
        onClick={() => onOpen(board.id)}
        className="flex flex-col text-left"
        title={isActive ? `${board.name} (activa; los cambios se guardan aquí)` : `Abrir ${board.name}`}
        aria-current={isActive ? "true" : undefined}
      >
        <span
          className="relative block aspect-[4/3] w-full overflow-hidden border-b border-black/[.06] dark:border-white/[.08]"
          style={{ backgroundColor: canvasBackgroundColor }}
        >
          <BoardThumbnail board={board} backgroundColor={canvasBackgroundColor} />
          {isActive && (
            <span className="absolute left-1.5 top-1.5 rounded-md bg-violet-600 px-1.5 py-0.5 text-[10px] font-semibold text-white shadow-sm">
              Activa
            </span>
          )}
          {isLinkedToDrive ? (
            <span
              title="En Google Drive; se sincroniza sola"
              aria-label="En Google Drive"
              className="absolute bottom-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-white shadow-sm ring-1 ring-black/[.08]"
            >
              <GoogleDriveLogoIcon />
            </span>
          ) : (
            <span
              title="Local: guardada solo en este navegador"
              aria-label="Local"
              className="absolute bottom-1.5 left-1.5 flex h-6 w-6 items-center justify-center rounded-md bg-white text-zinc-600 shadow-sm ring-1 ring-black/[.08] dark:bg-zinc-800 dark:text-zinc-300 dark:ring-white/[.12]"
            >
              <HardDriveIcon />
            </span>
          )}
        </span>
        <span className="flex flex-col px-2 py-1.5">
          <span className="truncate text-sm font-medium text-zinc-800 dark:text-zinc-100">{board.name}</span>
          <span className="flex items-center gap-1 text-[11px] text-zinc-500 dark:text-zinc-400">
            {formatRelativeTime(board.updatedAt)}
          </span>
        </span>
      </button>

      <div
        className={`absolute right-1.5 top-1.5 flex gap-1 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 ${
          showActionsAlways ? "opacity-100" : "opacity-0"
        }`}
      >
        <button
          type="button"
          onClick={() => onUploadToGoogleDrive(board.id)}
          disabled={uploadState === "working"}
          title={UPLOAD_TITLES[uploadState]}
          aria-label={`${UPLOAD_TITLES[uploadState]}: ${board.name}`}
          className={`${CARD_ACTION} ${UPLOAD_COLORS[uploadState]}`}
        >
          <CloudUploadIcon />
        </button>
        <button
          type="button"
          onClick={() => onRename(board.id)}
          title="Renombrar"
          aria-label={`Renombrar ${board.name}`}
          className={`${CARD_ACTION} text-zinc-600 hover:text-violet-600 dark:text-zinc-300 dark:hover:text-violet-400`}
        >
          <PencilIcon />
        </button>
        <button
          type="button"
          onClick={() => onDelete(board.id)}
          title="Eliminar"
          aria-label={`Eliminar ${board.name}`}
          className={`${CARD_ACTION} text-zinc-600 hover:text-red-600 dark:text-zinc-300 dark:hover:text-red-400`}
        >
          <TrashIcon />
        </button>
      </div>
    </div>
  );
}

export function LibraryPanel({
  boards,
  canvasBackgroundColor,
  activeBoardId,
  driveFileIds,
  hiddenBoardCount,
  driveAccountEmail,
  uploadStates,
  onUploadToGoogleDrive,
  onSaveCurrentAsNew,
  onNewBoard,
  onOpen,
  onDelete,
  onRename,
  onClose,
}: LibraryPanelProps): React.JSX.Element {
  const [query, setQuery] = useState<string>("");
  const sorted: SavedBoard[] = useMemo(() => sortByUpdatedAtDesc(boards), [boards]);
  const visible: SavedBoard[] = useMemo(() => {
    const needle: string = normalize(query.trim());
    return needle ? sorted.filter((board) => normalize(board.name).includes(needle)) : sorted;
  }, [sorted, query]);

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className="pointer-events-auto flex w-[22rem] flex-col gap-3 rounded-xl border border-black/[.08] bg-white p-3 shadow-lg dark:border-white/[.145] dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">Mis pizarras</span>
          {boards.length > 0 && (
            <span className="rounded-full bg-zinc-100 px-1.5 py-0.5 text-[11px] font-medium text-zinc-600 dark:bg-white/[.08] dark:text-zinc-300">
              {boards.length}
            </span>
          )}
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onNewBoard}
            title="Empieza una pizarra en blanco; la activa queda guardada"
            className="flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-500/10"
          >
            <PlusIcon /> Nueva pizarra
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

      {activeBoardId !== null ? (
        <div className="flex flex-col gap-1.5">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Los cambios se guardan solos en la pizarra marcada como <strong className="text-violet-600 dark:text-violet-400">Activa</strong>.
          </p>
          <button
            type="button"
            onClick={onSaveCurrentAsNew}
            title="Crea otra pizarra con el contenido actual; la activa se queda como está"
            className="flex items-center justify-center gap-2 rounded-lg border border-black/[.12] px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.08]"
          >
            <PlusIcon /> Guardar como copia nueva
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={onSaveCurrentAsNew}
          title="Guarda el borrador actual; desde entonces los cambios se guardan solos"
          className="flex items-center justify-center gap-2 rounded-lg bg-zinc-900 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
        >
          <PlusIcon /> Guardar borrador en Mis pizarras
        </button>
      )}

      {hiddenBoardCount > 0 && (
        <p className="rounded-lg bg-sky-50 px-2.5 py-2 text-xs text-sky-800 dark:bg-sky-500/10 dark:text-sky-200">
          {hiddenBoardCount === 1
            ? "1 pizarra de otra cuenta de Drive está oculta."
            : `${hiddenBoardCount} pizarras de otra cuenta de Drive están ocultas.`}{" "}
          Las pizarras locales siempre se muestran.
        </p>
      )}

      {boards.length > SEARCH_THRESHOLD && (
        <label className="flex items-center gap-2 rounded-lg border border-black/[.1] px-2.5 py-1.5 text-zinc-400 focus-within:border-zinc-400 dark:border-white/[.12] dark:focus-within:border-zinc-500">
          <SearchIcon />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Buscar pizarra"
            className="w-full bg-transparent text-sm text-zinc-800 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
          />
        </label>
      )}

      {boards.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-black/[.12] px-4 py-6 text-center dark:border-white/[.15]">
          <span className="text-zinc-400 dark:text-zinc-500">
            <LibraryIcon />
          </span>
          <p className="text-sm font-medium text-zinc-700 dark:text-zinc-200">Aún no tienes pizarras guardadas</p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Guarda la actual para volver a ella cuando quieras.</p>
        </div>
      ) : (
        <div className="grid max-h-[26rem] grid-cols-2 gap-2 overflow-y-auto pr-0.5">
          {visible.map((board: SavedBoard) => (
            <BoardCard
              key={board.id}
              board={board}
              canvasBackgroundColor={canvasBackgroundColor}
              isActive={board.id === activeBoardId}
              isLinkedToDrive={driveFileIds[board.id] !== undefined}
              uploadState={uploadStates[board.id] ?? "idle"}
              onUploadToGoogleDrive={onUploadToGoogleDrive}
              onOpen={onOpen}
              onDelete={onDelete}
              onRename={onRename}
            />
          ))}
          {visible.length === 0 && (
            <p className="col-span-2 py-4 text-center text-xs text-zinc-500 dark:text-zinc-400">
              Ninguna pizarra coincide con “{query.trim()}”.
            </p>
          )}
        </div>
      )}

      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
        {driveAccountEmail ? (
          <>
            Drive: <span className="font-medium text-zinc-700 dark:text-zinc-200">{driveAccountEmail}</span>.{" "}
          </>
        ) : null}
        Las pizarras locales <span className="inline-flex translate-y-0.5"><HardDriveIcon /></span> se mantienen aunque cambies de cuenta de Drive.
      </p>
    </div>
  );
}
