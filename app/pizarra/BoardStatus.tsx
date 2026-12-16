"use client";

import { CloudUploadIcon, PencilIcon } from "./Icons";

/** Estado del guardado local en "Mis pizarras". */
export type LocalSaveStatus = "unsaved" | "saving" | "saved";

/** Estado de la sincronización con el archivo de Google Drive vinculado. */
export type DriveSyncStatus = "none" | "pending" | "syncing" | "synced" | "needs-auth" | "error";

interface BoardStatusProps {
  boardName: string | null;
  localStatus: LocalSaveStatus;
  driveStatus: DriveSyncStatus;
  onSaveBoard: () => void;
  onRenameBoard: () => void;
  onReconnectDrive: () => void;
}

interface DriveStatusView {
  label: string;
  title: string;
  className: string;
}

const DRIVE_STATUS_VIEWS: Record<Exclude<DriveSyncStatus, "none" | "needs-auth">, DriveStatusView> = {
  pending: {
    label: "Drive: pendiente",
    title: "Hay cambios que se subirán a Google Drive en unos segundos",
    className: "text-amber-600 dark:text-amber-400",
  },
  syncing: {
    label: "Drive: subiendo…",
    title: "Subiendo los cambios a Google Drive",
    className: "animate-pulse text-sky-600 dark:text-sky-400",
  },
  synced: {
    label: "Drive: al día",
    title: "El archivo de Google Drive tiene los últimos cambios",
    className: "text-emerald-600 dark:text-emerald-400",
  },
  error: {
    label: "Drive: error",
    title: "No se pudo sincronizar con Google Drive; se reintentará con el próximo cambio",
    className: "text-red-600 dark:text-red-400",
  },
};

const CHIP: string =
  "pointer-events-auto flex h-10 items-center gap-2 rounded-xl border bg-white px-3 text-xs shadow-lg dark:bg-zinc-900";
const CHIP_NEUTRAL_BORDER: string = "border-black/[.08] dark:border-white/[.145]";
const CHIP_WARNING_BORDER: string = "border-amber-300 dark:border-amber-500/40";

const LINK_BUTTON: string =
  "rounded-md px-1.5 py-0.5 font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-500/10";

/** Indica qué pizarra está activa y si sus cambios ya están guardados (local y Drive). */
export function BoardStatus({
  boardName,
  localStatus,
  driveStatus,
  onSaveBoard,
  onRenameBoard,
  onReconnectDrive,
}: BoardStatusProps): React.JSX.Element {
  if (boardName === null || localStatus === "unsaved") {
    return (
      <div className={`${CHIP} ${CHIP_WARNING_BORDER}`} role="status">
        <span className="h-2 w-2 rounded-full bg-amber-500" aria-hidden />
        <span className="font-medium text-amber-700 dark:text-amber-300">Pizarra sin guardar</span>
        <button
          type="button"
          onClick={onSaveBoard}
          title="Guárdala en Mis pizarras; desde entonces los cambios se guardan solos"
          className="rounded-md bg-amber-500 px-2 py-0.5 font-medium text-white hover:bg-amber-600"
        >
          Guardar
        </button>
      </div>
    );
  }

  const isSaving: boolean = localStatus === "saving";

  return (
    <div className={`${CHIP} ${CHIP_NEUTRAL_BORDER}`} role="status" aria-live="polite">
      <span
        className={`h-2 w-2 rounded-full ${isSaving ? "animate-pulse bg-amber-500" : "bg-emerald-500"}`}
        aria-hidden
      />
      <span className="text-zinc-500 dark:text-zinc-400">Editando</span>
      <button
        type="button"
        onClick={onRenameBoard}
        title={`Renombrar "${boardName}"`}
        className="group/rename flex max-w-[12rem] items-center gap-1 rounded-md px-1 py-0.5 font-medium text-zinc-800 hover:bg-black/[.04] dark:text-zinc-100 dark:hover:bg-white/[.08]"
      >
        <span className="truncate">{boardName}</span>
        <span className="shrink-0 scale-75 text-zinc-400 opacity-0 transition-opacity group-hover/rename:opacity-100">
          <PencilIcon />
        </span>
      </button>
      <span className="text-zinc-500 dark:text-zinc-400">{isSaving ? "Guardando…" : "Guardado"}</span>

      {driveStatus !== "none" && (
        <span className="flex items-center gap-1 border-l border-black/[.08] pl-2 dark:border-white/[.12]">
          {driveStatus === "needs-auth" ? (
            <button
              type="button"
              onClick={onReconnectDrive}
              title="Google Drive pide volver a autorizar para seguir sincronizando"
              className={`${LINK_BUTTON} flex items-center gap-1`}
            >
              <CloudUploadIcon /> Reconectar Drive
            </button>
          ) : (
            <span
              className={`flex items-center gap-1 ${DRIVE_STATUS_VIEWS[driveStatus].className}`}
              title={DRIVE_STATUS_VIEWS[driveStatus].title}
            >
              <CloudUploadIcon /> {DRIVE_STATUS_VIEWS[driveStatus].label}
            </span>
          )}
        </span>
      )}
    </div>
  );
}
