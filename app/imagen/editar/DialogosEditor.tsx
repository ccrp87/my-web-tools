"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { esSvg } from "../lib/svg";
import {
  abrirImagenComoDocumento,
  ACEPTA_DOCUMENTO,
  DESCRIPCION_FORMATOS_DOCUMENTO,
  esDocumentoAbrible,
  nombreDocumentoDeImagen,
} from "../lib/svgAbrirImagen";
import { SVG_EN_BLANCO } from "../lib/svgEditor";
import { crearSvgVacio } from "../lib/svgSesion";

const NOMBRE_NUEVO: string = "dibujo.svg";
const ANCHO_INICIAL: number = 800;
const ALTO_INICIAL: number = 600;
const LADO_MAXIMO: number = 20000;

const CLASE_BOTON_PRIMARIO: string =
  "h-10 rounded-lg bg-indigo-600 px-4 text-sm font-medium text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-10 items-center justify-center gap-2 rounded-lg border border-black/[.1] px-4 text-sm font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

const CLASE_CAMPO: string =
  "h-10 w-full rounded-lg border border-black/[.1] bg-background px-3 text-sm tabular-nums text-black dark:border-white/[.15] dark:text-zinc-50";

/** Capa modal centrada; `onCerrar` (si existe) se llama con Escape o al pulsar fuera. */
function Modal({
  etiqueta,
  onCerrar,
  children,
  ancho,
}: {
  etiqueta: string;
  onCerrar?: () => void;
  children: ReactNode;
  ancho: string;
}): React.JSX.Element {
  useEffect(() => {
    if (!onCerrar) {
      return;
    }
    const alTeclear = (evento: KeyboardEvent): void => {
      if (evento.key === "Escape") {
        onCerrar();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return (): void => window.removeEventListener("keydown", alTeclear);
  }, [onCerrar]);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 sm:items-center" onClick={onCerrar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={etiqueta}
        onClick={(evento): void => evento.stopPropagation()}
        className={`flex w-full ${ancho} flex-col gap-4 rounded-2xl border border-black/[.08] bg-white p-5 shadow-2xl dark:border-white/[.145] dark:bg-zinc-900`}
      >
        {children}
      </div>
    </div>
  );
}

function leerLado(valor: string): number | null {
  const numero: number = Number(valor);
  return Number.isFinite(numero) && numero >= 1 && numero <= LADO_MAXIMO ? numero : null;
}

interface DialogoInicioProps {
  urlVolver: string;
  ocupado: boolean;
  /** Hay un lienzo abierto que se reemplazará (se puede cancelar). */
  reemplaza: boolean;
  onAbrir: (texto: string, nombre: string) => void;
  onAbrirDrive: () => void;
  onCancelar?: () => void;
}

/** Ventana de inicio: lienzo nuevo, abrir del equipo o de Drive, pegar código o un ejemplo. */
export function DialogoInicio({
  urlVolver,
  ocupado,
  reemplaza,
  onAbrir,
  onAbrirDrive,
  onCancelar,
}: DialogoInicioProps): React.JSX.Element {
  const [ancho, setAncho] = useState<string>(String(ANCHO_INICIAL));
  const [alto, setAlto] = useState<string>(String(ALTO_INICIAL));
  const [codigo, setCodigo] = useState<string>("");
  const [aviso, setAviso] = useState<string | null>(null);
  const anchoValido: number | null = leerLado(ancho);
  const altoValido: number | null = leerLado(alto);

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      const archivo: File | undefined = aceptados[0];
      if (!archivo) {
        setAviso(rechazados > 0 ? `Solo se pueden abrir archivos ${DESCRIPCION_FORMATOS_DOCUMENTO}.` : null);
        return;
      }
      setAviso(null);
      if (esSvg(archivo)) {
        void archivo.text().then((texto: string) => onAbrir(texto, archivo.name));
        return;
      }
      abrirImagenComoDocumento(archivo)
        .then((texto: string) => onAbrir(texto, nombreDocumentoDeImagen(archivo.name)))
        .catch((error: unknown) => {
          console.error("[imagen/editar] no se pudo abrir la imagen", error);
          setAviso("No se pudo leer la imagen. Prueba con otro archivo o conviértela a PNG o JPG.");
        });
    },
    [onAbrir],
  );

  return (
    <Modal etiqueta="Editar imagen" onCerrar={onCancelar} ancho="max-w-2xl">
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-xl font-bold tracking-tight text-black dark:text-zinc-50">Editar imagen</h1>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Editor de vectores e imágenes: abre un SVG o una foto, dibuja con pluma y lápiz, combina formas, añade
            texto, efectos y máscaras, y descárgalo como SVG, PNG, WEBP o JPG. Lo que editas se guarda en este
            navegador y, si quieres, en tu Google Drive.
          </p>
        </div>
        {onCancelar ? (
          <button
            type="button"
            aria-label="Cerrar"
            onClick={onCancelar}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
          >
            <Icono nombre="cerrar" tamano={18} />
          </button>
        ) : (
          <Link
            href={urlVolver}
            className="shrink-0 rounded-lg px-2 py-1 text-sm font-medium text-zinc-600 hover:bg-black/[.05] dark:text-zinc-400 dark:hover:bg-white/[.08]"
          >
            ← Imagen
          </Link>
        )}
      </div>

      {reemplaza && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          Lo que abras reemplaza el lienzo actual. Si no está en Google Drive, descárgalo antes para no perderlo.
        </p>
      )}

      <section className="flex flex-col gap-2 rounded-xl border border-black/[.08] p-4 dark:border-white/[.145]">
        <h2 className="text-sm font-semibold text-black dark:text-zinc-50">Lienzo nuevo</h2>
        <div className="flex flex-wrap items-end gap-2">
          <label className="flex w-28 flex-col gap-1 text-[13px] text-zinc-700 dark:text-zinc-300">
            Ancho (px)
            <input type="number" min={1} max={LADO_MAXIMO} value={ancho} onChange={(e): void => setAncho(e.target.value)} className={CLASE_CAMPO} />
          </label>
          <label className="flex w-28 flex-col gap-1 text-[13px] text-zinc-700 dark:text-zinc-300">
            Alto (px)
            <input type="number" min={1} max={LADO_MAXIMO} value={alto} onChange={(e): void => setAlto(e.target.value)} className={CLASE_CAMPO} />
          </label>
          <button
            type="button"
            disabled={anchoValido === null || altoValido === null}
            onClick={(): void => {
              if (anchoValido !== null && altoValido !== null) {
                onAbrir(crearSvgVacio(anchoValido, altoValido), NOMBRE_NUEVO);
              }
            }}
            className={CLASE_BOTON_PRIMARIO}
          >
            Crear lienzo en blanco
          </button>
        </div>
      </section>

      <ZonaArchivos
        onArchivos={alRecibir}
        titulo="Arrastra un SVG o una imagen aquí o haz clic para elegirlo"
        accept={ACEPTA_DOCUMENTO}
        esAceptado={esDocumentoAbrible}
        descripcionFormatos={DESCRIPCION_FORMATOS_DOCUMENTO}
        multiple={false}
      />
      {aviso && (
        <p className="rounded-lg bg-amber-50 px-3 py-2 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">{aviso}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={ocupado} onClick={onAbrirDrive} className={CLASE_BOTON_SECUNDARIO}>
          <Icono nombre="nube" tamano={16} />
          {ocupado ? "Abriendo…" : "Abrir de Google Drive"}
        </button>
        <button type="button" onClick={(): void => onAbrir(SVG_EN_BLANCO, NOMBRE_NUEVO)} className={CLASE_BOTON_SECUNDARIO}>
          Empezar con un ejemplo
        </button>
      </div>

      <details className="flex flex-col gap-2">
        <summary className="cursor-pointer text-sm font-medium text-black dark:text-zinc-50">Pegar código SVG</summary>
        <textarea
          aria-label="Código SVG"
          value={codigo}
          onChange={(evento): void => setCodigo(evento.target.value)}
          placeholder='<svg xmlns="http://www.w3.org/2000/svg" ...>'
          spellCheck={false}
          className="mt-2 h-36 w-full resize-y rounded-lg border border-black/[.1] bg-zinc-50 p-3 font-mono text-[13px] text-black dark:border-white/[.15] dark:bg-zinc-950 dark:text-zinc-50"
        />
        <button
          type="button"
          disabled={codigo.trim() === ""}
          onClick={(): void => onAbrir(codigo, NOMBRE_NUEVO)}
          className={`${CLASE_BOTON_SECUNDARIO} mt-2 self-start`}
        >
          Editar este código
        </button>
      </details>
    </Modal>
  );
}

interface DialogoConfirmarProps {
  titulo: string;
  mensaje: string;
  confirmar: string;
  onConfirmar: () => void;
  onCancelar: () => void;
}

/** Confirmación para acciones que pueden perder trabajo. */
export function DialogoConfirmar({ titulo, mensaje, confirmar, onConfirmar, onCancelar }: DialogoConfirmarProps): React.JSX.Element {
  return (
    <Modal etiqueta={titulo} onCerrar={onCancelar} ancho="max-w-sm">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold text-black dark:text-zinc-50">{titulo}</h2>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">{mensaje}</p>
      </div>
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancelar} className={CLASE_BOTON_SECUNDARIO}>
          Cancelar
        </button>
        <button
          type="button"
          onClick={onConfirmar}
          className="h-10 rounded-lg bg-red-600 px-4 text-sm font-medium text-white hover:bg-red-500"
        >
          {confirmar}
        </button>
      </div>
    </Modal>
  );
}
