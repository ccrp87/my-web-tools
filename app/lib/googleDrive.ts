/**
 * Integración con Google Drive 100% en el navegador (sin backend): OAuth vía
 * Google Identity Services (token client) y selección de archivos vía Google
 * Picker. El scope `drive.file` limita el acceso a los archivos que esta app
 * crea o a los que el usuario elige explícitamente en el Picker.
 * Compartido por las herramientas que guardan en Drive (DBML, Pizarra).
 */

const DRIVE_FILE_SCOPE: string = "https://www.googleapis.com/auth/drive.file";
const DBML_MIME_TYPE: string = "text/plain";
const FOLDER_MIME_TYPE: string = "application/vnd.google-apps.folder";

export interface DrivePickedFile {
  id: string;
  name: string;
}

interface GoogleTokenResponse {
  access_token?: string;
  error?: string;
}

/** Campo aparte para no cambiar la forma de `Window.google` declarada en el global. */
interface GoogleTokenCaducidad {
  /** Segundos de validez del token (Google suele dar 3599). */
  expires_in?: number | string;
}

interface GoogleTokenClient {
  requestAccessToken: (overrideConfig?: { prompt?: string }) => void;
}

interface GoogleAccountsOauth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    callback: (response: GoogleTokenResponse) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => GoogleTokenClient;
}

interface GoogleGlobal {
  accounts: { oauth2: GoogleAccountsOauth2 };
  picker: unknown;
}

interface GapiGlobal {
  load: (apiName: string, callback: () => void) => void;
}

declare global {
  interface Window {
    google?: GoogleGlobal;
    gapi?: GapiGlobal;
  }
}

const scriptLoadPromises = new Map<string, Promise<void>>();

function loadScriptOnce(src: string): Promise<void> {
  const cached = scriptLoadPromises.get(src);
  if (cached) return cached;

  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = src;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`No se pudo cargar ${src}.`));
    document.head.appendChild(script);
  });

  scriptLoadPromises.set(src, promise);
  return promise;
}

async function ensureGoogleIdentityLoaded(): Promise<void> {
  await loadScriptOnce("https://accounts.google.com/gsi/client");
  if (!window.google?.accounts?.oauth2) {
    throw new Error("Google Identity Services no está disponible.");
  }
}

let pickerApiLoadPromise: Promise<void> | null = null;

async function ensureGooglePickerLoaded(): Promise<void> {
  await loadScriptOnce("https://apis.google.com/js/api.js");
  if (!pickerApiLoadPromise) {
    pickerApiLoadPromise = new Promise<void>((resolve, reject) => {
      if (!window.gapi) {
        reject(new Error("La librería de Google (gapi) no está disponible."));
        return;
      }
      window.gapi.load("picker", () => resolve());
    });
  }
  await pickerApiLoadPromise;
}

export function getGoogleOAuthClientId(): string {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID;
  if (!clientId) {
    throw new Error(
      "Falta configurar NEXT_PUBLIC_GOOGLE_OAUTH_CLIENT_ID en las variables de entorno.",
    );
  }
  return clientId;
}

export function getGooglePickerApiKey(): string {
  const apiKey = process.env.NEXT_PUBLIC_API_KEY_GOOGLE_DRIVE;
  if (!apiKey) {
    throw new Error(
      "Falta configurar NEXT_PUBLIC_API_KEY_GOOGLE_DRIVE en las variables de entorno.",
    );
  }
  return apiKey;
}

/** Token con su caducidad (ms desde epoch). */
interface TokenGuardado {
  token: string;
  caduca: number;
}

/** En `sessionStorage`: sobrevive a recargar la pestaña y se borra al cerrarla. */
const CLAVE_TOKEN: string = "google-drive-token";
const VIGENCIA_POR_DEFECTO_S: number = 3600;
/** Se da por caducado un poco antes para no lanzar peticiones que fallen por 401. */
const MARGEN_CADUCIDAD_MS: number = 60_000;

let cachedToken: TokenGuardado | null = null;
let tokenLeidoDeSesion: boolean = false;

function esTokenGuardado(valor: unknown): valor is TokenGuardado {
  const candidato = valor as Partial<TokenGuardado> | null;
  return typeof candidato?.token === "string" && typeof candidato.caduca === "number";
}

function leerTokenDeSesion(): TokenGuardado | null {
  try {
    const crudo: string | null = window.sessionStorage.getItem(CLAVE_TOKEN);
    const valor: unknown = crudo ? JSON.parse(crudo) : null;
    return esTokenGuardado(valor) ? valor : null;
  } catch {
    return null;
  }
}

function escribirTokenEnSesion(guardado: TokenGuardado | null): void {
  try {
    if (guardado) {
      window.sessionStorage.setItem(CLAVE_TOKEN, JSON.stringify(guardado));
    } else {
      window.sessionStorage.removeItem(CLAVE_TOKEN);
    }
  } catch {
    // Sin almacenamiento (modo privado, bloqueado): el token queda solo en memoria.
  }
}

/** Token aún válido: de memoria o, tras recargar la página, de la sesión de la pestaña. */
function tokenVigente(): string | null {
  if (!cachedToken && !tokenLeidoDeSesion && typeof window !== "undefined") {
    tokenLeidoDeSesion = true;
    cachedToken = leerTokenDeSesion();
  }
  if (cachedToken && cachedToken.caduca - MARGEN_CADUCIDAD_MS > Date.now()) {
    return cachedToken.token;
  }
  return null;
}

function guardarToken(token: string, expiraEn: number | string | undefined): void {
  const segundos: number = Number(expiraEn);
  const vigencia: number = Number.isFinite(segundos) && segundos > 0 ? segundos : VIGENCIA_POR_DEFECTO_S;
  cachedToken = { token, caduca: Date.now() + vigencia * 1000 };
  escribirTokenEnSesion(cachedToken);
}

/** Se avisa cada vez que Google concede un token nuevo (p. ej. para saber qué cuenta es). */
type TokenGrantedListener = (accessToken: string) => Promise<void>;
const tokenGrantedListeners: Set<TokenGrantedListener> = new Set<TokenGrantedListener>();

export function onGoogleDriveTokenGranted(listener: TokenGrantedListener): () => void {
  tokenGrantedListeners.add(listener);
  return (): void => {
    tokenGrantedListeners.delete(listener);
  };
}

async function notifyTokenGranted(accessToken: string): Promise<void> {
  await Promise.all(
    [...tokenGrantedListeners].map((listener: TokenGrantedListener) =>
      listener(accessToken).catch((error: unknown) => {
        console.warn("[google-drive] Fallo al procesar el token concedido:", error);
      }),
    ),
  );
}

export interface GoogleDriveTokenOptions {
  /** Muestra siempre el selector de cuentas de Google (para cambiar de cuenta). */
  selectAccount?: boolean;
}

/** El usuario cerró o rechazó la ventana de Google: no es un error que mostrar. */
export class GoogleDriveCancelledError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GoogleDriveCancelledError";
  }
}

export function isGoogleDriveCancellation(error: unknown): boolean {
  return error instanceof GoogleDriveCancelledError;
}

/** Tipos de error de Google Identity Services que equivalen a cancelar. */
const CANCELLATION_ERROR_TYPES: ReadonlySet<string> = new Set<string>(["popup_closed", "popup_failed_to_open"]);
const CANCELLATION_RESPONSE_ERRORS: ReadonlySet<string> = new Set<string>(["access_denied"]);

/**
 * Pide un token de acceso de Google con el scope `drive.file`. Reutiliza el
 * token de la pestaña (también tras recargarla) hasta que caduca; si una
 * llamada a la API falla por 401, hay que llamar a
 * `clearGoogleDriveAccessToken` y reintentar.
 */
export async function getGoogleDriveAccessToken(options: GoogleDriveTokenOptions = {}): Promise<string> {
  const vigente: string | null = tokenVigente();
  if (vigente && !options.selectAccount) return vigente;

  await ensureGoogleIdentityLoaded();
  const clientId = getGoogleOAuthClientId();

  const accessToken: string = await new Promise<string>((resolve, reject) => {
    const tokenClient = window.google!.accounts.oauth2.initTokenClient({
      client_id: clientId,
      scope: DRIVE_FILE_SCOPE,
      callback: (response) => {
        if (response.error && CANCELLATION_RESPONSE_ERRORS.has(response.error)) {
          reject(new GoogleDriveCancelledError(`Autorización de Google cancelada (${response.error}).`));
          return;
        }
        if (response.error || !response.access_token) {
          reject(new Error("No se pudo autorizar el acceso a Google Drive."));
          return;
        }
        guardarToken(response.access_token, (response as GoogleTokenCaducidad).expires_in);
        resolve(response.access_token);
      },
      error_callback: (error) => {
        if (error?.type && CANCELLATION_ERROR_TYPES.has(error.type)) {
          reject(new GoogleDriveCancelledError(error.message ?? "Ventana de Google cerrada."));
          return;
        }
        reject(
          new Error(
            error?.message ?? "No se pudo autorizar el acceso a Google Drive.",
          ),
        );
      },
    });
    tokenClient.requestAccessToken(options.selectAccount ? { prompt: "select_account" } : undefined);
  });
  await notifyTokenGranted(accessToken);
  return accessToken;
}

/** Token ya concedido y sin caducar, sin abrir ninguna ventana (para sincronizar en segundo plano). */
export function peekGoogleDriveAccessToken(): string | null {
  return tokenVigente();
}

export function clearGoogleDriveAccessToken(): void {
  cachedToken = null;
  tokenLeidoDeSesion = true;
  escribirTokenEnSesion(null);
}

const URL_REVOCAR: string = "https://oauth2.googleapis.com/revoke";

/**
 * Retira en Google el permiso de Drive concedido a la app y olvida el token.
 * Sin token vigente solo se olvida (el permiso caduca solo y se puede quitar en
 * myaccount.google.com/permissions). Nunca lanza.
 */
export async function revokeGoogleDriveAccess(): Promise<void> {
  const token: string | null = tokenVigente();
  clearGoogleDriveAccessToken();
  if (!token) {
    return;
  }
  try {
    // `revoke` de Google Identity Services; se tipa aparte para no cambiar la forma global de `window.google`.
    const oauth2: { revoke?: (accessToken: string, done: () => void) => void } | undefined = window.google?.accounts
      ?.oauth2 as { revoke?: (accessToken: string, done: () => void) => void } | undefined;
    const revocar: ((accessToken: string, done: () => void) => void) | undefined = oauth2?.revoke?.bind(oauth2);
    if (revocar) {
      await new Promise<void>((resolve: () => void) => revocar(token, resolve));
      return;
    }
    await fetch(URL_REVOCAR, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }).toString(),
    });
  } catch (error: unknown) {
    console.warn("[google-drive] No se pudo revocar el permiso:", error);
  }
}

/** Error de la API de Drive con su código HTTP (401 = token caducado). */
export class GoogleDriveHttpError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
    this.name = "GoogleDriveHttpError";
  }
}

const MULTIPART_BOUNDARY: string = "-------drive-upload-boundary";

/** Cuerpo `multipart/related` con metadatos JSON y contenido, como pide la API de subida de Drive. */
function buildMultipartBody(metadata: Readonly<Record<string, unknown>>, content: string, mimeType: string): string {
  return (
    `--${MULTIPART_BOUNDARY}\r\n` +
    "Content-Type: application/json; charset=UTF-8\r\n\r\n" +
    `${JSON.stringify(metadata)}\r\n` +
    `--${MULTIPART_BOUNDARY}\r\n` +
    `Content-Type: ${mimeType}\r\n\r\n` +
    `${content}\r\n` +
    `--${MULTIPART_BOUNDARY}--`
  );
}

/** Sobrescribe contenido y nombre de un archivo de Drive en una sola petición. */
export async function updateDriveFileWithName(
  accessToken: string,
  fileId: string,
  fileName: string,
  content: string,
  mimeType: string,
): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=multipart`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${MULTIPART_BOUNDARY}`,
      },
      body: buildMultipartBody({ name: fileName }, content, mimeType),
    },
  );

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo actualizar el archivo en Google Drive.", response.status);
  }
}

/**
 * Crea un archivo nuevo en Drive y devuelve su id/nombre para poder actualizarlo
 * después. Sin `folderId`, el archivo queda en la raíz de "Mi unidad".
 */
/**
 * Crea una carpeta en Drive. Sin `parentId` queda en la raíz de "Mi unidad".
 * Con el scope `drive.file` la app puede luego crear archivos dentro.
 */
export async function createDriveFolder(
  accessToken: string,
  folderName: string,
  parentId?: string,
): Promise<DrivePickedFile> {
  const metadata: { name: string; mimeType: string; parents?: string[] } = parentId
    ? { name: folderName, mimeType: FOLDER_MIME_TYPE, parents: [parentId] }
    : { name: folderName, mimeType: FOLDER_MIME_TYPE };
  const response = await fetch("https://www.googleapis.com/drive/v3/files?fields=id,name", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(metadata),
  });

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo crear la carpeta en Google Drive.", response.status);
  }
  return (await response.json()) as DrivePickedFile;
}

export async function createDriveFile(
  accessToken: string,
  fileName: string,
  content: string,
  mimeType: string,
  folderId?: string,
): Promise<DrivePickedFile> {
  const metadata: { name: string; mimeType: string; parents?: string[] } = folderId
    ? { name: fileName, mimeType, parents: [folderId] }
    : { name: fileName, mimeType };
  const body: string = buildMultipartBody(metadata, content, mimeType);

  const response = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": `multipart/related; boundary=${MULTIPART_BOUNDARY}`,
      },
      body,
    },
  );

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo guardar el archivo en Google Drive.", response.status);
  }
  return (await response.json()) as DrivePickedFile;
}

/** Sobrescribe el contenido de un archivo de Drive ya existente (mismo id, sin crear uno nuevo). */
export async function updateDriveFile(
  accessToken: string,
  fileId: string,
  content: string,
  mimeType: string,
): Promise<void> {
  const response = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent(fileId)}?uploadType=media`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": mimeType,
      },
      body: content,
    },
  );

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo actualizar el archivo en Google Drive.", response.status);
  }
}

/** Destino de una subida binaria: un archivo que se sobrescribe o uno nuevo (en una carpeta o en la raíz). */
export type DestinoSubidaDrive = { fileId: string; fileName: string } | { fileName: string; folderId?: string };

/**
 * Sube un archivo binario (p. ej. un ZIP de cientos de MB) con la subida
 * reanudable de Drive: una petición abre la sesión con los metadatos y otra
 * envía el contenido. Crea el archivo o sobrescribe el indicado.
 */
export async function uploadDriveBlob(
  accessToken: string,
  content: Blob,
  mimeType: string,
  destination: DestinoSubidaDrive,
): Promise<DrivePickedFile> {
  const isUpdate: boolean = "fileId" in destination;
  const url: string = isUpdate
    ? `https://www.googleapis.com/upload/drive/v3/files/${encodeURIComponent((destination as { fileId: string }).fileId)}?uploadType=resumable&fields=id,name`
    : "https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id,name";
  const folderId: string | undefined = "folderId" in destination ? destination.folderId : undefined;
  const metadata: { name: string; mimeType?: string; parents?: string[] } = isUpdate
    ? { name: destination.fileName }
    : folderId
      ? { name: destination.fileName, mimeType, parents: [folderId] }
      : { name: destination.fileName, mimeType };
  const session = await fetch(url, {
    method: isUpdate ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": mimeType,
      "X-Upload-Content-Length": String(content.size),
    },
    body: JSON.stringify(metadata),
  });
  if (!session.ok) {
    throw new GoogleDriveHttpError("No se pudo guardar el archivo en Google Drive.", session.status);
  }
  const uploadUrl: string | null = session.headers.get("Location");
  if (!uploadUrl) {
    throw new Error("Google Drive no devolvió la dirección de subida.");
  }
  const upload = await fetch(uploadUrl, { method: "PUT", headers: { "Content-Type": mimeType }, body: content });
  if (!upload.ok) {
    throw new GoogleDriveHttpError("No se pudo guardar el archivo en Google Drive.", upload.status);
  }
  return (await upload.json()) as DrivePickedFile;
}

export function createDbmlFileInDrive(
  accessToken: string,
  fileName: string,
  content: string,
  folderId?: string,
): Promise<DrivePickedFile> {
  return createDriveFile(accessToken, fileName, content, DBML_MIME_TYPE, folderId);
}

export function updateDbmlFileInDrive(accessToken: string, fileId: string, content: string): Promise<void> {
  return updateDriveFile(accessToken, fileId, content, DBML_MIME_TYPE);
}

interface DocsViewInstance {
  setMimeTypes: (mimeTypes: string) => DocsViewInstance;
  setIncludeFolders: (include: boolean) => DocsViewInstance;
  setSelectFolderEnabled: (enabled: boolean) => DocsViewInstance;
}

type ConfigurarVista = (
  DocsView: new (viewId?: string) => DocsViewInstance,
  viewIds: { FOLDERS: string },
) => DocsViewInstance;

/** Abre el selector de archivos de Google filtrado por tipos MIME; `null` si se cancela. */
export function openGoogleDriveFilePicker(
  accessToken: string,
  mimeTypes: string,
  titulo: string,
): Promise<DrivePickedFile | null> {
  return showGooglePicker(accessToken, (DocsView) => new DocsView().setMimeTypes(mimeTypes), titulo);
}

/** Abre el selector de archivos DBML/SQL; resuelve `null` si el usuario cancela. */
export function openGoogleDrivePicker(accessToken: string): Promise<DrivePickedFile | null> {
  return openGoogleDriveFilePicker(
    accessToken,
    "text/plain,text/x-sql,application/octet-stream",
    "Selecciona un archivo",
  );
}

/**
 * Abre el Picker en modo carpeta. Elegir la carpeta concede a la app (scope
 * `drive.file`) permiso para crear archivos dentro. Resuelve `null` si se cancela.
 */
export function openGoogleDriveFolderPicker(accessToken: string): Promise<DrivePickedFile | null> {
  return showGooglePicker(
    accessToken,
    (DocsView, viewIds) =>
      new DocsView(viewIds.FOLDERS)
        .setMimeTypes(FOLDER_MIME_TYPE)
        .setIncludeFolders(true)
        .setSelectFolderEnabled(true),
    "Elige la carpeta de Google Drive donde guardar",
  );
}

async function showGooglePicker(
  accessToken: string,
  configurarVista: ConfigurarVista,
  titulo: string,
): Promise<DrivePickedFile | null> {
  await ensureGooglePickerLoaded();
  const apiKey = getGooglePickerApiKey();

  interface PickerResponseDoc {
    id: string;
    name: string;
  }
  interface PickerResponse {
    action: string;
    docs?: PickerResponseDoc[];
  }
  interface PickerBuilderInstance {
    addView: (view: unknown) => PickerBuilderInstance;
    setOAuthToken: (token: string) => PickerBuilderInstance;
    setDeveloperKey: (key: string) => PickerBuilderInstance;
    setAppId: (appId: string) => PickerBuilderInstance;
    setCallback: (callback: (data: PickerResponse) => void) => PickerBuilderInstance;
    setTitle: (title: string) => PickerBuilderInstance;
    build: () => { setVisible: (visible: boolean) => void };
  }

  const google = window.google as unknown as {
    picker: {
      PickerBuilder: new () => PickerBuilderInstance;
      DocsView: new (viewId?: string) => DocsViewInstance;
      ViewId: { FOLDERS: string };
      Action: { PICKED: string; CANCEL: string };
    };
  };

  // El project number (prefijo numérico del Client ID, antes del guion) es
  // obligatorio para que el Picker conceda acceso real al archivo elegido
  // bajo el scope `drive.file`; sin él, el archivo se ve y se selecciona
  // pero la descarga posterior falla con 403.
  const projectNumber: string = getGoogleOAuthClientId().split("-")[0];

  return new Promise<DrivePickedFile | null>((resolve, reject) => {
    try {
      const view: DocsViewInstance = configurarVista(google.picker.DocsView, google.picker.ViewId);
      const picker = new google.picker.PickerBuilder()
        .addView(view)
        .setTitle(titulo)
        .setOAuthToken(accessToken)
        .setDeveloperKey(apiKey)
        .setAppId(projectNumber)
        .setCallback((data: PickerResponse) => {
          if (data.action === google.picker.Action.PICKED && data.docs?.[0]) {
            resolve({ id: data.docs[0].id, name: data.docs[0].name });
          } else if (data.action === google.picker.Action.CANCEL) {
            resolve(null);
          }
        })
        .build();
      picker.setVisible(true);
    } catch {
      reject(new Error("No se pudo abrir el selector de Google Drive."));
    }
  });
}

export async function downloadDriveFileContent(
  accessToken: string,
  fileId: string,
): Promise<string> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo descargar el archivo desde Google Drive.", response.status);
  }
  return response.text();
}

/** Descarga un archivo de Drive como binario (Blob). */
export async function downloadDriveFileBlob(accessToken: string, fileId: string): Promise<Blob> {
  const response = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?alt=media`,
    { headers: { Authorization: `Bearer ${accessToken}` } },
  );

  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo descargar el archivo desde Google Drive.", response.status);
  }
  return response.blob();
}
