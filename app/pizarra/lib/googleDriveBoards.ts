/**
 * Subida de pizarras a Google Drive (scope `drive.file`: la app solo ve los
 * archivos que ella misma crea). Recuerda el id de Drive de cada pizarra
 * guardada para que volver a subirla actualice el mismo archivo.
 */

import {
  clearGoogleDriveAccessToken,
  createDriveFile,
  getGoogleDriveAccessToken,
  GoogleDriveHttpError,
  updateDriveFile,
} from "@/app/lib/googleDrive";
import type { DrivePickedFile } from "@/app/lib/googleDrive";
import type { SceneElement } from "./types";

const BOARD_MIME_TYPE: string = "application/json";
const BOARD_FILE_EXTENSION: string = ".pizarra.json";
const DRIVE_FILE_IDS_STORAGE_KEY: string = "pizarra:drive-file-ids";
const HTTP_NOT_FOUND: number = 404;
const HTTP_UNAUTHORIZED: number = 401;

/** Quita caracteres problemáticos en nombres de archivo. */
export function sanitizeDriveFileName(name: string): string {
  const cleaned: string = name.replace(/["*:<>?/\\|#%]/g, "-").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : "pizarra";
}

export function buildBoardFileName(boardName: string): string {
  return `${sanitizeDriveFileName(boardName)}${BOARD_FILE_EXTENSION}`;
}

function readDriveFileIds(): Record<string, string> {
  try {
    const raw: string | null = window.localStorage.getItem(DRIVE_FILE_IDS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, string>) : {};
  } catch {
    return {};
  }
}

function rememberDriveFileId(boardId: string, fileId: string): void {
  try {
    const ids: Record<string, string> = readDriveFileIds();
    ids[boardId] = fileId;
    window.localStorage.setItem(DRIVE_FILE_IDS_STORAGE_KEY, JSON.stringify(ids));
  } catch {
    // Sin almacenamiento: la próxima subida creará un archivo nuevo.
  }
}

async function uploadWithToken(
  accessToken: string,
  fileName: string,
  content: string,
  existingFileId: string | undefined,
): Promise<DrivePickedFile> {
  if (existingFileId) {
    try {
      await updateDriveFile(accessToken, existingFileId, content, BOARD_MIME_TYPE);
      return { id: existingFileId, name: fileName };
    } catch (error: unknown) {
      // Si el archivo se borró en Drive, se crea de nuevo.
      if (!(error instanceof GoogleDriveHttpError) || error.status !== HTTP_NOT_FOUND) {
        throw error;
      }
    }
  }
  return createDriveFile(accessToken, fileName, content, BOARD_MIME_TYPE);
}

/**
 * Sube la pizarra como `<nombre>.pizarra.json`. Con `boardId`, la siguiente
 * subida de esa pizarra sobrescribe el mismo archivo de Drive.
 */
export async function uploadBoardToGoogleDrive(
  boardName: string,
  elements: readonly SceneElement[],
  boardId?: string,
): Promise<DrivePickedFile> {
  const fileName: string = buildBoardFileName(boardName);
  const content: string = JSON.stringify(elements, null, 2);
  const existingFileId: string | undefined = boardId ? readDriveFileIds()[boardId] : undefined;

  let uploaded: DrivePickedFile;
  try {
    uploaded = await uploadWithToken(await getGoogleDriveAccessToken(), fileName, content, existingFileId);
  } catch (error: unknown) {
    if (!(error instanceof GoogleDriveHttpError) || error.status !== HTTP_UNAUTHORIZED) {
      throw error;
    }
    // Token caducado: se pide uno nuevo y se reintenta una vez.
    clearGoogleDriveAccessToken();
    uploaded = await uploadWithToken(await getGoogleDriveAccessToken(), fileName, content, existingFileId);
  }

  if (boardId) {
    rememberDriveFileId(boardId, uploaded.id);
  }
  return uploaded;
}
