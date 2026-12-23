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
import { claveLocalMigrada } from "./almacenMigrado";
import { nombreConExtensionSvg } from "./svgSesion";

/** Clave de antes de que el editor pasara de /imagen/editar-svg a /imagen/editar. */
const CLAVE_CARPETA_ANTIGUA: string = "imagen:editar-svg:drive-carpeta";
const CLAVE_CARPETA: string = "imagen:editar:drive-carpeta";

/** Clave de la última carpeta, con lo guardado bajo la clave antigua ya movido. */
function claveCarpeta(): string {
  return claveLocalMigrada(CLAVE_CARPETA_ANTIGUA, CLAVE_CARPETA);
}
const NOMBRE_POR_DEFECTO: string = "dibujo";

/** Nombre del archivo en Drive: limpio y con `.svg`. */
export function nombreArchivoDrive(nombre: string): string {
  return nombreConExtensionSvg(limpiarNombreDrive(nombre, NOMBRE_POR_DEFECTO), NOMBRE_POR_DEFECTO);
}

export function leerUltimaCarpetaSvg(): DrivePickedFile | null {
  return leerUltimaCarpeta(claveCarpeta());
}

/** Sube el SVG (sobrescribe `idExistente` si sigue en Drive); `null` si se cancela la carpeta. */
export function subirSvgADrive(
  nombre: string,
  texto: string,
  idExistente: string | null,
  elegirCarpeta: DriveFolderChooser,
): Promise<DrivePickedFile | null> {
  return subirDocumentoADrive(
    { nombreArchivo: nombreArchivoDrive(nombre), contenido: texto, tipoMime: TIPO_SVG, idExistente, claveCarpeta: claveCarpeta() },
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
