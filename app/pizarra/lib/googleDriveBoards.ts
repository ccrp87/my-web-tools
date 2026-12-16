/**
 * Subida de pizarras a Google Drive (scope `drive.file`: la app solo ve los
 * archivos que crea y las carpetas que el usuario elige). La primera subida pide
 * la carpeta destino; después se recuerda el id de Drive de cada pizarra
 * guardada para que volver a subirla actualice el mismo archivo.
 */

import {
  clearGoogleDriveAccessToken,
  createDriveFile,
  downloadDriveFileContent,
  getGoogleDriveAccessToken,
  GoogleDriveHttpError,
  openGoogleDriveFilePicker,
  peekGoogleDriveAccessToken,
  updateDriveFileWithName,
} from "../../lib/googleDrive";
import type { DrivePickedFile } from "../../lib/googleDrive";
import { readGoogleDriveAccount } from "../../lib/googleDriveAccount";
import { claimUnownedLinks, parseDriveLinks } from "./driveLinks";
import type { DriveLink, DriveLinks } from "./driveLinks";
import type { SceneElement } from "./types";

const BOARD_MIME_TYPE: string = "application/json";
const BOARD_FILE_EXTENSION: string = ".pizarra.json";
const DRIVE_FILE_IDS_STORAGE_KEY: string = "pizarra:drive-file-ids";
const DRIVE_PENDING_STORAGE_KEY: string = "pizarra:drive-pending";
const DRIVE_LAST_FOLDER_STORAGE_KEY: string = "pizarra:drive-last-folder";
const HTTP_NOT_FOUND: number = 404;
const HTTP_UNAUTHORIZED: number = 401;
const BOARD_PICKER_MIME_TYPES: string = "application/json";

export interface ImportedBoard {
  name: string;
  elements: SceneElement[];
  fileId: string;
}

/** Quita caracteres problemáticos en nombres de archivo. */
export function sanitizeDriveFileName(name: string): string {
  const cleaned: string = name.replace(/["*:<>?/\\|#%]/g, "-").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : "pizarra";
}

export function buildBoardFileName(boardName: string): string {
  return `${sanitizeDriveFileName(boardName)}${BOARD_FILE_EXTENSION}`;
}

/** Resultado de sincronizar: `needs-auth` = no hay token y hace falta un clic del usuario. */
export type DriveSyncResult = "synced" | "needs-auth";

export function readDriveLinks(): Record<string, DriveLink> {
  try {
    const raw: string | null = window.localStorage.getItem(DRIVE_FILE_IDS_STORAGE_KEY);
    return raw ? parseDriveLinks(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

function writeDriveLinks(links: DriveLinks): void {
  try {
    window.localStorage.setItem(DRIVE_FILE_IDS_STORAGE_KEY, JSON.stringify(links));
  } catch {
    // Sin almacenamiento: la próxima subida creará un archivo nuevo.
  }
}

/** Vincula la pizarra al archivo de Drive de la cuenta conectada. */
export function rememberDriveFileId(boardId: string, fileId: string): void {
  const account: string | null = readGoogleDriveAccount()?.email ?? null;
  writeDriveLinks({ ...readDriveLinks(), [boardId]: { fileId, account } });
}

/** Asigna a la cuenta conectada los vínculos creados antes de recordar la cuenta. */
export function claimDriveLinksForAccount(account: string): void {
  const claimed: Record<string, DriveLink> | null = claimUnownedLinks(readDriveLinks(), account);
  if (claimed) {
    writeDriveLinks(claimed);
  }
}

/** Desvincula la pizarra de su archivo de Drive (el archivo no se borra). */
export function forgetDriveFileId(boardId: string): void {
  const links: Record<string, DriveLink> = { ...readDriveLinks() };
  delete links[boardId];
  writeDriveLinks(links);
  setDrivePending(boardId, false);
}

/** Id de la pizarra local vinculada a un archivo de Drive, si existe. */
export function findBoardIdByDriveFileId(fileId: string): string | undefined {
  const entry: [string, DriveLink] | undefined = Object.entries(readDriveLinks()).find(
    ([, link]: [string, DriveLink]) => link.fileId === fileId,
  );
  return entry?.[0];
}

function readDrivePending(): string[] {
  try {
    const raw: string | null = window.localStorage.getItem(DRIVE_PENDING_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

/** Marca si la pizarra tiene cambios aún sin subir a Drive (sobrevive a recargar la página). */
export function setDrivePending(boardId: string, pending: boolean): void {
  const others: string[] = readDrivePending().filter((id: string) => id !== boardId);
  try {
    window.localStorage.setItem(DRIVE_PENDING_STORAGE_KEY, JSON.stringify(pending ? [...others, boardId] : others));
  } catch {
    // Sin almacenamiento: solo se pierde el aviso tras recargar.
  }
}

export function isDrivePending(boardId: string): boolean {
  return readDrivePending().includes(boardId);
}

/** Pide al usuario la carpeta destino (elegir, crear o reutilizar); `null` si cancela. */
export type DriveFolderChooser = (accessToken: string) => Promise<DrivePickedFile | null>;

function readLastFolders(): Record<string, DrivePickedFile> {
  try {
    const raw: string | null = window.localStorage.getItem(DRIVE_LAST_FOLDER_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, DrivePickedFile>) : {};
  } catch {
    return {};
  }
}

/** Última carpeta donde se subió una pizarra con la cuenta conectada. */
export function readLastDriveFolder(): DrivePickedFile | null {
  const account: string | null = readGoogleDriveAccount()?.email ?? null;
  return account ? (readLastFolders()[account] ?? null) : null;
}

/** Recuerda (o con `null` olvida) la última carpeta de la cuenta conectada. */
export function rememberLastDriveFolder(folder: DrivePickedFile | null): void {
  const account: string | null = readGoogleDriveAccount()?.email ?? null;
  if (!account) {
    return;
  }
  const folders: Record<string, DrivePickedFile> = { ...readLastFolders() };
  if (folder) {
    folders[account] = folder;
  } else {
    delete folders[account];
  }
  try {
    window.localStorage.setItem(DRIVE_LAST_FOLDER_STORAGE_KEY, JSON.stringify(folders));
  } catch {
    // Sin almacenamiento: se vuelve a preguntar la carpeta.
  }
}

async function uploadWithToken(
  accessToken: string,
  fileName: string,
  content: string,
  existingFileId: string | undefined,
  chooseFolder: DriveFolderChooser,
): Promise<DrivePickedFile | null> {
  if (existingFileId) {
    try {
      await updateDriveFileWithName(accessToken, existingFileId, fileName, content, BOARD_MIME_TYPE);
      return { id: existingFileId, name: fileName };
    } catch (error: unknown) {
      // Si el archivo se borró en Drive, se crea de nuevo.
      if (!(error instanceof GoogleDriveHttpError) || error.status !== HTTP_NOT_FOUND) {
        throw error;
      }
    }
  }
  const folder: DrivePickedFile | null = await chooseFolder(accessToken);
  if (!folder) {
    return null;
  }
  try {
    const created: DrivePickedFile = await createDriveFile(accessToken, fileName, content, BOARD_MIME_TYPE, folder.id);
    rememberLastDriveFolder(folder);
    return created;
  } catch (error: unknown) {
    // La carpeta recordada ya no existe: se olvida para no volver a ofrecerla.
    if (error instanceof GoogleDriveHttpError && error.status === HTTP_NOT_FOUND) {
      rememberLastDriveFolder(null);
    }
    throw error;
  }
}

/** Ejecuta `operacion` con un token de Drive; si caduca (401), pide otro y reintenta una vez. */
async function withDriveToken<T>(operacion: (accessToken: string) => Promise<T>): Promise<T> {
  try {
    return await operacion(await getGoogleDriveAccessToken());
  } catch (error: unknown) {
    if (!(error instanceof GoogleDriveHttpError) || error.status !== HTTP_UNAUTHORIZED) {
      throw error;
    }
    clearGoogleDriveAccessToken();
    return operacion(await getGoogleDriveAccessToken());
  }
}

/**
 * Sobrescribe el archivo de Drive vinculado (contenido y nombre, para que un
 * renombrado también llegue a Drive). Con `interactive = false` usa solo el
 * token ya concedido (sin ventanas); si no hay o caducó devuelve `needs-auth`.
 */
export async function syncBoardToGoogleDrive(
  fileId: string,
  boardName: string,
  elements: readonly SceneElement[],
  interactive: boolean,
): Promise<DriveSyncResult> {
  const content: string = JSON.stringify(elements, null, 2);
  const fileName: string = buildBoardFileName(boardName);
  const upload = (accessToken: string): Promise<void> =>
    updateDriveFileWithName(accessToken, fileId, fileName, content, BOARD_MIME_TYPE);
  if (interactive) {
    await withDriveToken(upload);
    return "synced";
  }
  const accessToken: string | null = peekGoogleDriveAccessToken();
  if (!accessToken) {
    return "needs-auth";
  }
  try {
    await upload(accessToken);
    return "synced";
  } catch (error: unknown) {
    if (error instanceof GoogleDriveHttpError && error.status === HTTP_UNAUTHORIZED) {
      clearGoogleDriveAccessToken();
      return "needs-auth";
    }
    throw error;
  }
}

/** Nombre de la pizarra a partir del archivo: quita `.pizarra.json` o `.json`. */
export function boardNameFromFileName(fileName: string): string {
  const name: string = fileName.replace(/\.pizarra\.json$/i, "").replace(/\.json$/i, "").trim();
  return name.length > 0 ? name : "pizarra";
}

/** Convierte el contenido descargado en elementos de la pizarra, o lanza si no es válido. */
export function parseBoardContent(content: string): SceneElement[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error("El archivo no contiene una pizarra válida.");
  }
  if (!Array.isArray(parsed)) {
    throw new Error("El archivo no contiene una pizarra válida.");
  }
  return parsed as SceneElement[];
}

/**
 * Abre el Picker para elegir un `.pizarra.json` de Drive y lo descarga.
 * Devuelve `null` si el usuario cancela.
 */
export function importBoardFromGoogleDrive(): Promise<ImportedBoard | null> {
  return withDriveToken(async (accessToken: string): Promise<ImportedBoard | null> => {
    const picked: DrivePickedFile | null = await openGoogleDriveFilePicker(
      accessToken,
      BOARD_PICKER_MIME_TYPES,
      "Elige la pizarra de Google Drive",
    );
    if (!picked) {
      return null;
    }
    const content: string = await downloadDriveFileContent(accessToken, picked.id);
    return { name: boardNameFromFileName(picked.name), elements: parseBoardContent(content), fileId: picked.id };
  });
}

/**
 * Sube la pizarra como `<nombre>.pizarra.json` en la carpeta que elija el
 * usuario con `chooseFolder`. Con `boardId`, la siguiente subida de esa pizarra sobrescribe el
 * mismo archivo de Drive. Devuelve `null` si el usuario cancela la carpeta.
 */
export async function uploadBoardToGoogleDrive(
  boardName: string,
  elements: readonly SceneElement[],
  boardId: string | undefined,
  chooseFolder: DriveFolderChooser,
): Promise<DrivePickedFile | null> {
  const fileName: string = buildBoardFileName(boardName);
  const content: string = JSON.stringify(elements, null, 2);
  const existingFileId: string | undefined = boardId ? readDriveLinks()[boardId]?.fileId : undefined;

  const uploaded: DrivePickedFile | null = await withDriveToken((accessToken: string) =>
    uploadWithToken(accessToken, fileName, content, existingFileId, chooseFolder),
  );

  if (uploaded && boardId) {
    rememberDriveFileId(boardId, uploaded.id);
  }
  return uploaded;
}

/** El archivo vinculado ya no existe en Drive (borrado o sin acceso). */
export function isDriveFileMissing(error: unknown): boolean {
  return error instanceof GoogleDriveHttpError && error.status === HTTP_NOT_FOUND;
}
