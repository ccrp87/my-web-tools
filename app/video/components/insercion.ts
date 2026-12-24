import { esArchivoAudio, isAcceptedVideoFile } from "../lib/archivos";
import { leerDuracion } from "../lib/duracionVideo";
import type { ClipUnido, Edicion, PistaAudio } from "../lib/edicion";
import { siguienteId } from "../lib/lista";
import type { EstadoEdicion } from "./useEdicion";

/**
 * Añadir clips y pistas de audio a la edición, desde su panel o desde el menú
 * contextual. La duración de cada archivo se lee después y se completa con
 * `actualizar`, que no pasa por el historial.
 */

/** Contador de ids de quien inserta: sigue creciendo aunque se quiten elementos. */
export interface ContadorIds {
  current: number;
}

/** Inserta los videos de `archivos` como clips que entran en `posicion` (`null`: al final). Devuelve cuántos. */
export function insertarClips(estado: EstadoEdicion, archivos: readonly File[], posicion: number | null, contador: ContadorIds): number {
  const clips: readonly ClipUnido[] = estado.edicion.clips;
  // Los ids siguen al mayor existente: tras recargar la página no se repiten.
  contador.current = siguienteId(clips, contador.current);
  const nuevos: ClipUnido[] = archivos.filter(isAcceptedVideoFile).map(
    (archivo: File): ClipUnido => ({ id: contador.current++, archivo, duracion: null, posicion }),
  );
  if (nuevos.length === 0) {
    return 0;
  }
  estado.cambiar({ clips: [...clips, ...nuevos] });
  for (const nuevo of nuevos) {
    void leerDuracion(nuevo.archivo).then((duracion: number | null): void =>
      estado.actualizar(
        (actual: Edicion): Edicion => ({
          ...actual,
          clips: actual.clips.map((clip: ClipUnido): ClipUnido => (clip.id === nuevo.id ? { ...clip, duracion } : clip)),
        }),
      ),
    );
  }
  return nuevos.length;
}

/** Inserta los audios de `archivos` como pistas que empiezan en `posicion`. Devuelve cuántas. */
export function insertarPistas(estado: EstadoEdicion, archivos: readonly File[], posicion: number, contador: ContadorIds): number {
  const pistas: readonly PistaAudio[] = estado.edicion.pistasAudio;
  contador.current = siguienteId(pistas, contador.current);
  // Un mismo evento repetido trae los mismos objetos File: no se añaden dos veces.
  // Elegir otra vez el archivo en el disco crea un File nuevo y sí se añade.
  const yaAnadidos: ReadonlySet<File> = new Set<File>(pistas.map((pista: PistaAudio): File => pista.archivo));
  const nuevas: PistaAudio[] = archivos.filter((archivo: File): boolean => esArchivoAudio(archivo) && !yaAnadidos.has(archivo)).map(
    (archivo: File): PistaAudio => ({
      id: contador.current++,
      archivo,
      duracion: null,
      posicion,
      volumen: 1,
      atenuarOriginal: true,
      recorteInicio: 0,
      recorteFin: null,
    }),
  );
  if (nuevas.length === 0) {
    return 0;
  }
  estado.cambiar({ pistasAudio: [...pistas, ...nuevas] });
  for (const nueva of nuevas) {
    void leerDuracion(nueva.archivo).then((duracion: number | null): void =>
      estado.actualizar(
        (actual: Edicion): Edicion => ({
          ...actual,
          pistasAudio: actual.pistasAudio.map((pista: PistaAudio): PistaAudio => (pista.id === nueva.id ? { ...pista, duracion } : pista)),
        }),
      ),
    );
  }
  return nuevas.length;
}
