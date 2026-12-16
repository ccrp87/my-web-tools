/**
 * Integración con OneDrive 100% en el navegador (sin backend): OAuth vía MSAL
 * (popup) y subida de archivos vía Microsoft Graph. Las pizarras se guardan en
 * la carpeta `Pizarras/` de la raíz del OneDrive del usuario.
 */

import type { AccountInfo, AuthenticationResult, IPublicClientApplication } from "@azure/msal-browser";
import type { SceneElement } from "./types";

const GRAPH_SCOPES: string[] = ["Files.ReadWrite"];
const GRAPH_BASE_URL: string = "https://graph.microsoft.com/v1.0";
const ONEDRIVE_FOLDER: string = "Pizarras";
const BOARD_FILE_EXTENSION: string = ".pizarra.json";
/** Graph acepta PUT simple hasta 4 MB; por encima hay que usar una sesión de subida. */
const SIMPLE_UPLOAD_MAX_BYTES: number = 4 * 1024 * 1024;
/** Los fragmentos de una sesión de subida deben ser múltiplos de 320 KiB. */
const UPLOAD_CHUNK_BYTES: number = 320 * 1024 * 10;

export const ONEDRIVE_AUTH_REDIRECT_PATH: string = "/pizarra/onedrive-auth";

export interface OneDriveUploadedFile {
  id: string;
  name: string;
  webUrl: string;
}

function getMicrosoftClientId(): string {
  const clientId: string | undefined = process.env.NEXT_PUBLIC_MICROSOFT_CLIENT_ID;
  if (!clientId) {
    throw new Error("Falta configurar NEXT_PUBLIC_MICROSOFT_CLIENT_ID en las variables de entorno.");
  }
  return clientId;
}

let msalInstancePromise: Promise<IPublicClientApplication> | null = null;

function getMsalInstance(): Promise<IPublicClientApplication> {
  if (!msalInstancePromise) {
    msalInstancePromise = (async (): Promise<IPublicClientApplication> => {
      const { createStandardPublicClientApplication } = await import("@azure/msal-browser");
      return createStandardPublicClientApplication({
        auth: {
          clientId: getMicrosoftClientId(),
          authority: "https://login.microsoftonline.com/common",
          redirectUri: `${window.location.origin}${ONEDRIVE_AUTH_REDIRECT_PATH}`,
        },
        cache: { cacheLocation: "localStorage" },
      });
    })().catch((error: unknown) => {
      msalInstancePromise = null;
      throw error;
    });
  }
  return msalInstancePromise;
}

/** Devuelve un token de Graph; intenta en silencio y, si no hay sesión, abre el popup de Microsoft. */
export async function getOneDriveAccessToken(): Promise<string> {
  const msal: IPublicClientApplication = await getMsalInstance();
  const account: AccountInfo | undefined = msal.getAllAccounts()[0];

  if (account) {
    try {
      const silent: AuthenticationResult = await msal.acquireTokenSilent({ scopes: GRAPH_SCOPES, account });
      return silent.accessToken;
    } catch {
      // La sesión expiró o requiere consentimiento: se cae al popup.
    }
  }

  const interactive: AuthenticationResult = await msal.acquireTokenPopup({
    scopes: GRAPH_SCOPES,
    prompt: account ? undefined : "select_account",
  });
  return interactive.accessToken;
}

/** Quita caracteres que OneDrive no admite en nombres de archivo. */
export function sanitizeOneDriveFileName(name: string): string {
  const cleaned: string = name.replace(/["*:<>?/\\|#%]/g, "-").replace(/\s+/g, " ").trim();
  return cleaned.length > 0 ? cleaned : "pizarra";
}

export function buildBoardFileName(boardName: string): string {
  return `${sanitizeOneDriveFileName(boardName)}${BOARD_FILE_EXTENSION}`;
}

function buildItemPath(fileName: string): string {
  return `${GRAPH_BASE_URL}/me/drive/root:/${encodeURIComponent(ONEDRIVE_FOLDER)}/${encodeURIComponent(fileName)}:`;
}

async function uploadSmallFile(accessToken: string, fileName: string, content: Blob): Promise<OneDriveUploadedFile> {
  const response: Response = await fetch(`${buildItemPath(fileName)}/content`, {
    method: "PUT",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: content,
  });
  if (!response.ok) {
    throw new Error(`No se pudo subir la pizarra a OneDrive (HTTP ${response.status}).`);
  }
  return (await response.json()) as OneDriveUploadedFile;
}

async function uploadLargeFile(accessToken: string, fileName: string, content: Blob): Promise<OneDriveUploadedFile> {
  const sessionResponse: Response = await fetch(`${buildItemPath(fileName)}/createUploadSession`, {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ item: { "@microsoft.graph.conflictBehavior": "replace" } }),
  });
  if (!sessionResponse.ok) {
    throw new Error(`No se pudo iniciar la subida a OneDrive (HTTP ${sessionResponse.status}).`);
  }
  const { uploadUrl } = (await sessionResponse.json()) as { uploadUrl: string };

  let offset: number = 0;
  while (offset < content.size) {
    const end: number = Math.min(offset + UPLOAD_CHUNK_BYTES, content.size);
    // La URL de la sesión ya va autenticada; Graph rechaza el header Authorization aquí.
    const chunkResponse: Response = await fetch(uploadUrl, {
      method: "PUT",
      headers: { "Content-Range": `bytes ${offset}-${end - 1}/${content.size}` },
      body: content.slice(offset, end),
    });
    if (!chunkResponse.ok) {
      throw new Error(`Falló la subida a OneDrive (HTTP ${chunkResponse.status}).`);
    }
    if (end === content.size) {
      return (await chunkResponse.json()) as OneDriveUploadedFile;
    }
    offset = end;
  }
  throw new Error("La pizarra está vacía.");
}

/** Sube (o reemplaza) la pizarra como `Pizarras/<nombre>.pizarra.json` en OneDrive. */
export async function uploadBoardToOneDrive(
  boardName: string,
  elements: readonly SceneElement[],
): Promise<OneDriveUploadedFile> {
  const accessToken: string = await getOneDriveAccessToken();
  const fileName: string = buildBoardFileName(boardName);
  const content: Blob = new Blob([JSON.stringify(elements, null, 2)], { type: "application/json" });
  return content.size <= SIMPLE_UPLOAD_MAX_BYTES
    ? uploadSmallFile(accessToken, fileName, content)
    : uploadLargeFile(accessToken, fileName, content);
}
