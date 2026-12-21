"use client";

import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { createDriveFolder, isGoogleDriveCancellation, openGoogleDriveFolderPicker } from "./googleDrive";
import type { DrivePickedFile } from "./googleDrive";

/** Pide al usuario la carpeta destino (elegir, crear o reutilizar); `null` si cancela. */
export type DriveFolderChooser = (accessToken: string) => Promise<DrivePickedFile | null>;

/** Lo que cambia entre herramientas: carpeta sugerida, texto de ayuda y prefijo de los logs. */
export interface DriveFolderChooserOptions {
  readLastFolder: () => DrivePickedFile | null;
  defaultFolderName: string;
  description: string;
  logPrefix: string;
}

interface FolderRequest {
  accessToken: string;
  lastFolder: DrivePickedFile | null;
  resolve: (folder: DrivePickedFile | null) => void;
}

interface DriveFolderDialogProps {
  request: FolderRequest;
  options: DriveFolderChooserOptions;
  onDone: (folder: DrivePickedFile | null) => void;
}

const SECONDARY_BUTTON: string =
  "flex items-center justify-center rounded-lg border border-black/[.12] px-3 py-2 text-sm font-medium text-zinc-700 transition-colors hover:bg-black/[.04] disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-200 dark:hover:bg-white/[.08]";

/** Diálogo para elegir dónde subir: última carpeta, una existente o una nueva. */
function DriveFolderDialog({ request, options, onDone }: DriveFolderDialogProps): React.JSX.Element {
  const [folderName, setFolderName] = useState<string>(options.defaultFolderName);
  const [isBusy, setIsBusy] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape" && !isBusy) {
        onDone(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isBusy, onDone]);

  /** Abre el Picker de carpetas; `null` si el usuario lo cierra sin elegir. */
  const pickFolder = useCallback(async (): Promise<DrivePickedFile | null> => {
    setIsBusy(true);
    setError(null);
    try {
      return await openGoogleDriveFolderPicker(request.accessToken);
    } finally {
      setIsBusy(false);
    }
  }, [request.accessToken]);

  const handlePickExisting = useCallback(async (): Promise<void> => {
    try {
      const folder: DrivePickedFile | null = await pickFolder();
      if (folder) {
        onDone(folder);
      }
    } catch (pickError: unknown) {
      console.error(`[${options.logPrefix}] No se pudo abrir el selector de carpetas:`, pickError);
      setError("No se pudo abrir el selector de carpetas de Google Drive.");
    }
  }, [onDone, options.logPrefix, pickFolder]);

  const handleCreate = useCallback(
    async (insideAnotherFolder: boolean): Promise<void> => {
      const name: string = folderName.trim();
      if (!name) {
        setError("Escribe un nombre para la carpeta.");
        return;
      }
      try {
        let parent: DrivePickedFile | null = null;
        if (insideAnotherFolder) {
          parent = await pickFolder();
          if (!parent) {
            return;
          }
        }
        setIsBusy(true);
        setError(null);
        const created: DrivePickedFile = await createDriveFolder(request.accessToken, name, parent?.id);
        console.info(`[${options.logPrefix}] Carpeta creada en Google Drive: ${created.name}`);
        onDone(created);
      } catch (createError: unknown) {
        if (isGoogleDriveCancellation(createError)) {
          return;
        }
        console.error(`[${options.logPrefix}] No se pudo crear la carpeta en Google Drive:`, createError);
        setError("No se pudo crear la carpeta en Google Drive.");
      } finally {
        setIsBusy(false);
      }
    },
    [folderName, onDone, options.logPrefix, pickFolder, request.accessToken],
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4"
      onClick={() => {
        if (!isBusy) {
          onDone(null);
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="drive-folder-title"
        onClick={(event) => event.stopPropagation()}
        className="flex w-full max-w-sm flex-col gap-4 rounded-xl border border-black/[.08] bg-white p-4 shadow-xl dark:border-white/[.145] dark:bg-zinc-900"
      >
        <div className="flex flex-col gap-1">
          <h2 id="drive-folder-title" className="text-base font-semibold text-zinc-900 dark:text-zinc-50">
            ¿Dónde guardar en Google Drive?
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            {options.description}
          </p>
        </div>

        {request.lastFolder && (
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onDone(request.lastFolder)}
            className="flex flex-col items-start rounded-lg bg-zinc-900 px-3 py-2 text-left text-white transition-colors hover:bg-zinc-700 disabled:opacity-50 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-white"
          >
            <span className="text-sm font-medium">Guardar en “{request.lastFolder.name}”</span>
            <span className="text-[11px] opacity-70">Última carpeta usada</span>
          </button>
        )}

        <button type="button" disabled={isBusy} onClick={() => void handlePickExisting()} className={SECONDARY_BUTTON}>
          Elegir una carpeta existente…
        </button>

        <div className="flex flex-col gap-2 rounded-lg border border-black/[.08] p-3 dark:border-white/[.1]">
          <label className="flex flex-col gap-1 text-xs font-medium text-zinc-600 dark:text-zinc-300">
            Crear carpeta nueva
            <input
              type="text"
              value={folderName}
              onChange={(event) => setFolderName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  void handleCreate(false);
                }
              }}
              disabled={isBusy}
              placeholder="Nombre de la carpeta"
              className="rounded-md border border-black/[.12] bg-transparent px-2 py-1.5 text-sm font-normal text-zinc-900 outline-none focus:border-violet-500 dark:border-white/[.15] dark:text-zinc-100"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleCreate(false)}
              className="flex-1 rounded-md bg-violet-600 px-2 py-1.5 text-xs font-medium text-white transition-colors hover:bg-violet-500 disabled:opacity-50"
            >
              Crear en Mi unidad
            </button>
            <button
              type="button"
              disabled={isBusy}
              onClick={() => void handleCreate(true)}
              title="Elige la carpeta donde se creará la nueva"
              className="flex-1 rounded-md border border-violet-600/40 px-2 py-1.5 text-xs font-medium text-violet-700 transition-colors hover:bg-violet-50 disabled:opacity-50 dark:text-violet-300 dark:hover:bg-violet-500/10"
            >
              Crear dentro de…
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs text-red-600 dark:text-red-400">
            {error}
          </p>
        )}

        <button
          type="button"
          disabled={isBusy}
          onClick={() => onDone(null)}
          className="self-end rounded-md px-2 py-1 text-xs font-medium text-zinc-600 hover:bg-black/[.04] disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-white/[.08]"
        >
          Cancelar
        </button>
      </div>
    </div>
  );
}

export interface DriveFolderChooserHandle {
  /** Se pasa a la subida: abre el diálogo y resuelve con la carpeta elegida o creada. */
  chooseDriveFolder: DriveFolderChooser;
  /** Diálogo a renderizar (o `null` si está cerrado). */
  driveFolderDialog: ReactNode;
}

export function useDriveFolderChooser(options: DriveFolderChooserOptions): DriveFolderChooserHandle {
  const [request, setRequest] = useState<FolderRequest | null>(null);

  const chooseDriveFolder: DriveFolderChooser = useCallback(
    (accessToken: string): Promise<DrivePickedFile | null> =>
      new Promise<DrivePickedFile | null>((resolve) => {
        setRequest({ accessToken, lastFolder: options.readLastFolder(), resolve });
      }),
    [options],
  );

  const handleDone = useCallback(
    (folder: DrivePickedFile | null): void => {
      request?.resolve(folder);
      setRequest(null);
    },
    [request],
  );

  return {
    chooseDriveFolder,
    driveFolderDialog: request ? <DriveFolderDialog request={request} options={options} onDone={handleDone} /> : null,
  };
}
