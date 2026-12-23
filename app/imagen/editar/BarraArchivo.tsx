"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icono } from "../components/Iconos";
import type { NombreIcono } from "../components/Iconos";
import { nombreConExtensionSvg, nombreSinExtension } from "../lib/svgSesion";
import { ThemeToggle } from "../../theme/ThemeToggle";
import type { EstadoDrive, EstadoLocal } from "./usePersistenciaSvg";

interface BarraArchivoProps {
  urlVolver: string;
  nombre: string;
  detalle: string | null;
  estadoLocal: EstadoLocal;
  estadoDrive: EstadoDrive;
  ocupado: boolean;
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  onRenombrar: (nombre: string) => void;
  onNuevo: () => void;
  onAbrirDrive: () => void;
  onGuardarDrive: () => void;
  onReconectar: () => void;
  /** Correo de la cuenta de Google Drive conectada, o `null`. */
  cuentaDrive: string | null;
  onDesconectarDrive: () => void;
  onDescargar: () => void;
  onCerrar: () => void;
  onDeshacer: () => void;
  onRehacer: () => void;
}

interface VistaEstado {
  texto: string;
  titulo: string;
  clase: string;
}

const VISTAS_LOCAL: Readonly<Record<EstadoLocal, VistaEstado>> = {
  guardado: {
    texto: "Guardado en el navegador",
    titulo: "Si recargas la página (F5) sigues donde lo dejaste",
    clase: "text-zinc-500 dark:text-zinc-400",
  },
  guardando: { texto: "Guardando…", titulo: "Guardando en este navegador", clase: "text-zinc-500 dark:text-zinc-400" },
  "sin-almacenamiento": {
    texto: "Sin guardado local",
    titulo: "El navegador no permite guardar (modo privado o espacio lleno): descarga el SVG para no perderlo",
    clase: "text-red-600 dark:text-red-400",
  },
};

const VISTAS_DRIVE: Readonly<Record<Exclude<EstadoDrive, "ninguno" | "reconectar">, VistaEstado>> = {
  pendiente: {
    texto: "Drive: pendiente",
    titulo: "Los cambios se subirán a Google Drive en unos segundos",
    clase: "text-amber-600 dark:text-amber-400",
  },
  sincronizando: {
    texto: "Drive: subiendo…",
    titulo: "Subiendo los cambios a Google Drive",
    clase: "animate-pulse text-sky-600 dark:text-sky-400",
  },
  sincronizado: {
    texto: "Drive: al día",
    titulo: "El archivo de Google Drive tiene los últimos cambios",
    clase: "text-emerald-600 dark:text-emerald-400",
  },
  error: {
    texto: "Drive: error",
    titulo: "No se pudo subir a Google Drive; se reintentará con el próximo cambio",
    clase: "text-red-600 dark:text-red-400",
  },
};

const CLASE_BOTON_ICONO: string =
  "flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-zinc-700 hover:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-40 dark:text-zinc-300 dark:hover:bg-white/[.08]";

const CLASE_OPCION: string =
  "flex w-full items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm text-zinc-800 hover:bg-black/[.05] disabled:cursor-not-allowed disabled:opacity-50 dark:text-zinc-100 dark:hover:bg-white/[.08]";

interface OpcionMenu {
  icono: NombreIcono;
  texto: string;
  atajo?: string;
  accion: () => void;
}

/** Campo de nombre que confirma al salir o con Intro. */
function CampoNombre({ nombre, onRenombrar }: { nombre: string; onRenombrar: (nombre: string) => void }): React.JSX.Element {
  const [borrador, setBorrador] = useState<string | null>(null);
  const confirmar = (): void => {
    if (borrador !== null) {
      onRenombrar(nombreConExtensionSvg(borrador, nombre));
    }
    setBorrador(null);
  };
  return (
    <input
      type="text"
      aria-label="Nombre del archivo"
      title="Nombre del archivo"
      value={borrador ?? nombreSinExtension(nombre)}
      onChange={(evento): void => setBorrador(evento.target.value)}
      onBlur={confirmar}
      onKeyDown={(evento): void => {
        if (evento.key === "Enter") {
          evento.currentTarget.blur();
        } else if (evento.key === "Escape") {
          setBorrador(null);
          evento.currentTarget.blur();
        }
      }}
      className="h-7 w-full min-w-0 max-w-56 rounded-md border border-transparent bg-transparent px-1.5 text-[13px] font-semibold text-black hover:border-black/[.1] focus:border-indigo-500 focus:outline-none dark:text-zinc-50 dark:hover:border-white/[.15]"
    />
  );
}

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
        <Icono nombre="archivo" tamano={16} />
        {ocupado ? "Un momento…" : "Archivo"}
      </button>
      {abierto && (
        <div
          role="menu"
          className="absolute left-0 top-full z-40 mt-1 flex w-72 flex-col rounded-xl border border-black/[.08] bg-white p-1 shadow-xl dark:border-white/[.145] dark:bg-zinc-900"
        >
          {opciones.map((opcion: OpcionMenu) => (
            <button
              key={opcion.texto}
              type="button"
              role="menuitem"
              onClick={(): void => {
                setAbierto(false);
                opcion.accion();
              }}
              className={CLASE_OPCION}
            >
              <Icono nombre={opcion.icono} tamano={16} />
              <span className="flex-1">{opcion.texto}</span>
              {opcion.atajo && <span className="text-xs text-zinc-500">{opcion.atajo}</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** Barra superior del editor: volver, nombre, menú Archivo, estado del guardado y deshacer. */
export function BarraArchivo(props: BarraArchivoProps): React.JSX.Element {
  const { estadoLocal, estadoDrive } = props;
  const vinculado: boolean = estadoDrive !== "ninguno";
  const opciones: OpcionMenu[] = [
    { icono: "mas", texto: "Nuevo o abrir…", accion: props.onNuevo },
    { icono: "nube", texto: "Abrir de Google Drive…", accion: props.onAbrirDrive },
    {
      icono: "subir",
      texto: vinculado ? "Guardar en Google Drive ahora" : "Guardar en Google Drive…",
      atajo: "Ctrl+S",
      accion: props.onGuardarDrive,
    },
    { icono: "descargar", texto: "Descargar SVG", accion: props.onDescargar },
    { icono: "cerrar", texto: "Cerrar lienzo", accion: props.onCerrar },
    ...(props.cuentaDrive
      ? [{ icono: "nube" as NombreIcono, texto: `Desconectar Google Drive (${props.cuentaDrive})`, accion: props.onDesconectarDrive }]
      : []),
  ];
  const vistaLocal: VistaEstado = VISTAS_LOCAL[estadoLocal];

  return (
    <header className="flex min-h-11 shrink-0 flex-wrap items-center gap-x-1.5 gap-y-1 border-b border-black/[.08] bg-background px-1.5 py-1 dark:border-white/[.1]">
      <Link href={props.urlVolver} aria-label="Volver a Imagen" title="Volver a Imagen" className={CLASE_BOTON_ICONO}>
        <Icono nombre="volver" tamano={17} />
      </Link>
      <MenuArchivo opciones={opciones} ocupado={props.ocupado} />
      <span className="h-5 w-px bg-black/[.1] dark:bg-white/[.12]" />
      <div className="flex min-w-0 flex-1 items-center gap-2">
        <CampoNombre key={props.nombre} nombre={props.nombre} onRenombrar={props.onRenombrar} />
        {props.detalle && (
          <span className="hidden truncate text-xs text-zinc-500 sm:inline dark:text-zinc-400">{props.detalle}</span>
        )}
      </div>
      <div className="flex items-center gap-2 px-1 text-[11px]">
        <span title={vistaLocal.titulo} className={vistaLocal.clase}>
          {vistaLocal.texto}
        </span>
        {estadoDrive === "reconectar" ? (
          <button
            type="button"
            onClick={props.onReconectar}
            title="Hace falta volver a autorizar Google Drive para subir los cambios"
            className="rounded-md px-1.5 py-0.5 font-medium text-amber-700 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-500/10"
          >
            Drive: reconectar
          </button>
        ) : (
          estadoDrive !== "ninguno" && (
            <span title={VISTAS_DRIVE[estadoDrive].titulo} className={VISTAS_DRIVE[estadoDrive].clase}>
              {VISTAS_DRIVE[estadoDrive].texto}
            </span>
          )
        )}
      </div>
      <div className="flex">
        <button
          type="button"
          aria-label="Deshacer"
          title="Deshacer (Ctrl+Z)"
          disabled={!props.puedeDeshacer}
          onClick={props.onDeshacer}
          className={CLASE_BOTON_ICONO}
        >
          <Icono nombre="deshacer" tamano={18} />
        </button>
        <button
          type="button"
          aria-label="Rehacer"
          title="Rehacer (Ctrl+Y)"
          disabled={!props.puedeRehacer}
          onClick={props.onRehacer}
          className={CLASE_BOTON_ICONO}
        >
          <Icono nombre="rehacer" tamano={18} />
        </button>
      </div>
      <ThemeToggle compact />
    </header>
  );
}
