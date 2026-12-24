"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { IdHerramienta } from "../herramientas/tipos";
import { leerDuracion } from "../lib/duracionVideo";
import { completarEdicion, completarPista } from "../lib/edicion";
import type { ClipUnido, Edicion, PistaAudio } from "../lib/edicion";
import type { Capa } from "../lib/capas";
import { borrarProyecto, guardarRegistro, leerRegistro } from "../lib/proyectoGuardado";

/** Espera tras el último ajuste antes de guardar el estado. */
const ESPERA_GUARDADO_MS: number = 400;

const AVISO_SIN_ESPACIO: string =
  "No se pudo guardar el proyecto en el navegador (falta espacio o está bloqueado): si recargas la página se perderá.";

/** Estado ligero que se guarda en cada ajuste; los archivos van en registros aparte. */
interface EstadoGuardado {
  edicion: Omit<Edicion, "clips" | "pistasAudio" | "capas">;
  inicio: number;
  fin: number;
  herramienta: IdHerramienta;
}

/** Proyecto recuperado al abrir la página. */
export interface ProyectoRecuperado {
  archivo: File;
  edicion: Edicion;
  inicio: number;
  fin: number;
  herramienta: IdHerramienta;
}

interface OpcionesProyecto {
  archivo: File | null;
  edicion: Edicion;
  inicio: number;
  fin: number;
  herramienta: IdHerramienta;
  /** Se llama una vez, al abrir la página, si había un proyecto guardado y aún no se abrió otro video. */
  onRecuperar: (proyecto: ProyectoRecuperado) => void;
}

export interface ProyectoGuardado {
  /** Motivo por el que no se pudo guardar, o `null`. */
  aviso: string | null;
  /** Olvida el proyecto guardado (al cerrar el video). */
  olvidar: () => void;
}

async function leerProyecto(): Promise<ProyectoRecuperado | null> {
  const archivo: File | undefined = await leerRegistro<File>("video");
  const estado: EstadoGuardado | undefined = await leerRegistro<EstadoGuardado>("estado");
  if (!archivo || !estado) {
    return null;
  }
  const guardados: readonly ClipUnido[] = (await leerRegistro<readonly ClipUnido[]>("clips")) ?? [];
  // Un clip guardado antes de conocer su duración se vuelve a medir.
  const clips: ClipUnido[] = await Promise.all(
    guardados.map(
      async (clip: ClipUnido): Promise<ClipUnido> =>
        clip.duracion === null ? { ...clip, duracion: await leerDuracion(clip.archivo) } : clip,
    ),
  );
  const pistasGuardadas: readonly PistaAudio[] = (await leerRegistro<readonly PistaAudio[]>("pistas")) ?? [];
  const pistasAudio: PistaAudio[] = await Promise.all(
    pistasGuardadas.map(completarPista).map(
      async (pista: PistaAudio): Promise<PistaAudio> =>
        pista.duracion === null ? { ...pista, duracion: await leerDuracion(pista.archivo) } : pista,
    ),
  );
  const capas: readonly Capa[] = (await leerRegistro<readonly Capa[]>("capas")) ?? [];
  return { archivo, edicion: completarEdicion({ ...estado.edicion, clips, pistasAudio, capas }), inicio: estado.inicio, fin: estado.fin, herramienta: estado.herramienta };
}

/**
 * Guarda en IndexedDB el video abierto, sus clips, las pistas de audio, las capas y la
 * edición, y los recupera al recargar la página. Los archivos solo se escriben
 * cuando cambian; el resto del estado, poco después de cada ajuste.
 */
export function useProyectoGuardado({ archivo, edicion, inicio, fin, herramienta, onRecuperar }: OpcionesProyecto): ProyectoGuardado {
  const [aviso, setAviso] = useState<string | null>(null);
  // Archivos ya presentes en la base: no se vuelven a escribir.
  const refVideoGuardado = useRef<File | null>(null);
  const refClipsGuardados = useRef<readonly ClipUnido[] | null>(null);
  const refPistasGuardadas = useRef<readonly PistaAudio[] | null>(null);
  const refCapasGuardadas = useRef<readonly Capa[] | null>(null);
  const refArchivo = useRef<File | null>(archivo);
  const refRecuperar = useRef<(proyecto: ProyectoRecuperado) => void>(onRecuperar);

  useEffect(() => {
    refArchivo.current = archivo;
    refRecuperar.current = onRecuperar;
  });

  useEffect(() => {
    let vigente: boolean = true;
    leerProyecto()
      .then((proyecto: ProyectoRecuperado | null): void => {
        // Si el usuario abrió otro video mientras se leía, ese manda.
        if (vigente && proyecto && refArchivo.current === null) {
          refVideoGuardado.current = proyecto.archivo;
          refClipsGuardados.current = proyecto.edicion.clips;
          refPistasGuardadas.current = proyecto.edicion.pistasAudio;
          refCapasGuardadas.current = proyecto.edicion.capas;
          refRecuperar.current(proyecto);
        }
      })
      .catch((causa: unknown): void => console.warn("[video] no se pudo leer el proyecto guardado", causa));
    return (): void => {
      vigente = false;
    };
  }, []);

  const fallo = useCallback((causa: unknown): void => {
    console.warn("[video] no se pudo guardar el proyecto", causa);
    setAviso(AVISO_SIN_ESPACIO);
  }, []);

  useEffect(() => {
    if (archivo === null || refVideoGuardado.current === archivo) {
      return;
    }
    refVideoGuardado.current = archivo;
    guardarRegistro("video", archivo).catch(fallo);
  }, [archivo, fallo]);

  const { clips, pistasAudio, capas, ...resto } = edicion;
  useEffect(() => {
    if (archivo === null || refClipsGuardados.current === clips) {
      return;
    }
    refClipsGuardados.current = clips;
    guardarRegistro("clips", clips).catch(fallo);
  }, [archivo, clips, fallo]);

  useEffect(() => {
    if (archivo === null || refPistasGuardadas.current === pistasAudio) {
      return;
    }
    refPistasGuardadas.current = pistasAudio;
    guardarRegistro("pistas", pistasAudio).catch(fallo);
  }, [archivo, pistasAudio, fallo]);

  useEffect(() => {
    if (archivo === null || refCapasGuardadas.current === capas) {
      return;
    }
    refCapasGuardadas.current = capas;
    guardarRegistro("capas", capas).catch(fallo);
  }, [archivo, capas, fallo]);

  const estado: EstadoGuardado = { edicion: resto, inicio, fin, herramienta };
  const serializado: string = JSON.stringify(estado);
  useEffect(() => {
    if (archivo === null) {
      return;
    }
    const temporizador: number = window.setTimeout((): void => {
      guardarRegistro("estado", JSON.parse(serializado) as EstadoGuardado)
        .then((): void => setAviso(null))
        .catch(fallo);
    }, ESPERA_GUARDADO_MS);
    return (): void => window.clearTimeout(temporizador);
  }, [archivo, serializado, fallo]);

  const olvidar = (): void => {
    refVideoGuardado.current = null;
    refClipsGuardados.current = null;
    refPistasGuardadas.current = null;
    refCapasGuardadas.current = null;
    setAviso(null);
    borrarProyecto().catch((causa: unknown): void => console.warn("[video] no se pudo borrar el proyecto guardado", causa));
  };

  return { aviso, olvidar };
}
