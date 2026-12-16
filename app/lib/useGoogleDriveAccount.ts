"use client";

import { useSyncExternalStore } from "react";
import { readGoogleDriveAccount, subscribeGoogleDriveAccount } from "./googleDriveAccount";
import type { GoogleDriveAccount } from "./googleDriveAccount";

function subscribe(onChange: () => void): () => void {
  return subscribeGoogleDriveAccount(() => onChange());
}

function getServerSnapshot(): GoogleDriveAccount | null {
  return null;
}

/** Cuenta de Google Drive conectada (se actualiza sola al cambiar de cuenta). */
export function useGoogleDriveAccount(): GoogleDriveAccount | null {
  return useSyncExternalStore(subscribe, readGoogleDriveAccount, getServerSnapshot);
}
