import { huellaArchivo } from "./paquete";

/**
 * Archivos de este equipo que el editor puede volver a abrir sin que el
 * usuario los busque: en Chrome y Edge se guarda, por huella, el manejador
 * (`FileSystemFileHandle`) de cada archivo elegido con el selector del sistema.
 * Al abrir un proyecto «solo ajustes» basta un clic para dar permiso de
 * lectura. Firefox y Safari no tienen esta API: allí se eligen a mano.
 */

/** Lo mínimo de la File System Access API que se usa (aún no está en los tipos de TypeScript). */
interface ManejadorArchivo {
  kind: "file";
  name: string;
  getFile: () => Promise<File>;
  queryPermission?: (opciones: { mode: "read" }) => Promise<PermissionState>;
  requestPermission?: (opciones: { mode: "read" }) => Promise<PermissionState>;
}

interface ManejadorCarpeta {
  kind: "directory";
  name: string;
  values: () => AsyncIterable<ManejadorArchivo | ManejadorCarpeta>;
}

interface TipoSelector {
  description: string;
  accept: Record<string, string[]>;
}

interface VentanaConSelectores {
  showOpenFilePicker?: (opciones?: { multiple?: boolean; types?: TipoSelector[]; excludeAcceptAllOption?: boolean }) => Promise<ManejadorArchivo[]>;
  showDirectoryPicker?: (opciones?: { mode?: "read" }) => Promise<ManejadorCarpeta>;
}

const NOMBRE_BASE: string = "editor-video-archivos";
const ALMACEN: string = "manejadores";
/** Profundidad máxima al buscar dentro de una carpeta elegida. */
const PROFUNDIDAD_CARPETA: number = 4;

function selectores(): VentanaConSelectores {
  return typeof window === "undefined" ? {} : (window as unknown as VentanaConSelectores);
}

/** El navegador permite recordar archivos (Chrome y Edge). */
export function puedeRecordarArchivos(): boolean {
  return typeof selectores().showOpenFilePicker === "function" && typeof indexedDB !== "undefined";
}

export function puedeElegirCarpeta(): boolean {
  return typeof selectores().showDirectoryPicker === "function";
}

/** El usuario cerró el selector sin elegir. */
export function esCancelacion(causa: unknown): boolean {
  return causa instanceof DOMException && causa.name === "AbortError";
}

function abrirBase(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolver: (base: IDBDatabase) => void, rechazar: (causa: unknown) => void): void => {
    const peticion: IDBOpenDBRequest = indexedDB.open(NOMBRE_BASE, 1);
    peticion.onupgradeneeded = (): void => {
      peticion.result.createObjectStore(ALMACEN);
    };
    peticion.onsuccess = (): void => resolver(peticion.result);
    peticion.onerror = (): void => rechazar(peticion.error);
  });
}

async function conAlmacen<T>(modo: IDBTransactionMode, operacion: (almacen: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const base: IDBDatabase = await abrirBase();
  try {
    return await new Promise<T>((resolver: (valor: T) => void, rechazar: (causa: unknown) => void): void => {
      const transaccion: IDBTransaction = base.transaction(ALMACEN, modo);
      const peticion: IDBRequest<T> = operacion(transaccion.objectStore(ALMACEN));
      transaccion.oncomplete = (): void => resolver(peticion.result);
      transaccion.onerror = (): void => rechazar(transaccion.error ?? peticion.error);
    });
  } finally {
    base.close();
  }
}

/** Guarda los manejadores de los archivos, por huella. Si falla, solo se pierde la comodidad. */
async function recordar(pares: readonly [ManejadorArchivo, File][]): Promise<void> {
  if (!puedeRecordarArchivos() || pares.length === 0) {
    return;
  }
  try {
    for (const [manejador, archivo] of pares) {
      const huella: string = await huellaArchivo(archivo);
      await conAlmacen<IDBValidKey>("readwrite", (almacen: IDBObjectStore): IDBRequest<IDBValidKey> => almacen.put(manejador, huella));
    }
  } catch (causa: unknown) {
    console.warn("[video] no se pudieron recordar los archivos", causa);
  }
}

/** Huellas, de entre `huellas`, de las que hay un archivo recordado. */
export async function huellasRecordadas(huellas: readonly string[]): Promise<string[]> {
  if (!puedeRecordarArchivos()) {
    return [];
  }
  try {
    const claves: IDBValidKey[] = await conAlmacen<IDBValidKey[]>("readonly", (almacen: IDBObjectStore): IDBRequest<IDBValidKey[]> => almacen.getAllKeys());
    const guardadas: Set<string> = new Set<string>(claves.map(String));
    return huellas.filter((huella: string): boolean => guardadas.has(huella));
  } catch {
    return [];
  }
}

/**
 * Abre los archivos recordados de `huellas`. Debe llamarse desde un clic: pide
 * el permiso de lectura que el navegador olvida al cerrar la pestaña. Los que
 * se movieron, cambiaron o no reciben permiso no se devuelven.
 */
export async function abrirRecordados(huellas: readonly string[]): Promise<File[]> {
  const archivos: File[] = [];
  for (const huella of huellas) {
    try {
      const manejador: ManejadorArchivo | undefined = await conAlmacen<ManejadorArchivo | undefined>(
        "readonly",
        (almacen: IDBObjectStore): IDBRequest<ManejadorArchivo | undefined> => almacen.get(huella),
      );
      if (!manejador) {
        continue;
      }
      const permiso: PermissionState =
        (await manejador.queryPermission?.({ mode: "read" })) === "granted"
          ? "granted"
          : ((await manejador.requestPermission?.({ mode: "read" })) ?? "granted");
      if (permiso === "granted") {
        archivos.push(await manejador.getFile());
      }
    } catch (causa: unknown) {
      console.warn("[video] no se pudo abrir un archivo recordado", causa);
    }
  }
  return archivos;
}

/**
 * Abre el selector de archivos del sistema y recuerda los elegidos. Devuelve
 * `null` si el navegador no tiene el selector (se usa un `<input type="file">`).
 */
export async function elegirArchivos(multiple: boolean, tipos?: TipoSelector[]): Promise<File[] | null> {
  const abrir: VentanaConSelectores["showOpenFilePicker"] = selectores().showOpenFilePicker;
  if (!abrir) {
    return null;
  }
  try {
    const manejadores: ManejadorArchivo[] = await abrir({ multiple, types: tipos });
    const pares: [ManejadorArchivo, File][] = await Promise.all(
      manejadores.map(async (manejador: ManejadorArchivo): Promise<[ManejadorArchivo, File]> => [manejador, await manejador.getFile()]),
    );
    void recordar(pares);
    return pares.map(([, archivo]: [ManejadorArchivo, File]): File => archivo);
  } catch (causa: unknown) {
    if (esCancelacion(causa)) {
      return [];
    }
    throw causa;
  }
}

/**
 * Pide una carpeta y devuelve sus archivos (con subcarpetas) que cumplan
 * `interesa`, recordando cada uno. `[]` si se cancela.
 */
export async function archivosDeCarpeta(interesa: (archivo: File) => boolean): Promise<File[]> {
  const elegir: VentanaConSelectores["showDirectoryPicker"] = selectores().showDirectoryPicker;
  if (!elegir) {
    return [];
  }
  let carpeta: ManejadorCarpeta;
  try {
    carpeta = await elegir({ mode: "read" });
  } catch (causa: unknown) {
    if (esCancelacion(causa)) {
      return [];
    }
    throw causa;
  }
  const pares: [ManejadorArchivo, File][] = [];
  const recorrer = async (actual: ManejadorCarpeta, profundidad: number): Promise<void> => {
    for await (const entrada of actual.values()) {
      if (entrada.kind === "file") {
        const archivo: File = await entrada.getFile();
        if (interesa(archivo)) {
          pares.push([entrada, archivo]);
        }
      } else if (profundidad < PROFUNDIDAD_CARPETA) {
        await recorrer(entrada, profundidad + 1);
      }
    }
  };
  await recorrer(carpeta, 1);
  void recordar(pares);
  return pares.map(([, archivo]: [ManejadorArchivo, File]): File => archivo);
}
