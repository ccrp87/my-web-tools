/**
 * Proyecto del editor guardado en IndexedDB para que recargar la página no
 * pierda el trabajo. El video, los clips y las pistas de audio (archivos) se guardan
 * aparte del estado, que cambia a menudo, para no reescribirlos en cada ajuste.
 * Todo queda en el navegador del usuario: nada se sube a un servidor.
 */

const NOMBRE_BASE: string = "editor-video";
const VERSION_BASE: number = 1;
const ALMACEN: string = "proyecto";

export type ClaveRegistro = "video" | "clips" | "pistas" | "capas" | "estado";

function abrirBase(): Promise<IDBDatabase> {
  return new Promise<IDBDatabase>((resolver: (base: IDBDatabase) => void, rechazar: (causa: unknown) => void): void => {
    if (typeof indexedDB === "undefined") {
      rechazar(new Error("IndexedDB no está disponible"));
      return;
    }
    const peticion: IDBOpenDBRequest = indexedDB.open(NOMBRE_BASE, VERSION_BASE);
    peticion.onupgradeneeded = (): void => {
      if (!peticion.result.objectStoreNames.contains(ALMACEN)) {
        peticion.result.createObjectStore(ALMACEN);
      }
    };
    peticion.onsuccess = (): void => resolver(peticion.result);
    peticion.onerror = (): void => rechazar(peticion.error);
  });
}

/** Ejecuta una operación en una transacción y espera a que termine. */
async function conAlmacen<T>(
  modo: IDBTransactionMode,
  operacion: (almacen: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const base: IDBDatabase = await abrirBase();
  try {
    return await new Promise<T>((resolver: (valor: T) => void, rechazar: (causa: unknown) => void): void => {
      const transaccion: IDBTransaction = base.transaction(ALMACEN, modo);
      const peticion: IDBRequest<T> = operacion(transaccion.objectStore(ALMACEN));
      transaccion.oncomplete = (): void => resolver(peticion.result);
      transaccion.onerror = (): void => rechazar(transaccion.error ?? peticion.error);
      transaccion.onabort = (): void => rechazar(transaccion.error ?? new Error("Transacción cancelada"));
    });
  } finally {
    base.close();
  }
}

export async function guardarRegistro(clave: ClaveRegistro, valor: unknown): Promise<void> {
  await conAlmacen<IDBValidKey>("readwrite", (almacen: IDBObjectStore): IDBRequest<IDBValidKey> => almacen.put(valor, clave));
}

export async function leerRegistro<T>(clave: ClaveRegistro): Promise<T | undefined> {
  return conAlmacen<T | undefined>("readonly", (almacen: IDBObjectStore): IDBRequest<T | undefined> => almacen.get(clave));
}

export async function borrarProyecto(): Promise<void> {
  await conAlmacen<undefined>("readwrite", (almacen: IDBObjectStore): IDBRequest<undefined> => almacen.clear());
}
