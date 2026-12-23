/**
 * Cuenta de Google conectada a Drive. Se guarda en localStorage para saber cuál
 * es aun tras recargar la página (sin token), y se actualiza cada vez que
 * Google concede un token nuevo. Las herramientas se suscriben para reaccionar
 * a un cambio de cuenta (ocultar archivos de la cuenta anterior).
 */

import {
  clearGoogleDriveAccessToken,
  getGoogleDriveAccessToken,
  GoogleDriveHttpError,
  onGoogleDriveTokenGranted,
  revokeGoogleDriveAccess,
} from "./googleDrive";

export interface GoogleDriveAccount {
  email: string;
  displayName: string;
}

const ACCOUNT_STORAGE_KEY: string = "google-drive:account";
const ABOUT_URL: string = "https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)";

type AccountListener = (account: GoogleDriveAccount | null, previous: GoogleDriveAccount | null) => void;
const listeners: Set<AccountListener> = new Set<AccountListener>();

let cachedAccount: GoogleDriveAccount | null | undefined;

function isAccount(value: unknown): value is GoogleDriveAccount {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as GoogleDriveAccount).email === "string" &&
    typeof (value as GoogleDriveAccount).displayName === "string"
  );
}

/** Cuenta conectada por última vez en este navegador, o `null` si nunca se conectó. */
export function readGoogleDriveAccount(): GoogleDriveAccount | null {
  if (cachedAccount !== undefined) {
    return cachedAccount;
  }
  try {
    const raw: string | null = window.localStorage.getItem(ACCOUNT_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    cachedAccount = isAccount(parsed) ? parsed : null;
  } catch {
    cachedAccount = null;
  }
  return cachedAccount;
}

function storeAccount(account: GoogleDriveAccount): void {
  const previous: GoogleDriveAccount | null = readGoogleDriveAccount();
  cachedAccount = account;
  try {
    window.localStorage.setItem(ACCOUNT_STORAGE_KEY, JSON.stringify(account));
  } catch {
    // Sin almacenamiento: la cuenta solo se recuerda mientras la página esté abierta.
  }
  if (previous?.email === account.email && previous.displayName === account.displayName) {
    return;
  }
  listeners.forEach((listener: AccountListener) => listener(account, previous));
}

/** Suscribe a cambios de cuenta; devuelve la función para cancelar la suscripción. */
export function subscribeGoogleDriveAccount(listener: AccountListener): () => void {
  listeners.add(listener);
  return (): void => {
    listeners.delete(listener);
  };
}

async function fetchAccount(accessToken: string): Promise<GoogleDriveAccount> {
  const response: Response = await fetch(ABOUT_URL, { headers: { Authorization: `Bearer ${accessToken}` } });
  if (!response.ok) {
    throw new GoogleDriveHttpError("No se pudo leer la cuenta de Google Drive.", response.status);
  }
  const body: { user?: { displayName?: string; emailAddress?: string } } = (await response.json()) as {
    user?: { displayName?: string; emailAddress?: string };
  };
  const email: string = body.user?.emailAddress ?? "";
  return { email, displayName: body.user?.displayName ?? email };
}

onGoogleDriveTokenGranted(async (accessToken: string): Promise<void> => {
  storeAccount(await fetchAccount(accessToken));
});

/**
 * Desconecta Google Drive de las herramientas: retira el permiso en Google,
 * olvida el token y la cuenta, y avisa a los suscriptores con cuenta `null`.
 */
export async function disconnectGoogleDriveAccount(): Promise<void> {
  const previous: GoogleDriveAccount | null = readGoogleDriveAccount();
  await revokeGoogleDriveAccess();
  cachedAccount = null;
  try {
    window.localStorage.removeItem(ACCOUNT_STORAGE_KEY);
  } catch {
    // Sin almacenamiento: no había nada guardado.
  }
  if (previous) {
    listeners.forEach((listener: AccountListener) => listener(null, previous));
  }
}

/** Abre el selector de cuentas de Google y conecta la elegida. Lanza si el usuario cancela. */
export async function switchGoogleDriveAccount(): Promise<GoogleDriveAccount | null> {
  clearGoogleDriveAccessToken();
  await getGoogleDriveAccessToken({ selectAccount: true });
  return readGoogleDriveAccount();
}
