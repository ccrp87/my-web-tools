"use client";

import { useRef, useState } from "react";
import type { ChangeEvent, ReactNode } from "react";
import { descargarBlob } from "../../imagen/lib/lienzo";
import { isGoogleDriveCancellation } from "../../lib/googleDrive";
import type { DrivePickedFile } from "../../lib/googleDrive";
import {
  abrirArchivoBinarioDeDrive,
  leerUltimaCarpeta,
  limpiarNombreDrive,
  subirDocumentoADrive,
} from "../../lib/googleDriveDocumento";
import type { ArchivoBinarioDescargado } from "../../lib/googleDriveDocumento";
import { useDriveFolderChooser } from "../../lib/useDriveFolderChooser";
import type { DriveFolderChooserOptions } from "../../lib/useDriveFolderChooser";
import {
  abrirRecordados,
  archivosDeCarpeta,
  elegirArchivos,
  huellasRecordadas,
  puedeElegirCarpeta,
} from "../lib/archivosRecordados";
import {
  abrirPaquete,
  archivosDelProyecto,
  emparejarArchivos,
  empaquetarProyecto,
  EXTENSION_VPROY,
  nombrePaquete,
  rearmarProyecto,
  TIPO_VPROY,
} from "../lib/paquete";
import type { ArchivoEmparejado, MedioProyecto, PaqueteAbierto, ProyectoVideo } from "../lib/paquete";
import { AvisoProyecto, DialogoGuardar, DialogoReenlazar } from "./DialogosProyecto";
import type { DestinoProyecto } from "./DialogosProyecto";

const CLAVE_CARPETA: string = "video:drive-carpeta";

const OPCIONES_CARPETA: DriveFolderChooserOptions = {
  readLastFolder: (): DrivePickedFile | null => leerUltimaCarpeta(CLAVE_CARPETA),
  defaultFolderName: "Proyectos de video",
  description: "El proyecto se guarda como archivo .vproy en la carpeta que elijas.",
  logPrefix: "video",
};

/** Tipos que se ofrecen al abrir de Drive (algunos navegadores suben el .vproy como binario genérico). */
const TIPOS_DRIVE: string = `${TIPO_VPROY},application/zip,application/octet-stream`;

interface Reenlace {
  paquete: PaqueteAbierto;
  faltan: readonly MedioProyecto[];
  encontrados: ReadonlyMap<string, ArchivoEmparejado>;
  recordados: readonly string[];
}

type Dialogo = { tipo: "guardar"; destino: DestinoProyecto } | ({ tipo: "reenlazar" } & Reenlace);

interface OpcionesProyectoArchivo {
  /** Proyecto abierto, o `null` sin video. */
  proyecto: ProyectoVideo | null;
  onAbrir: (proyecto: ProyectoVideo) => void;
}

export interface ProyectoArchivo {
  guardar: (destino: DestinoProyecto) => void;
  /** Abre el `.vproy` elegido en el equipo. */
  abrirArchivo: () => void;
  abrirDeDrive: () => void;
  /** Diálogos, aviso y entradas de archivo ocultas que hay que renderizar. */
  elementos: ReactNode;
}

function mensajeError(causa: unknown, porDefecto: string): string {
  return causa instanceof Error && causa.message.length > 0 ? causa.message : porDefecto;
}

/**
 * Guardar y abrir el proyecto como `.vproy`, en Google Drive o en el equipo.
 * Al abrir uno sin archivos busca los que faltan: los recordados de este
 * navegador (con un clic), o los que el usuario elija a mano o en una carpeta.
 */
export function useProyectoArchivo({ proyecto, onAbrir }: OpcionesProyectoArchivo): ProyectoArchivo {
  const [dialogo, setDialogo] = useState<Dialogo | null>(null);
  const [ocupado, setOcupado] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // Archivo de Drive del proyecto abierto: guardar lo sobrescribe.
  const [vinculo, setVinculo] = useState<DrivePickedFile | null>(null);
  const { chooseDriveFolder, driveFolderDialog } = useDriveFolderChooser(OPCIONES_CARPETA);
  const refPaquete = useRef<HTMLInputElement>(null);
  const refArchivos = useRef<HTMLInputElement>(null);
  const refCarpeta = useRef<HTMLInputElement>(null);

  const cerrar = (): void => {
    setDialogo(null);
    setError(null);
  };

  const guardar = async (destino: DestinoProyecto, conMedios: boolean, nuevo: boolean): Promise<void> => {
    if (!proyecto) {
      return;
    }
    setOcupado(true);
    setError(null);
    try {
      const paquete: Blob = await empaquetarProyecto(proyecto, conMedios);
      const nombre: string = nombrePaquete(proyecto.archivo.name);
      if (destino === "disco") {
        descargarBlob(paquete, nombre);
        cerrar();
        return;
      }
      // El diálogo de carpeta de Drive va encima: se cierra este.
      setDialogo(null);
      setAviso("Subiendo el proyecto a Google Drive…");
      const guardado: DrivePickedFile | null = await subirDocumentoADrive(
        {
          nombreArchivo: limpiarNombreDrive(vinculo && !nuevo ? vinculo.name : nombre, "proyecto.vproy"),
          contenido: paquete,
          tipoMime: TIPO_VPROY,
          idExistente: nuevo ? null : (vinculo?.id ?? null),
          claveCarpeta: CLAVE_CARPETA,
        },
        chooseDriveFolder,
      );
      if (guardado) {
        setVinculo(guardado);
        setAviso(`Guardado en Google Drive como «${guardado.name}».`);
      } else {
        setAviso(null);
      }
    } catch (causa: unknown) {
      if (isGoogleDriveCancellation(causa)) {
        setAviso(null);
      } else {
        console.error("[video] no se pudo guardar el proyecto", causa);
        setAviso(mensajeError(causa, "No se pudo guardar el proyecto."));
      }
    } finally {
      setOcupado(false);
    }
  };

  const terminarApertura = (paquete: PaqueteAbierto, encontrados: ReadonlyMap<string, ArchivoEmparejado>): void => {
    const archivos: Map<string, File> = new Map<string, File>(paquete.incluidos);
    encontrados.forEach((emparejado: ArchivoEmparejado, ref: string): void => {
      archivos.set(ref, emparejado.archivo);
    });
    const abierto: ProyectoVideo | null = rearmarProyecto(paquete.descripcion, archivos);
    if (!abierto) {
      setError("Falta el video principal del proyecto.");
      return;
    }
    onAbrir(abierto);
    cerrar();
    const quitados: number = paquete.descripcion.medios.length - archivos.size;
    const inexactos: boolean = [...encontrados.values()].some((emparejado: ArchivoEmparejado): boolean => !emparejado.exacto);
    if (quitados > 0) {
      setAviso(`Proyecto abierto sin ${quitados} archivo${quitados === 1 ? "" : "s"}: se quitó lo que los usaba.`);
    } else if (inexactos) {
      setAviso("Proyecto abierto. Algún archivo no coincide con el guardado: revisa la edición.");
    } else {
      setAviso("Proyecto abierto.");
    }
  };

  const procesarPaquete = async (paquete: Blob): Promise<boolean> => {
    let abierto: PaqueteAbierto;
    try {
      abierto = await abrirPaquete(paquete);
    } catch (causa: unknown) {
      setAviso(mensajeError(causa, "No se pudo abrir el proyecto."));
      return false;
    }
    const faltan: MedioProyecto[] = abierto.descripcion.medios.filter((medio: MedioProyecto): boolean => !abierto.incluidos.has(medio.ref));
    if (faltan.length === 0) {
      terminarApertura(abierto, new Map<string, ArchivoEmparejado>());
      return true;
    }
    // Lo que aún está en el editor (p. ej. el mismo video abierto) cuenta como encontrado.
    const enEditor: File[] = proyecto ? [...archivosDelProyecto(proyecto).keys()] : [];
    const encontrados: Map<string, ArchivoEmparejado> = new Map<string, ArchivoEmparejado>(
      [...(await emparejarArchivos(faltan, enEditor))].filter(([, emparejado]: [string, ArchivoEmparejado]): boolean => emparejado.exacto),
    );
    const recordados: string[] = await huellasRecordadas(
      faltan.filter((medio: MedioProyecto): boolean => !encontrados.has(medio.ref)).map((medio: MedioProyecto): string => medio.huella),
    );
    setError(null);
    setDialogo({ tipo: "reenlazar", paquete: abierto, faltan, encontrados, recordados });
    return true;
  };

  const abrirDeDrive = async (): Promise<void> => {
    setAviso(null);
    try {
      const descargado: ArchivoBinarioDescargado | null = await abrirArchivoBinarioDeDrive(TIPOS_DRIVE, "Elige el proyecto de video (.vproy)");
      if (descargado && (await procesarPaquete(descargado.contenido))) {
        setVinculo({ id: descargado.id, name: descargado.nombre });
      }
    } catch (causa: unknown) {
      if (!isGoogleDriveCancellation(causa)) {
        console.error("[video] no se pudo abrir el proyecto de Drive", causa);
        setAviso(mensajeError(causa, "No se pudo abrir el proyecto de Google Drive."));
      }
    }
  };

  const alElegirPaquete = (evento: ChangeEvent<HTMLInputElement>): void => {
    const archivo: File | undefined = evento.target.files?.[0];
    evento.target.value = "";
    if (archivo) {
      setAviso(null);
      void procesarPaquete(archivo).then((abierto: boolean): void => {
        if (abierto) {
          setVinculo(null);
        }
      });
    }
  };

  // Suma a los encontrados los archivos que consiga `buscar`.
  const buscarArchivos = async (buscar: (faltan: readonly MedioProyecto[]) => Promise<readonly File[] | null>): Promise<void> => {
    if (dialogo?.tipo !== "reenlazar") {
      return;
    }
    const faltan: MedioProyecto[] = dialogo.faltan.filter((medio: MedioProyecto): boolean => !dialogo.encontrados.has(medio.ref));
    setOcupado(true);
    setError(null);
    try {
      const candidatos: readonly File[] | null = await buscar(faltan);
      if (candidatos === null || candidatos.length === 0) {
        return;
      }
      const nuevos: Map<string, ArchivoEmparejado> = await emparejarArchivos(faltan, candidatos);
      if (nuevos.size === 0) {
        setError("Ninguno de esos archivos es del proyecto.");
      }
      setDialogo({ ...dialogo, encontrados: new Map<string, ArchivoEmparejado>([...dialogo.encontrados, ...nuevos]) });
    } catch (causa: unknown) {
      console.error("[video] no se pudieron leer los archivos", causa);
      setError("No se pudieron leer los archivos elegidos.");
    } finally {
      setOcupado(false);
    }
  };

  // Resuelve la búsqueda pendiente cuando se usa un <input type="file"> en vez del selector del sistema.
  const refEntradaPendiente = useRef<((archivos: File[]) => void) | null>(null);
  const esperarEntrada = (entrada: HTMLInputElement | null): Promise<File[]> =>
    new Promise<File[]>((resolver: (archivos: File[]) => void): void => {
      refEntradaPendiente.current = resolver;
      // Cerrar el selector sin elegir no dispara `change`.
      entrada?.addEventListener(
        "cancel",
        (): void => {
          refEntradaPendiente.current?.([]);
          refEntradaPendiente.current = null;
        },
        { once: true },
      );
      entrada?.click();
    });
  const alElegirEntrada = (evento: ChangeEvent<HTMLInputElement>): void => {
    const archivos: File[] = Array.from(evento.target.files ?? []);
    evento.target.value = "";
    refEntradaPendiente.current?.(archivos);
    refEntradaPendiente.current = null;
  };

  const elegirAMano = (): void => {
    void buscarArchivos(async (): Promise<readonly File[] | null> => (await elegirArchivos(true)) ?? esperarEntrada(refArchivos.current));
  };

  const elegirCarpeta = (): void => {
    void buscarArchivos(async (faltan: readonly MedioProyecto[]): Promise<readonly File[] | null> => {
      const interesa = (archivo: File): boolean =>
        faltan.some((medio: MedioProyecto): boolean => medio.tamano === archivo.size || medio.nombre === archivo.name);
      if (puedeElegirCarpeta()) {
        return archivosDeCarpeta(interesa);
      }
      return (await esperarEntrada(refCarpeta.current)).filter(interesa);
    });
  };

  const cargarRecordados = (): void => {
    if (dialogo?.tipo === "reenlazar") {
      const huellas: readonly string[] = dialogo.recordados;
      void buscarArchivos((): Promise<readonly File[]> => abrirRecordados(huellas));
    }
  };

  const medios: File[] = proyecto ? [...archivosDelProyecto(proyecto).keys()] : [];
  const elementos: ReactNode = (
    <>
      <input ref={refPaquete} type="file" accept={`${EXTENSION_VPROY},${TIPO_VPROY}`} aria-label="Abrir proyecto" className="sr-only" onChange={alElegirPaquete} />
      <input ref={refArchivos} type="file" multiple aria-label="Elegir archivos del proyecto" className="sr-only" onChange={alElegirEntrada} />
      <input
        ref={refCarpeta}
        type="file"
        multiple
        aria-label="Elegir carpeta con los archivos del proyecto"
        className="sr-only"
        onChange={alElegirEntrada}
        {...{ webkitdirectory: "" }}
      />
      {dialogo?.tipo === "guardar" && (
        <DialogoGuardar
          destino={dialogo.destino}
          tamanoMedios={medios.reduce((total: number, archivo: File): number => total + archivo.size, 0)}
          cantidadMedios={medios.length}
          vinculo={vinculo?.name ?? null}
          ocupado={ocupado}
          error={error}
          onGuardar={(conMedios: boolean, nuevo: boolean): void => void guardar(dialogo.destino, conMedios, nuevo)}
          onCerrar={cerrar}
        />
      )}
      {dialogo?.tipo === "reenlazar" && (
        <DialogoReenlazar
          faltan={dialogo.faltan}
          encontrados={dialogo.encontrados}
          refVideo={dialogo.paquete.descripcion.video}
          recordados={dialogo.recordados.length}
          puedeCarpeta={puedeElegirCarpeta()}
          ocupado={ocupado}
          error={error}
          onRecordados={cargarRecordados}
          onElegirArchivos={elegirAMano}
          onElegirCarpeta={elegirCarpeta}
          onAbrir={(): void => terminarApertura(dialogo.paquete, dialogo.encontrados)}
          onCerrar={cerrar}
        />
      )}
      {driveFolderDialog}
      {aviso && <AvisoProyecto texto={aviso} onCerrar={(): void => setAviso(null)} />}
    </>
  );

  return {
    guardar: (destino: DestinoProyecto): void => {
      setError(null);
      setDialogo({ tipo: "guardar", destino });
    },
    abrirArchivo: (): void => refPaquete.current?.click(),
    abrirDeDrive: (): void => void abrirDeDrive(),
    elementos,
  };
}
