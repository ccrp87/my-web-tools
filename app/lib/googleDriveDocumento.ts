/**
 * Operaciones de Drive para herramientas que editan un único documento de
 * texto vinculado a un archivo (crear, sobrescribir en segundo plano, abrir).
 * La carpeta destino la elige el usuario; la última usada se recuerda por cuenta.
 */

import {
  clearGoogleDriveAccessToken,
  createDriveFile,
  downloadDriveFileBlob,
  downloadDriveFileContent,
  getGoogleDriveAccessToken,
  GoogleDriveHttpError,
  openGoogleDriveFilePicker,
  peekGoogleDriveAccessToken,
  updateDriveFileWithName,
  uploadDriveBlob,
} from "./googleDrive";
import type { DrivePickedFile } from "./googleDrive";
import { readGoogleDriveAccount } from "./googleDriveAccount";
import type { DriveFolderChooser } from "./useDriveFolderChooser";

const HTTP_NOT_FOUND: number = 404;
const HTTP_UNAUTHORIZED: number = 401;

/** Resultado de sincronizar: `needs-auth` = no hay token y hace falta un clic del usuario. */
export type ResultadoSincronizacion = "synced" | "needs-auth";

export interface ArchivoDescargado {
  id: string;
  nombre: string;
  contenido: string;
}

/** Ejecuta `operacion` con un token de Drive; si caduca (401), pide otro y reintenta una vez. */
export async function conTokenDeDrive<T>(operacion: (accessToken: string) => Promise<T>): Promise<T> {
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

/** El archivo vinculado ya no existe en Drive (borrado o sin acceso). */
export function esArchivoDriveInexistente(error: unknown): boolean {
  return error instanceof GoogleDriveHttpError && error.status === HTTP_NOT_FOUND;
}

/** Quita caracteres problemáticos en nombres de archivo de Drive. */
export function limpiarNombreDrive(nombre: string, porDefecto: string): string {
  const limpio: string = nombre.replace(/["*:<>?/\\|#%]/g, "-").replace(/\s+/g, " ").trim();
  return limpio.length > 0 ? limpio : porDefecto;
}

function leerCarpetas(clave: string): Record<string, DrivePickedFile> {
  try {
    const crudo: string | null = window.localStorage.getItem(clave);
    return crudo ? (JSON.parse(crudo) as Record<string, DrivePickedFile>) : {};
  } catch {
    return {};
  }
}

/** Última carpeta usada con la cuenta conectada, guardada bajo `clave`. */
export function leerUltimaCarpeta(clave: string): DrivePickedFile | null {
  const cuenta: string | null = readGoogleDriveAccount()?.email ?? null;
  return cuenta ? (leerCarpetas(clave)[cuenta] ?? null) : null;
}

/** Recuerda (o con `null` olvida) la última carpeta de la cuenta conectada. */
export function recordarUltimaCarpeta(clave: string, carpeta: DrivePickedFile | null): void {
  const cuenta: string | null = readGoogleDriveAccount()?.email ?? null;
  if (!cuenta) {
    return;
  }
  const carpetas: Record<string, DrivePickedFile> = { ...leerCarpetas(clave) };
  if (carpeta) {
    carpetas[cuenta] = carpeta;
  } else {
    delete carpetas[cuenta];
  }
  try {
    window.localStorage.setItem(clave, JSON.stringify(carpetas));
  } catch {
    // Sin almacenamiento: se vuelve a preguntar la carpeta.
  }
}

export interface DocumentoParaDrive {
  nombreArchivo: string;
  /** Texto, o un binario que se sube con la subida reanudable. */
  contenido: string | Blob;
  tipoMime: string;
  /** Archivo ya vinculado; si se borró en Drive se crea otro. */
  idExistente: string | null;
  /** Clave de `localStorage` donde se recuerda la última carpeta. */
  claveCarpeta: string;
}

/**
 * Sobrescribe el archivo vinculado o, si no hay, crea uno en la carpeta que
 * elija el usuario. Devuelve `null` si cancela la elección de carpeta.
 */
export function subirDocumentoADrive(
  documento: DocumentoParaDrive,
  elegirCarpeta: DriveFolderChooser,
): Promise<DrivePickedFile | null> {
  return conTokenDeDrive(async (accessToken: string): Promise<DrivePickedFile | null> => {
    const { nombreArchivo, contenido, tipoMime, idExistente, claveCarpeta } = documento;
    if (idExistente) {
      try {
        if (typeof contenido === "string") {
          await updateDriveFileWithName(accessToken, idExistente, nombreArchivo, contenido, tipoMime);
        } else {
          await uploadDriveBlob(accessToken, contenido, tipoMime, { fileId: idExistente, fileName: nombreArchivo });
        }
        return { id: idExistente, name: nombreArchivo };
      } catch (error: unknown) {
        if (!esArchivoDriveInexistente(error)) {
          throw error;
        }
      }
    }
    const carpeta: DrivePickedFile | null = await elegirCarpeta(accessToken);
    if (!carpeta) {
      return null;
    }
    try {
      const creado: DrivePickedFile =
        typeof contenido === "string"
          ? await createDriveFile(accessToken, nombreArchivo, contenido, tipoMime, carpeta.id)
          : await uploadDriveBlob(accessToken, contenido, tipoMime, { fileName: nombreArchivo, folderId: carpeta.id });
      recordarUltimaCarpeta(claveCarpeta, carpeta);
      return creado;
    } catch (error: unknown) {
      // La carpeta recordada ya no existe: se olvida para no volver a ofrecerla.
      if (esArchivoDriveInexistente(error)) {
        recordarUltimaCarpeta(claveCarpeta, null);
      }
      throw error;
    }
  });
}

/**
 * Sobrescribe contenido y nombre del archivo vinculado. Con `interactivo = false`
 * usa solo el token ya concedido (sin ventanas); si no hay o caducó devuelve `needs-auth`.
 */
export async function sincronizarDocumentoEnDrive(
  idArchivo: string,
  nombreArchivo: string,
  contenido: string,
  tipoMime: string,
  interactivo: boolean,
): Promise<ResultadoSincronizacion> {
  const subir = (accessToken: string): Promise<void> =>
    updateDriveFileWithName(accessToken, idArchivo, nombreArchivo, contenido, tipoMime);
  if (interactivo) {
    await conTokenDeDrive(subir);
    return "synced";
  }
  const accessToken: string | null = peekGoogleDriveAccessToken();
  if (!accessToken) {
    return "needs-auth";
  }
  try {
    await subir(accessToken);
    return "synced";
  } catch (error: unknown) {
    if (error instanceof GoogleDriveHttpError && error.status === HTTP_UNAUTHORIZED) {
      clearGoogleDriveAccessToken();
      return "needs-auth";
    }
    throw error;
  }
}

/** Abre el Picker filtrado por `tiposMime` y descarga el archivo elegido; `null` si se cancela. */
export function abrirDocumentoDeDrive(tiposMime: string, titulo: string): Promise<ArchivoDescargado | null> {
  return conTokenDeDrive(async (accessToken: string): Promise<ArchivoDescargado | null> => {
    const elegido: DrivePickedFile | null = await openGoogleDriveFilePicker(accessToken, tiposMime, titulo);
    if (!elegido) {
      return null;
    }
    const contenido: string = await downloadDriveFileContent(accessToken, elegido.id);
    return { id: elegido.id, nombre: elegido.name, contenido };
  });
}

export interface ArchivoBinarioDescargado {
  id: string;
  nombre: string;
  contenido: Blob;
}

/** Como `abrirDocumentoDeDrive`, pero descarga el archivo como binario. */
export function abrirArchivoBinarioDeDrive(tiposMime: string, titulo: string): Promise<ArchivoBinarioDescargado | null> {
  return conTokenDeDrive(async (accessToken: string): Promise<ArchivoBinarioDescargado | null> => {
    const elegido: DrivePickedFile | null = await openGoogleDriveFilePicker(accessToken, tiposMime, titulo);
    if (!elegido) {
      return null;
    }
    const contenido: Blob = await downloadDriveFileBlob(accessToken, elegido.id);
    return { id: elegido.id, nombre: elegido.name, contenido };
  });
}
