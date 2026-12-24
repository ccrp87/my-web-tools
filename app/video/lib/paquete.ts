import { strFromU8, strToU8, unzipSync, Zip, ZipDeflate, ZipPassThrough } from "fflate";
import type { FlateError } from "fflate";
import type { IdHerramienta } from "../herramientas/tipos";
import type { Capa, CapaImagen, CapaVideo } from "./capas";
import { completarEdicion } from "./edicion";
import type { ClipUnido, Edicion, PistaAudio } from "./edicion";

/**
 * Proyecto del editor empaquetado en un archivo `.vproy`: un ZIP (sin la
 * extensión .zip) cuyo primer archivo es `mimetype`, seguido de
 * `proyecto.json` comprimido y, si se incluyen, el video y los demás archivos
 * sin recomprimir. Sin los archivos queda solo la huella de cada uno para
 * reconocerlos al abrir el proyecto en este u otro equipo.
 */

export const TIPO_VPROY: string = "application/vnd.mywebtools.vproy+zip";
export const EXTENSION_VPROY: string = ".vproy";
export const VERSION_FORMATO: number = 1;

const ARCHIVO_TIPO: string = "mimetype";
const ARCHIVO_PROYECTO: string = "proyecto.json";
const CARPETA_MEDIOS: string = "medios/";
/** Trozo de la huella parcial y de la lectura al empaquetar. */
const TROZO: number = 1024 * 1024;

/** Proyecto abierto en el editor: el video, la edición, el tramo y la herramienta. */
export interface ProyectoVideo {
  archivo: File;
  edicion: Edicion;
  inicio: number;
  fin: number;
  herramienta: IdHerramienta;
}

/** Archivo que usa el proyecto (video, clip, pista o capa), descrito en `proyecto.json`. */
export interface MedioProyecto {
  ref: string;
  nombre: string;
  tipo: string;
  tamano: number;
  /** Tamaño y SHA-256 de tres trozos de 1 MB (inicio, mitad y final). */
  huella: string;
  /** El archivo va dentro del paquete. */
  incluido: boolean;
}

type ConRef<T> = Omit<T, "archivo"> & { archivo: string };
type CapaJson = Exclude<Capa, CapaImagen | CapaVideo> | ConRef<CapaImagen> | ConRef<CapaVideo>;

interface EdicionJson extends Omit<Edicion, "clips" | "pistasAudio" | "capas"> {
  clips: ConRef<ClipUnido>[];
  pistasAudio: ConRef<PistaAudio>[];
  capas: CapaJson[];
}

export interface ProyectoJson {
  formato: number;
  medios: MedioProyecto[];
  /** Referencia del video abierto. */
  video: string;
  edicion: EdicionJson;
  inicio: number;
  fin: number;
  herramienta: IdHerramienta;
}

const huellas: WeakMap<Blob, Promise<string>> = new WeakMap<Blob, Promise<string>>();

function hexadecimal(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes), (byte: number): string => byte.toString(16).padStart(2, "0")).join("");
}

/** Huella parcial: tamaño + SHA-256 del inicio, la mitad y el final (o del archivo entero si es pequeño). */
export function huellaArchivo(archivo: Blob): Promise<string> {
  const guardada: Promise<string> | undefined = huellas.get(archivo);
  if (guardada) {
    return guardada;
  }
  const tamano: number = archivo.size;
  const mitad: number = Math.floor(tamano / 2 - TROZO / 2);
  const trozos: Blob[] =
    tamano <= 3 * TROZO ? [archivo] : [archivo.slice(0, TROZO), archivo.slice(mitad, mitad + TROZO), archivo.slice(tamano - TROZO)];
  const calculo: Promise<string> = new Blob(trozos)
    .arrayBuffer()
    .then((datos: ArrayBuffer): Promise<ArrayBuffer> => crypto.subtle.digest("SHA-256", datos))
    .then((resumen: ArrayBuffer): string => `${tamano}-${hexadecimal(resumen)}`);
  huellas.set(archivo, calculo);
  return calculo;
}

/** Todos los archivos del proyecto, sin repetir, con su referencia (`m0`, `m1`…). */
export function archivosDelProyecto(proyecto: ProyectoVideo): Map<File, string> {
  const refs: Map<File, string> = new Map<File, string>();
  const anotar = (archivo: File): void => {
    if (!refs.has(archivo)) {
      refs.set(archivo, `m${refs.size}`);
    }
  };
  anotar(proyecto.archivo);
  proyecto.edicion.clips.forEach((clip: ClipUnido): void => anotar(clip.archivo));
  proyecto.edicion.pistasAudio.forEach((pista: PistaAudio): void => anotar(pista.archivo));
  proyecto.edicion.capas.forEach((capa: Capa): void => {
    if (capa.tipo === "imagen" || capa.tipo === "video") {
      anotar(capa.archivo);
    }
  });
  return refs;
}

/** Tamaño total de los archivos del proyecto, en bytes. */
export function tamanoMedios(proyecto: ProyectoVideo): number {
  return [...archivosDelProyecto(proyecto).keys()].reduce((total: number, archivo: File): number => total + archivo.size, 0);
}

/** `proyecto.json` del proyecto, con cada archivo cambiado por su referencia. */
export async function describirProyecto(proyecto: ProyectoVideo, conMedios: boolean): Promise<ProyectoJson> {
  const refs: Map<File, string> = archivosDelProyecto(proyecto);
  const ref = (archivo: File): string => refs.get(archivo) ?? "";
  const medios: MedioProyecto[] = await Promise.all(
    [...refs].map(
      async ([archivo, id]: [File, string]): Promise<MedioProyecto> => ({
        ref: id,
        nombre: archivo.name,
        tipo: archivo.type,
        tamano: archivo.size,
        huella: await huellaArchivo(archivo),
        incluido: conMedios,
      }),
    ),
  );
  const { clips, pistasAudio, capas, ...resto } = proyecto.edicion;
  return {
    formato: VERSION_FORMATO,
    medios,
    video: ref(proyecto.archivo),
    edicion: {
      ...resto,
      clips: clips.map((clip: ClipUnido): ConRef<ClipUnido> => ({ ...clip, archivo: ref(clip.archivo) })),
      pistasAudio: pistasAudio.map((pista: PistaAudio): ConRef<PistaAudio> => ({ ...pista, archivo: ref(pista.archivo) })),
      capas: capas.map((capa: Capa): CapaJson => (capa.tipo === "imagen" || capa.tipo === "video" ? { ...capa, archivo: ref(capa.archivo) } : capa)),
    },
    inicio: proyecto.inicio,
    fin: proyecto.fin,
    herramienta: proyecto.herramienta,
  };
}

/** Nombre del archivo dentro de la carpeta de medios: la referencia evita choques entre nombres iguales. */
function rutaMedio(medio: MedioProyecto): string {
  return `${CARPETA_MEDIOS}${medio.ref}-${medio.nombre.replace(/[/\\]/g, "_")}`;
}

/**
 * Empaqueta el proyecto como `.vproy`. Con `conMedios` incluye el video, los
 * clips, las pistas y las imágenes o videos de las capas tal cual (sin
 * recomprimir); se leen por trozos para no duplicar en memoria un video grande.
 */
export async function empaquetarProyecto(proyecto: ProyectoVideo, conMedios: boolean): Promise<Blob> {
  const descripcion: ProyectoJson = await describirProyecto(proyecto, conMedios);
  const partes: Uint8Array[] = [];
  let terminado: (paquete: Blob) => void = (): void => undefined;
  let fallido: (causa: unknown) => void = (): void => undefined;
  const resultado: Promise<Blob> = new Promise<Blob>((resolver: (paquete: Blob) => void, rechazar: (causa: unknown) => void): void => {
    terminado = resolver;
    fallido = rechazar;
  });
  const zip: Zip = new Zip((error: FlateError | null, datos: Uint8Array, final: boolean): void => {
    if (error) {
      fallido(error);
      return;
    }
    partes.push(datos);
    if (final) {
      terminado(new Blob(partes as BlobPart[], { type: TIPO_VPROY }));
    }
  });
  const tipo: ZipPassThrough = new ZipPassThrough(ARCHIVO_TIPO);
  zip.add(tipo);
  tipo.push(strToU8(TIPO_VPROY), true);
  const json: ZipDeflate = new ZipDeflate(ARCHIVO_PROYECTO, { level: 6 });
  zip.add(json);
  json.push(strToU8(JSON.stringify(descripcion)), true);
  if (conMedios) {
    const porRef: Map<string, File> = new Map<string, File>(
      [...archivosDelProyecto(proyecto)].map(([archivo, ref]: [File, string]): [string, File] => [ref, archivo]),
    );
    for (const medio of descripcion.medios) {
      const archivo: File | undefined = porRef.get(medio.ref);
      if (!archivo) {
        continue;
      }
      const entrada: ZipPassThrough = new ZipPassThrough(rutaMedio(medio));
      zip.add(entrada);
      if (archivo.size === 0) {
        entrada.push(new Uint8Array(0), true);
      }
      for (let desde: number = 0; desde < archivo.size; desde += 4 * TROZO) {
        const hasta: number = Math.min(archivo.size, desde + 4 * TROZO);
        entrada.push(new Uint8Array(await archivo.slice(desde, hasta).arrayBuffer()), hasta >= archivo.size);
      }
    }
  }
  zip.end();
  return resultado;
}

/** Proyecto leído de un `.vproy`: la descripción y los archivos que traía dentro. */
export interface PaqueteAbierto {
  descripcion: ProyectoJson;
  incluidos: Map<string, File>;
}

/** Lee un `.vproy`; lanza un error con un mensaje para el usuario si no lo es o es de una versión más nueva. */
export async function abrirPaquete(paquete: Blob): Promise<PaqueteAbierto> {
  let entradas: Record<string, Uint8Array>;
  try {
    entradas = unzipSync(new Uint8Array(await paquete.arrayBuffer()));
  } catch {
    throw new Error("El archivo no es un proyecto de video (.vproy) válido.");
  }
  const tipo: Uint8Array | undefined = entradas[ARCHIVO_TIPO];
  const json: Uint8Array | undefined = entradas[ARCHIVO_PROYECTO];
  if (!tipo || strFromU8(tipo) !== TIPO_VPROY || !json) {
    throw new Error("El archivo no es un proyecto de video (.vproy) válido.");
  }
  const descripcion: ProyectoJson = JSON.parse(strFromU8(json)) as ProyectoJson;
  if (typeof descripcion.formato !== "number" || descripcion.formato > VERSION_FORMATO) {
    throw new Error("El proyecto se guardó con una versión más nueva del editor. Recarga la página e inténtalo de nuevo.");
  }
  const incluidos: Map<string, File> = new Map<string, File>();
  for (const medio of descripcion.medios) {
    const datos: Uint8Array | undefined = medio.incluido ? entradas[rutaMedio(medio)] : undefined;
    if (datos) {
      incluidos.set(medio.ref, new File([datos as BlobPart], medio.nombre, { type: medio.tipo }));
    }
  }
  return { descripcion, incluidos };
}

/** Archivo elegido por el usuario para un medio que no venía en el paquete. */
export interface ArchivoEmparejado {
  archivo: File;
  /** La huella coincide; si no, solo coincide el nombre y se avisa. */
  exacto: boolean;
}

/**
 * Empareja los medios que faltan con los archivos elegidos: primero por huella
 * (solo se calcula a los del mismo tamaño) y, si no, por nombre.
 */
export async function emparejarArchivos(
  faltan: readonly MedioProyecto[],
  candidatos: readonly File[],
): Promise<Map<string, ArchivoEmparejado>> {
  const emparejados: Map<string, ArchivoEmparejado> = new Map<string, ArchivoEmparejado>();
  const usados: Set<File> = new Set<File>();
  for (const medio of faltan) {
    for (const candidato of candidatos) {
      if (!usados.has(candidato) && candidato.size === medio.tamano && (await huellaArchivo(candidato)) === medio.huella) {
        emparejados.set(medio.ref, { archivo: candidato, exacto: true });
        usados.add(candidato);
        break;
      }
    }
  }
  for (const medio of faltan) {
    if (emparejados.has(medio.ref)) {
      continue;
    }
    const porNombre: File | undefined = candidatos.find((candidato: File): boolean => !usados.has(candidato) && candidato.name === medio.nombre);
    if (porNombre) {
      emparejados.set(medio.ref, { archivo: porNombre, exacto: false });
      usados.add(porNombre);
    }
  }
  return emparejados;
}

/**
 * Proyecto listo para abrir con los archivos de `archivos` (por referencia).
 * Lo que use un archivo que falta (clip, pista o capa) se quita; sin el video
 * principal devuelve `null`.
 */
export function rearmarProyecto(descripcion: ProyectoJson, archivos: ReadonlyMap<string, File>): ProyectoVideo | null {
  const video: File | undefined = archivos.get(descripcion.video);
  if (!video) {
    return null;
  }
  const { clips, pistasAudio, capas, ...resto } = descripcion.edicion;
  const conArchivo = <T extends { archivo: string }>(elemento: T): (Omit<T, "archivo"> & { archivo: File }) | null => {
    const archivo: File | undefined = archivos.get(elemento.archivo);
    return archivo ? { ...elemento, archivo } : null;
  };
  const presentes = <T>(lista: readonly (T | null)[]): T[] => lista.filter((elemento: T | null): elemento is T => elemento !== null);
  return {
    archivo: video,
    edicion: completarEdicion({
      ...resto,
      clips: presentes(clips.map(conArchivo)) as ClipUnido[],
      pistasAudio: presentes(pistasAudio.map(conArchivo)) as PistaAudio[],
      capas: presentes(capas.map((capa: CapaJson): Capa | null => (capa.tipo === "imagen" || capa.tipo === "video" ? (conArchivo(capa) as Capa | null) : capa))),
    }),
    inicio: descripcion.inicio,
    fin: descripcion.fin,
    herramienta: descripcion.herramienta,
  };
}

/** Nombre del `.vproy` a partir del video: «paseo.mp4» → «paseo.vproy». */
export function nombrePaquete(nombreVideo: string): string {
  const base: string = nombreVideo.replace(/\.[^.]+$/, "").trim();
  return `${base.length > 0 ? base : "proyecto"}${EXTENSION_VPROY}`;
}
