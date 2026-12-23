"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { isGoogleDriveCancellation } from "@/app/lib/googleDrive";
import { disconnectGoogleDriveAccount, subscribeGoogleDriveAccount } from "@/app/lib/googleDriveAccount";
import type { GoogleDriveAccount } from "@/app/lib/googleDriveAccount";
import type { DrivePickedFile } from "@/app/lib/googleDrive";
import { esArchivoDriveInexistente } from "@/app/lib/googleDriveDocumento";
import type { ArchivoDescargado, ResultadoSincronizacion } from "@/app/lib/googleDriveDocumento";
import { useDriveFolderChooser } from "@/app/lib/useDriveFolderChooser";
import type { DriveFolderChooserOptions } from "@/app/lib/useDriveFolderChooser";
import { abrirSvgDeDrive, leerUltimaCarpetaSvg, sincronizarSvgEnDrive, subirSvgADrive } from "../lib/svgDrive";
import { borrarSesion, escribirSesion } from "../lib/svgSesion";
import type { SesionSvg } from "../lib/svgSesion";
import type { DocumentoSvg } from "./useDocumentoSvg";

/** Espera tras el último cambio antes de guardar en el navegador. */
const ESPERA_LOCAL_MS: number = 400;
/** Espera tras el último cambio antes de subirlo a Drive. */
const ESPERA_DRIVE_MS: number = 1500;

export type EstadoLocal = "guardado" | "guardando" | "sin-almacenamiento";

export type EstadoDrive = "ninguno" | "pendiente" | "sincronizando" | "sincronizado" | "reconectar" | "error";

const OPCIONES_CARPETA: DriveFolderChooserOptions = {
  readLastFolder: leerUltimaCarpetaSvg,
  defaultFolderName: "SVG",
  description: "Después el SVG se guarda solo en ese archivo con cada cambio.",
  logPrefix: "imagen/editar",
};

export interface PersistenciaSvg {
  estadoLocal: EstadoLocal;
  estadoDrive: EstadoDrive;
  /** Abriendo o subiendo a Drive por petición del usuario. */
  ocupado: boolean;
  /** Abre un documento que no está en Drive (archivo del equipo, código, lienzo nuevo). */
  abrirLocal: (texto: string, nombre: string) => void;
  abrirDeDrive: () => Promise<boolean>;
  /** Vincula el documento a un archivo de Drive (eligiendo carpeta) o sube ya los cambios. */
  guardarEnDrive: () => Promise<void>;
  reconectarDrive: () => Promise<void>;
  /** Desconecta la cuenta de Google Drive; el documento sigue en el navegador sin vínculo. */
  desconectarDrive: () => Promise<void>;
  /** Guarda ya en el navegador (y en Drive si está vinculado). */
  guardarAhora: () => void;
  /** Cierra el documento y borra la copia del navegador (el archivo de Drive no se toca). */
  cerrar: () => void;
  dialogoCarpeta: ReactNode;
}

/** Identifica nombre + contenido para saber qué versión está guardada. */
function claveDe(nombre: string, texto: string): string {
  return `${nombre}\u0000${texto}`;
}

/**
 * Guarda el documento del editor en el navegador (sobrevive a F5) y, si está
 * vinculado a Google Drive, sube cada cambio a su archivo. `sesionInicial` es
 * la sesión restaurada con la que se abrió el documento.
 */
export function usePersistenciaSvg(
  documento: DocumentoSvg,
  sesionInicial: SesionSvg | null,
  onError: (mensaje: string) => void,
): PersistenciaSvg {
  const { abierto, nombre, texto, abrir } = documento;
  const claveInicial: string | null = sesionInicial ? claveDe(sesionInicial.nombre, sesionInicial.texto) : null;
  const [idDrive, setIdDrive] = useState<string | null>(sesionInicial?.idDrive ?? null);
  const [claveLocal, setClaveLocal] = useState<string | null>(claveInicial);
  const [sinAlmacenamiento, setSinAlmacenamiento] = useState<boolean>(false);
  const [claveSincronizada, setClaveSincronizada] = useState<string | null>(
    sesionInicial?.pendienteDrive ? null : claveInicial,
  );
  const [claveError, setClaveError] = useState<string | null>(null);
  const [sincronizando, setSincronizando] = useState<boolean>(false);
  const [necesitaAuth, setNecesitaAuth] = useState<boolean>(false);
  const [ocupado, setOcupado] = useState<boolean>(false);
  const { chooseDriveFolder, driveFolderDialog } = useDriveFolderChooser(OPCIONES_CARPETA);

  const claveActual: string = claveDe(nombre, texto);
  const sucioDrive: boolean = idDrive !== null && claveSincronizada !== claveActual;

  /** Sesión a guardar con el estado actual (la usan el guardado diferido y el de salida). */
  const sesionRef = useRef<SesionSvg | null>(null);
  /** Evita dos sincronizaciones a la vez (p. ej. el gesto que reconecta y el botón "reconectar"). */
  const enCursoRef = useRef<boolean>(false);
  useEffect(() => {
    sesionRef.current = abierto
        ? { nombre, texto, idDrive, pendienteDrive: sucioDrive, actualizado: Date.now() }
        : null;
  });

  const guardarLocal = useCallback((): void => {
    const sesion: SesionSvg | null = sesionRef.current;
    if (!sesion) {
      return;
    }
    const guardada: boolean = escribirSesion(sesion);
    setSinAlmacenamiento(!guardada);
    if (guardada) {
      setClaveLocal(claveDe(sesion.nombre, sesion.texto));
    }
  }, []);

  // Guardado automático en el navegador poco después de cada cambio.
  useEffect(() => {
    if (!abierto) {
      return;
    }
    const temporizador: number = window.setTimeout(guardarLocal, ESPERA_LOCAL_MS);
    return (): void => window.clearTimeout(temporizador);
  }, [abierto, nombre, texto, idDrive, sucioDrive, guardarLocal]);

  // Si se desconecta Drive (aquí o en otra herramienta) el documento deja de estar vinculado.
  useEffect(
    () =>
      subscribeGoogleDriveAccount((cuenta: GoogleDriveAccount | null): void => {
        if (cuenta === null) {
          setIdDrive(null);
          setNecesitaAuth(false);
        }
      }),
    [],
  );

  // Al recargar o cerrar la pestaña antes de que venza la espera, se guarda en el acto.
  useEffect(() => {
    const alSalir = (): void => {
      const sesion: SesionSvg | null = sesionRef.current;
      if (sesion) {
        escribirSesion(sesion);
      }
    };
    window.addEventListener("pagehide", alSalir);
    return (): void => window.removeEventListener("pagehide", alSalir);
  }, []);

  const sincronizar = useCallback(
    async (interactivo: boolean): Promise<void> => {
      if (!idDrive || enCursoRef.current) {
        return;
      }
      const clave: string = claveDe(nombre, texto);
      enCursoRef.current = true;
      setSincronizando(true);
      try {
        const resultado: ResultadoSincronizacion = await sincronizarSvgEnDrive(idDrive, nombre, texto, interactivo);
        if (resultado === "needs-auth") {
          setNecesitaAuth(true);
          return;
        }
        setNecesitaAuth(false);
        setClaveError(null);
        setClaveSincronizada(clave);
      } catch (error: unknown) {
        if (isGoogleDriveCancellation(error)) {
          return;
        }
        if (esArchivoDriveInexistente(error)) {
          setIdDrive(null);
          onError("El archivo ya no existe en Google Drive; el SVG queda solo en este navegador.");
          return;
        }
        console.error("[imagen/editar] no se pudo sincronizar con Google Drive", error);
        setClaveError(clave);
      } finally {
        enCursoRef.current = false;
        setSincronizando(false);
      }
    },
    [idDrive, nombre, texto, onError],
  );

  // Token caducado: se renueva con el siguiente clic o tecla (Google exige un gesto del usuario para abrir su ventana).
  const reconectando: boolean = Boolean(idDrive) && sucioDrive && necesitaAuth && !sincronizando;
  useEffect(() => {
    if (!reconectando) {
      return;
    }
    const quitar = (): void => {
      window.removeEventListener("pointerdown", alInteractuar, true);
      window.removeEventListener("keydown", alInteractuar, true);
    };
    const alInteractuar = (): void => {
      quitar();
      void sincronizar(true);
    };
    window.addEventListener("pointerdown", alInteractuar, true);
    window.addEventListener("keydown", alInteractuar, true);
    return quitar;
  }, [reconectando, sincronizar]);

  // Trabajo en línea: cada cambio se sube al archivo de Drive vinculado.
  useEffect(() => {
    if (!sucioDrive || sincronizando || necesitaAuth || claveError === claveActual) {
      return;
    }
    const temporizador: number = window.setTimeout(() => void sincronizar(false), ESPERA_DRIVE_MS);
    return (): void => window.clearTimeout(temporizador);
  }, [sucioDrive, sincronizando, necesitaAuth, claveError, claveActual, sincronizar]);

  const vincular = (id: string | null, clave: string | null): void => {
    setIdDrive(id);
    setClaveSincronizada(clave);
    setClaveError(null);
    setNecesitaAuth(false);
  };

  const abrirLocal = useCallback(
    (nuevoTexto: string, nuevoNombre: string): void => {
      abrir(nuevoTexto, nuevoNombre);
      vincular(null, null);
    },
    [abrir],
  );

  const informar = (error: unknown, mensaje: string): void => {
    if (isGoogleDriveCancellation(error)) {
      return;
    }
    console.error(`[imagen/editar] ${mensaje}`, error);
    onError(error instanceof Error && error.message ? error.message : mensaje);
  };

  const abrirDeDrive = async (): Promise<boolean> => {
    setOcupado(true);
    try {
      const archivo: ArchivoDescargado | null = await abrirSvgDeDrive();
      if (!archivo) {
        return false;
      }
      abrir(archivo.contenido, archivo.nombre);
      vincular(archivo.id, claveDe(archivo.nombre, archivo.contenido));
      return true;
    } catch (error: unknown) {
      informar(error, "No se pudo abrir el SVG de Google Drive.");
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const guardarEnDrive = async (): Promise<void> => {
    if (idDrive) {
      await sincronizar(true);
      return;
    }
    setOcupado(true);
    try {
      const subido: DrivePickedFile | null = await subirSvgADrive(nombre, texto, null, chooseDriveFolder);
      if (subido) {
        vincular(subido.id, claveDe(nombre, texto));
      }
    } catch (error: unknown) {
      informar(error, "No se pudo guardar el SVG en Google Drive.");
    } finally {
      setOcupado(false);
    }
  };

  const guardarAhora = (): void => {
    guardarLocal();
    if (idDrive && sucioDrive) {
      void sincronizar(true);
    }
  };

  const cerrar = (): void => {
    documento.cerrar();
    borrarSesion();
    sesionRef.current = null;
    vincular(null, null);
    setClaveLocal(null);
  };

  const estadoLocal: EstadoLocal = sinAlmacenamiento
    ? "sin-almacenamiento"
    : claveLocal === claveActual
      ? "guardado"
      : "guardando";

  const estadoDrive: EstadoDrive = !idDrive
    ? "ninguno"
    : sincronizando
      ? "sincronizando"
      : !sucioDrive
        ? "sincronizado"
        : necesitaAuth
          ? "reconectar"
          : claveError === claveActual
            ? "error"
            : "pendiente";

  return {
    estadoLocal,
    estadoDrive,
    ocupado,
    abrirLocal,
    abrirDeDrive,
    guardarEnDrive,
    reconectarDrive: (): Promise<void> => sincronizar(true),
    desconectarDrive: async (): Promise<void> => {
      setIdDrive(null);
      setNecesitaAuth(false);
      await disconnectGoogleDriveAccount();
    },
    guardarAhora,
    cerrar,
    dialogoCarpeta: driveFolderDialog,
  };
}
