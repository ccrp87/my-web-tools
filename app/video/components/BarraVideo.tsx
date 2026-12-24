"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ChangeEvent } from "react";
import { ThemeToggle } from "../../theme/ThemeToggle";
import { ACCEPT_VIDEO, ACCEPTED_VIDEO_EXTENSIONS } from "../lib/archivos";
import { elegirArchivos } from "../lib/archivosRecordados";
import { IconoVideo } from "./IconoVideo";
import type { NombreIconoVideo } from "./IconoVideo";
import type { FuenteGrabacion } from "./useGrabacion";

interface BarraVideoProps {
  urlVolver: string | null;
  nombre: string | null;
  detalle: string | null;
  ocupado: boolean;
  hayResultado: boolean;
  onAbrir: (archivo: File) => void;
  /** Empieza a grabar; `null` mientras ya se graba. */
  onGrabar: ((fuente: FuenteGrabacion) => void) | null;
  onDescargar: () => void;
  onCerrar: () => void;
  /** Acciones del proyecto `.vproy` (guardar requiere un video abierto). */
  proyecto: AccionesProyecto;
}

export interface AccionesProyecto {
  guardarEnDrive: () => void;
  descargar: () => void;
  abrirArchivo: () => void;
  abrirDeDrive: () => void;
}

interface OpcionMenu {
  icono: NombreIconoVideo;
  texto: string;
  deshabilitada: boolean;
  accion: () => void;
  /** Dibuja una línea separadora antes de la opción. */
  separada?: boolean;
}

const CLASE_BOTON_ICONO: string =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-700 hover:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/[.08]";

const CLASE_OPCION: string =
  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-zinc-800 hover:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[.08]";

/** Menú «Archivo» que se cierra al elegir, al hacer clic fuera o con Escape. */
function MenuArchivo({ opciones, ocupado }: { opciones: readonly OpcionMenu[]; ocupado: boolean }): React.JSX.Element {
  const [abierto, setAbierto] = useState<boolean>(false);
  const contenedorRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) {
      return;
    }
    const alPulsar = (evento: PointerEvent): void => {
      if (!contenedorRef.current?.contains(evento.target as Node)) {
        setAbierto(false);
      }
    };
    const alTeclear = (evento: KeyboardEvent): void => {
      if (evento.key === "Escape") {
        setAbierto(false);
      }
    };
    window.addEventListener("pointerdown", alPulsar);
    window.addEventListener("keydown", alTeclear);
    return (): void => {
      window.removeEventListener("pointerdown", alPulsar);
      window.removeEventListener("keydown", alTeclear);
    };
  }, [abierto]);

  return (
    <div ref={contenedorRef} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={abierto}
        disabled={ocupado}
        onClick={(): void => setAbierto(!abierto)}
        className="flex h-8 items-center gap-1.5 rounded-md px-2 text-[13px] font-medium text-zinc-800 hover:bg-black/[.05] disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[.08]"
      >
        <IconoVideo nombre="archivo" tamano={16} />
        {ocupado ? "Un momento…" : "Archivo"}
      </button>
      {abierto && (
        <div
          role="menu"
          className="absolute left-0 top-full z-40 mt-1 flex w-72 flex-col rounded-xl border border-black/[.08] bg-white p-1 shadow-xl dark:border-white/[.145] dark:bg-zinc-900"
        >
          {opciones.map((opcion: OpcionMenu) => (
            <div key={opcion.texto} className={opcion.separada ? "mt-1 border-t border-black/[.08] pt-1 dark:border-white/[.1]" : undefined}>
            <button
              type="button"
              role="menuitem"
              disabled={opcion.deshabilitada}
              onClick={(): void => {
                setAbierto(false);
                opcion.accion();
              }}
              className={CLASE_OPCION}
            >
              <IconoVideo nombre={opcion.icono} tamano={16} />
              <span className="flex-1">{opcion.texto}</span>
            </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/** Barra superior del editor de video: volver, menú Archivo, nombre y datos del video. */
export function BarraVideo({
  urlVolver,
  nombre,
  detalle,
  ocupado,
  hayResultado,
  onAbrir,
  onGrabar,
  onDescargar,
  onCerrar,
  proyecto,
}: BarraVideoProps): React.JSX.Element {
  const refEntrada = useRef<HTMLInputElement>(null);
  const opciones: OpcionMenu[] = [
    { icono: "subir", texto: nombre ? "Abrir otro video…" : "Abrir video…", deshabilitada: false, accion: (): void => void abrirVideo() },
    { icono: "grabar", texto: "Grabar pantalla…", deshabilitada: onGrabar === null, accion: (): void => onGrabar?.("pantalla") },
    { icono: "grabar", texto: "Grabar cámara…", deshabilitada: onGrabar === null, accion: (): void => onGrabar?.("camara") },
    { icono: "descargar", texto: "Descargar resultado", deshabilitada: !hayResultado, accion: onDescargar },
    { icono: "carpeta", texto: "Abrir proyecto…", deshabilitada: false, accion: proyecto.abrirArchivo, separada: true },
    { icono: "nube", texto: "Abrir proyecto de Google Drive…", deshabilitada: false, accion: proyecto.abrirDeDrive },
    { icono: "guardar", texto: "Guardar proyecto en Google Drive…", deshabilitada: nombre === null, accion: proyecto.guardarEnDrive },
    { icono: "descargar", texto: "Descargar proyecto (.vproy)…", deshabilitada: nombre === null, accion: proyecto.descargar },
    { icono: "cerrar", texto: "Cerrar video", deshabilitada: nombre === null, accion: onCerrar, separada: true },
  ];

  // En Chrome y Edge el selector del sistema permite recordar el video para reabrir proyectos «solo ajustes».
  const abrirVideo = async (): Promise<void> => {
    try {
      const elegidos: File[] | null = await elegirArchivos(false, [
        { description: "Video", accept: { "video/*": [...ACCEPTED_VIDEO_EXTENSIONS] } },
      ]);
      if (elegidos === null) {
        refEntrada.current?.click();
      } else if (elegidos[0]) {
        onAbrir(elegidos[0]);
      }
    } catch {
      refEntrada.current?.click();
    }
  };

  const alElegir = (evento: ChangeEvent<HTMLInputElement>): void => {
    const archivo: File | undefined = evento.target.files?.[0];
    evento.target.value = "";
    if (archivo) {
      onAbrir(archivo);
    }
  };

  return (
    <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-black/[.08] bg-background px-1.5 py-1 dark:border-white/[.1]">
      {urlVolver !== null && (
        <Link href={urlVolver} aria-label="Volver al inicio" title="Volver al inicio" className={CLASE_BOTON_ICONO}>
          <IconoVideo nombre="volver" tamano={17} />
        </Link>
      )}
      <MenuArchivo opciones={opciones} ocupado={ocupado} />
      <input ref={refEntrada} type="file" accept={ACCEPT_VIDEO} aria-label="Abrir video" className="sr-only" onChange={alElegir} />
      <span className="h-5 w-px bg-black/[.1] dark:bg-white/[.12]" />
      <div className="flex min-w-0 flex-1 items-center gap-2 px-1.5">
        <span className="truncate text-[13px] font-semibold text-black dark:text-zinc-50" title={nombre ?? undefined}>
          {nombre ?? "Editor de video"}
        </span>
        {detalle && <span className="hidden truncate text-xs text-zinc-500 sm:inline dark:text-zinc-400">{detalle}</span>}
      </div>
      <span className="hidden px-1 text-[11px] text-zinc-500 md:inline dark:text-zinc-400" title="El video nunca sale de tu equipo">
        Se procesa en tu navegador
      </span>
      <ThemeToggle compact />
    </header>
  );
}
