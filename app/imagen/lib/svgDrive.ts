/**
 * Guardar y abrir SVG en Google Drive desde el editor. El archivo queda
 * vinculado al documento y se sobrescribe con cada cambio (trabajo en línea).
 */

import {
  abrirDocumentoDeDrive,
  leerUltimaCarpeta,
  limpiarNombreDrive,
  sincronizarDocumentoEnDrive,
  subirDocumentoADrive,
} from "../../lib/googleDriveDocumento";
import type { ArchivoDescargado, ResultadoSincronizacion } from "../../lib/googleDriveDocumento";
import type { DrivePickedFile } from "../../lib/googleDrive";
import type { DriveFolderChooser } from "../../lib/useDriveFolderChooser";
import { TIPO_SVG } from "./svg";
import { nombreConExtensionSvg } from "./svgSesion";

const CLAVE_CARPETA: string = "imagen:editar-svg:drive-carpeta";
const NOMBRE_POR_DEFECTO: string = "dibujo";

/** Nombre del archivo en Drive: limpio y con `.svg`. */
export function nombreArchivoDrive(nombre: string): string {
  return nombreConExtensionSvg(limpiarNombreDrive(nombre, NOMBRE_POR_DEFECTO), NOMBRE_POR_DEFECTO);
}

export function leerUltimaCarpetaSvg(): DrivePickedFile | null {
  return leerUltimaCarpeta(CLAVE_CARPETA);
}

/** Sube el SVG (sobrescribe `idExistente` si sigue en Drive); `null` si se cancela la carpeta. */
export function subirSvgADrive(
  nombre: string,
  texto: string,
  idExistente: string | null,
  elegirCarpeta: DriveFolderChooser,
): Promise<DrivePickedFile | null> {
  return subirDocumentoADrive(
    { nombreArchivo: nombreArchivoDrive(nombre), contenido: texto, tipoMime: TIPO_SVG, idExistente, claveCarpeta: CLAVE_CARPETA },
    elegirCarpeta,
  );
}

export function sincronizarSvgEnDrive(
  idArchivo: string,
  nombre: string,
  texto: string,
  interactivo: boolean,
): Promise<ResultadoSincronizacion> {
  return sincronizarDocumentoEnDrive(idArchivo, nombreArchivoDrive(nombre), texto, TIPO_SVG, interactivo);
}

export function abrirSvgDeDrive(): Promise<ArchivoDescargado | null> {
  return abrirDocumentoDeDrive(TIPO_SVG, "Elige el SVG de Google Drive");
}
