"use client";

import { useDriveFolderChooser as useSharedDriveFolderChooser } from "@/app/lib/useDriveFolderChooser";
import type { DriveFolderChooserHandle, DriveFolderChooserOptions } from "@/app/lib/useDriveFolderChooser";
import { readLastDriveFolder } from "./lib/googleDriveBoards";

export type { DriveFolderChooserHandle };

const PIZARRA_FOLDER_OPTIONS: DriveFolderChooserOptions = {
  readLastFolder: readLastDriveFolder,
  defaultFolderName: "Pizarras",
  description: "Después la pizarra se sincroniza sola en ese archivo.",
  logPrefix: "pizarra",
};

/** Selector de carpeta de Drive con los textos de la pizarra. */
export function useDriveFolderChooser(): DriveFolderChooserHandle {
  return useSharedDriveFolderChooser(PIZARRA_FOLDER_OPTIONS);
}
