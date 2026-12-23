/**
 * Sesión del editor de SVG guardada en el navegador: el documento abierto
 * sobrevive a recargar la página (F5) y recuerda su archivo de Google Drive.
 */

import { claveLocalMigrada } from "./almacenMigrado";

/** Clave de antes de que el editor pasara de /imagen/editar-svg a /imagen/editar. */
const CLAVE_SESION_ANTIGUA: string = "imagen:editar-svg:sesion";
const CLAVE_SESION: string = "imagen:editar:sesion";
const EXTENSION_SVG: RegExp = /\.svg$/i;

export interface SesionSvg {
  nombre: string;
  texto: string;
  /** Archivo de Google Drive vinculado (se sincroniza solo), o `null`. */
  idDrive: string | null;
  /** Hay cambios que aún no llegaron a Drive. */
  pendienteDrive: boolean;
  /** Fecha del último guardado (ms). */
  actualizado: number;
}

function esTexto(valor: unknown): valor is string {
  return typeof valor === "string";
}

/** Valida lo leído del almacenamiento; `null` si no es una sesión utilizable. */
export function parsearSesion(crudo: unknown): SesionSvg | null {
  if (typeof crudo !== "object" || crudo === null) {
    return null;
  }
  const datos: Record<string, unknown> = crudo as Record<string, unknown>;
  if (!esTexto(datos.nombre) || !esTexto(datos.texto) || datos.texto.trim() === "") {
    return null;
  }
  return {
    nombre: datos.nombre,
    texto: datos.texto,
    idDrive: esTexto(datos.idDrive) && datos.idDrive !== "" ? datos.idDrive : null,
    pendienteDrive: datos.pendienteDrive === true,
    actualizado: typeof datos.actualizado === "number" ? datos.actualizado : 0,
  };
}

export function leerSesion(): SesionSvg | null {
  try {
    const crudo: string | null = window.localStorage.getItem(claveLocalMigrada(CLAVE_SESION_ANTIGUA, CLAVE_SESION));
    return crudo ? parsearSesion(JSON.parse(crudo)) : null;
  } catch {
    return null;
  }
}

/** Guarda la sesión; `false` si el navegador no lo permite (modo privado, cuota llena). */
export function escribirSesion(sesion: SesionSvg): boolean {
  try {
    window.localStorage.setItem(CLAVE_SESION, JSON.stringify(sesion));
    return true;
  } catch {
    return false;
  }
}

export function borrarSesion(): void {
  try {
    window.localStorage.removeItem(CLAVE_SESION);
  } catch {
    // Sin almacenamiento: no había nada que borrar.
  }
}

/** Nombre de archivo con extensión `.svg` a partir del nombre que escribe el usuario. */
export function nombreConExtensionSvg(nombre: string, porDefecto: string): string {
  const limpio: string = nombre.trim();
  const base: string = limpio.length > 0 ? limpio : porDefecto;
  return EXTENSION_SVG.test(base) ? base : `${base}.svg`;
}

/** Nombre sin la extensión `.svg`, para mostrarlo y editarlo. */
export function nombreSinExtension(nombre: string): string {
  return nombre.replace(EXTENSION_SVG, "");
}

/** SVG vacío de `ancho` × `alto` (enteros positivos). */
export function crearSvgVacio(ancho: number, alto: number): string {
  const a: number = Math.max(1, Math.round(ancho));
  const h: number = Math.max(1, Math.round(alto));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${a}" height="${h}" viewBox="0 0 ${a} ${h}">\n</svg>`;
}
