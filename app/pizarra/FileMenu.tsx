"use client";

import {
  ChevronDownIcon,
  CloudDownloadIcon,
  CloudUploadIcon,
  DownloadIcon,
  FileIcon,
  FolderOpenIcon,
  PlusIcon,
} from "./Icons";

export interface FileMenuActions {
  /** Cuenta de Google Drive conectada, o `null` si no hay ninguna. */
  driveAccountEmail: string | null;
  onSwitchDriveAccount: () => void;
  /** Desconecta la cuenta de Google Drive y retira el permiso. */
  onDisconnectDriveAccount: () => void;
  onNewBoard: () => void;
  onUploadToGoogleDrive: () => void;
  onImportFromGoogleDrive: () => void;
  onImportJson: () => void;
  onExportPng: () => void;
  onExportSvg: () => void;
  onExportJson: () => void;
}

interface FileMenuProps extends FileMenuActions {
  isOpen: boolean;
  onToggle: () => void;
  onClose: () => void;
}

interface MenuItemProps {
  icon: React.JSX.Element;
  title: string;
  description: string;
  onSelect: () => void;
}

interface DownloadFormat {
  label: string;
  onSelect: () => void;
}

const ITEM_HOVER: string = "hover:bg-black/[.04] dark:hover:bg-white/[.06]";
const ICON_BOX: string =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-zinc-100 text-zinc-600 dark:bg-white/[.06] dark:text-zinc-300";

function MenuSection({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-0.5">
      <p className="px-2 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
        {title}
      </p>
      {children}
    </div>
  );
}

function MenuItem({ icon, title, description, onSelect }: MenuItemProps): React.JSX.Element {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onSelect}
      className={`flex items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors ${ITEM_HOVER}`}
    >
      <span className={ICON_BOX}>{icon}</span>
      <span className="flex min-w-0 flex-col">
        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100">{title}</span>
        <span className="truncate text-xs text-zinc-500 dark:text-zinc-400">{description}</span>
      </span>
    </button>
  );
}

function DownloadRow({ formats }: { formats: readonly DownloadFormat[] }): React.JSX.Element {
  return (
    <div className="flex items-center gap-3 px-2 py-1.5">
      <span className={ICON_BOX}>
        <DownloadIcon />
      </span>
      <span className="flex min-w-0 flex-col gap-1">
        <span className="text-sm font-medium text-zinc-800 dark:text-zinc-100">Descargar como</span>
        <span className="flex gap-1.5">
          {formats.map((format: DownloadFormat) => (
            <button
              key={format.label}
              type="button"
              role="menuitem"
              onClick={format.onSelect}
              className="rounded-md border border-black/[.1] px-2 py-0.5 text-xs font-medium text-zinc-700 transition-colors hover:border-zinc-400 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-200 dark:hover:border-zinc-500 dark:hover:bg-white/[.06]"
            >
              {format.label}
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}

/** Botón "Archivo" de la pizarra con su menú: Google Drive, abrir y descargar. */
export function FileMenu({
  isOpen,
  onToggle,
  onClose,
  onNewBoard,
  driveAccountEmail,
  onSwitchDriveAccount,
  onDisconnectDriveAccount,
  onUploadToGoogleDrive,
  onImportFromGoogleDrive,
  onImportJson,
  onExportPng,
  onExportSvg,
  onExportJson,
}: FileMenuProps): React.JSX.Element {
  const run = (action: () => void): (() => void) => (): void => {
    action();
    onClose();
  };

  return (
    <>
      <button
        type="button"
        title="Guardar, abrir y descargar la pizarra"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={onToggle}
        className="flex h-10 items-center gap-1.5 rounded-xl border border-black/[.08] bg-white pl-2.5 pr-2 text-sm font-medium text-zinc-700 shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-white/[.08]"
      >
        <FileIcon />
        <span>Archivo</span>
        <span className={`text-zinc-400 transition-transform ${isOpen ? "rotate-180" : ""}`}>
          <ChevronDownIcon />
        </span>
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute left-0 top-full mt-2 flex w-72 flex-col rounded-xl border border-black/[.08] bg-white p-1.5 shadow-lg dark:border-white/[.145] dark:bg-zinc-900"
        >
          <MenuItem
            icon={<PlusIcon />}
            title="Nueva pizarra"
            description="Empieza en blanco; la activa queda guardada"
            onSelect={run(onNewBoard)}
          />
          <div className="mx-2 my-1.5 h-px bg-black/[.08] dark:bg-white/[.1]" />
          <MenuSection title="Google Drive">
            <div className="mx-2 mb-1 flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-2 py-1.5 text-xs dark:bg-white/[.04]">
              <span className="min-w-0 truncate text-zinc-600 dark:text-zinc-300" title={driveAccountEmail ?? undefined}>
                {driveAccountEmail ? (
                  <>
                    Cuenta: <strong className="font-medium text-zinc-800 dark:text-zinc-100">{driveAccountEmail}</strong>
                  </>
                ) : (
                  "Sin cuenta conectada"
                )}
              </span>
              <button
                type="button"
                role="menuitem"
                onClick={run(onSwitchDriveAccount)}
                className="shrink-0 rounded-md px-1.5 py-0.5 font-medium text-violet-700 hover:bg-violet-50 dark:text-violet-300 dark:hover:bg-violet-500/10"
              >
                {driveAccountEmail ? "Cambiar cuenta" : "Conectar"}
              </button>
              {driveAccountEmail && (
                <button
                  type="button"
                  role="menuitem"
                  onClick={run(onDisconnectDriveAccount)}
                  title="Desconectar la cuenta de Google Drive y retirar el permiso"
                  className="shrink-0 rounded-md px-1.5 py-0.5 font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-500/10"
                >
                  Desconectar
                </button>
              )}
            </div>
            <MenuItem
              icon={<CloudUploadIcon />}
              title="Guardar en Drive"
              description="Eliges la carpeta y luego se sincroniza sola"
              onSelect={run(onUploadToGoogleDrive)}
            />
            <MenuItem
              icon={<CloudDownloadIcon />}
              title="Abrir desde Drive"
              description="Carga un archivo .pizarra.json"
              onSelect={run(onImportFromGoogleDrive)}
            />
          </MenuSection>
          <div className="mx-2 my-1.5 h-px bg-black/[.08] dark:bg-white/[.1]" />
          <MenuSection title="Este equipo">
            <MenuItem
              icon={<FolderOpenIcon />}
              title="Abrir archivo"
              description="Pizarra guardada en JSON"
              onSelect={run(onImportJson)}
            />
            <DownloadRow
              formats={[
                { label: "PNG", onSelect: run(onExportPng) },
                { label: "SVG", onSelect: run(onExportSvg) },
                { label: "JSON", onSelect: run(onExportJson) },
              ]}
            />
          </MenuSection>
        </div>
      )}
    </>
  );
}
