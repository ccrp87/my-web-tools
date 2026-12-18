"use client";

import { useCallback, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { construirNombreConExtension, extensionDeTipo, formatFileSize, porcentajeAhorro } from "../lib/archivos";
import { descargarBlob } from "../lib/lienzo";
import type { Tamano } from "../lib/recorte";
import { esSvg, TIPO_SVG } from "../lib/svg";
import { extraerColores, reemplazarColor } from "../lib/svgColores";
import type { ColorSvg } from "../lib/svgColores";
import { exportarRaster, fijarTamanoSvg, formatearSvg, limpiarSvg, SVG_EN_BLANCO } from "../lib/svgEditor";
import type { OpcionesLimpieza } from "../lib/svgEditor";
import { bytesDeTexto } from "../lib/svgLimpieza";
import { PaletaColores } from "./PaletaColores";
import { PanelExportar } from "./PanelExportar";
import type { FormatoExportacion } from "./PanelExportar";
import { PanelLimpiar } from "./PanelLimpiar";
import { PanelTamano } from "./PanelTamano";
import { useDocumentoSvg } from "./useDocumentoSvg";

/** Calidad de WEBP/JPG al exportar (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;
const SUFIJO_SALIDA: string = "_editado";
const NOMBRE_NUEVO: string = "dibujo.svg";

interface Aviso {
  tipo: "info" | "error";
  texto: string;
}

const CLASE_BOTON_ICONO: string =
  "flex h-10 w-10 items-center justify-center rounded-lg border border-black/[.1] text-zinc-700 hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]";

const CLASE_BOTON_SECUNDARIO: string =
  "h-11 rounded-xl border border-black/[.1] px-4 text-sm font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

/** Fondo de cuadros para que se vean las zonas transparentes. */
const FONDO_CUADROS: React.CSSProperties = {
  backgroundImage: "repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%)",
  backgroundSize: "20px 20px",
};

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3 border-t border-black/[.08] pt-4 dark:border-white/[.145]">
      <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{titulo}</h3>
      {children}
    </section>
  );
}

function AvisoEditor({ aviso }: { aviso: Aviso }): React.JSX.Element {
  const clases: string =
    aviso.tipo === "error"
      ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300"
      : "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300";
  return <p className={`rounded-lg px-4 py-3 text-sm ${clases}`}>{aviso.texto}</p>;
}

/** Pantalla inicial: abrir un archivo, pegar código o empezar con un ejemplo. */
function InicioEditor({ onAbrir }: { onAbrir: (texto: string, nombre: string) => void }): React.JSX.Element {
  const [codigo, setCodigo] = useState<string>("");
  const [aviso, setAviso] = useState<string | null>(null);

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      const archivo: File | undefined = aceptados[0];
      if (!archivo) {
        setAviso(rechazados > 0 ? "Solo se pueden abrir archivos SVG." : null);
        return;
      }
      void archivo.text().then((texto: string) => onAbrir(texto, archivo.name));
    },
    [onAbrir],
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <ZonaArchivos
        onArchivos={alRecibir}
        titulo="Arrastra tu SVG aquí o haz clic para elegirlo"
        accept={`${TIPO_SVG},.svg`}
        esAceptado={esSvg}
        descripcionFormatos="SVG"
        multiple={false}
      />
      {aviso && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {aviso}
        </p>
      )}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <label htmlFor="codigo-inicial" className="text-sm font-medium text-black dark:text-zinc-50">
          O pega el código SVG
        </label>
        <textarea
          id="codigo-inicial"
          value={codigo}
          onChange={(evento): void => setCodigo(evento.target.value)}
          placeholder='<svg xmlns="http://www.w3.org/2000/svg" ...>'
          spellCheck={false}
          className="h-40 w-full resize-y rounded-lg border border-black/[.1] bg-zinc-50 p-3 font-mono text-[13px] text-black dark:border-white/[.15] dark:bg-zinc-950 dark:text-zinc-50"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={codigo.trim() === ""}
            onClick={(): void => onAbrir(codigo, NOMBRE_NUEVO)}
            className={CLASE_BOTON_SECUNDARIO}
          >
            Editar este código
          </button>
          <button type="button" onClick={(): void => onAbrir(SVG_EN_BLANCO, NOMBRE_NUEVO)} className={CLASE_BOTON_SECUNDARIO}>
            Empezar con un ejemplo
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditorSvg(): React.JSX.Element {
  const documento = useDocumentoSvg();
  const { texto, info, cambiar } = documento;
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [exportando, setExportando] = useState<boolean>(false);

  const colores: ColorSvg[] = useMemo(() => (info ? extraerColores(texto) : []), [info, texto]);
  const vistaPrevia: string | null = info ? `data:${TIPO_SVG};charset=utf-8,${encodeURIComponent(texto)}` : null;

  /** Aplica una operación sobre el texto e informa del error si falla. */
  const operar = (operacion: (actual: string) => string, exito?: (antes: string, despues: string) => string): void => {
    try {
      const resultado: string = operacion(texto);
      cambiar(resultado);
      setAviso(exito ? { tipo: "info", texto: exito(texto, resultado) } : null);
    } catch (error: unknown) {
      setAviso({ tipo: "error", texto: mensajeDe(error) });
    }
  };

  const limpiar = (opciones: OpcionesLimpieza): void =>
    operar(
      (actual: string): string => limpiarSvg(actual, opciones),
      (antes: string, despues: string): string => {
        const bytesAntes: number = bytesDeTexto(antes);
        const bytesDespues: number = bytesDeTexto(despues);
        return `Limpio: ${formatFileSize(bytesAntes)} → ${formatFileSize(bytesDespues)} (${porcentajeAhorro(bytesAntes, bytesDespues)} % menos).`;
      },
    );

  const exportar = async (formato: FormatoExportacion, tamano: Tamano): Promise<void> => {
    if (formato === "svg") {
      descargarBlob(new Blob([texto], { type: TIPO_SVG }), construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, "svg"));
      return;
    }
    setExportando(true);
    try {
      const blob: Blob = await exportarRaster(texto, tamano, formato, CALIDAD_EXPORTACION);
      descargarBlob(blob, construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, extensionDeTipo(formato)));
    } catch (error: unknown) {
      console.error("[imagen/editar-svg] no se pudo exportar", error);
      setAviso({ tipo: "error", texto: "No se pudo generar la imagen. Prueba con una escala menor." });
    } finally {
      setExportando(false);
    }
  };

  if (!documento.abierto) {
    return <InicioEditor onAbrir={documento.abrir} />;
  }

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <div
          className="flex h-[min(60vh,520px)] items-center justify-center overflow-hidden rounded-2xl border border-black/[.08] p-4 dark:border-white/[.145]"
          style={FONDO_CUADROS}
        >
          {vistaPrevia ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local (data:); <img> no ejecuta scripts del SVG
            <img src={vistaPrevia} alt="Vista previa del SVG" className="h-full w-full object-contain" />
          ) : (
            <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-300">
              {documento.error ?? "El SVG no es válido."}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <label htmlFor="codigo-svg" className="text-sm font-medium text-black dark:text-zinc-50">
            Código
          </label>
          <textarea
            id="codigo-svg"
            value={texto}
            onChange={(evento): void => cambiar(evento.target.value, "escritura")}
            spellCheck={false}
            className="h-80 w-full resize-y rounded-xl border border-black/[.1] bg-background p-3 font-mono text-[13px] leading-5 text-black dark:border-white/[.15] dark:text-zinc-50"
          />
        </div>
      </section>

      <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-lg font-semibold text-black dark:text-zinc-50">{documento.nombre}</h2>
            {info && (
              <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
                {info.tamano.ancho} × {info.tamano.alto} · {info.elementos} elementos · {formatFileSize(info.bytes)}
              </span>
            )}
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              aria-label="Deshacer"
              title="Deshacer"
              disabled={!documento.puedeDeshacer}
              onClick={documento.deshacer}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="deshacer" tamano={18} />
            </button>
            <button
              type="button"
              aria-label="Rehacer"
              title="Rehacer"
              disabled={!documento.puedeRehacer}
              onClick={documento.rehacer}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="rehacer" tamano={18} />
            </button>
          </div>
        </div>

        {info?.tieneScripts && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Este SVG contiene scripts o eventos. La vista previa no los ejecuta; «Limpiar» los quita.
          </p>
        )}
        {aviso && <AvisoEditor aviso={aviso} />}

        {info ? (
          <>
            <Seccion titulo={`Colores (${colores.length})`}>
              <PaletaColores
                colores={colores}
                onCambiar={(clave: string, nuevoHex: string, grupo: string): void => {
                  cambiar(reemplazarColor(texto, clave, nuevoHex), grupo);
                  setAviso(null);
                }}
              />
            </Seccion>

            <Seccion titulo="Tamaño">
              <PanelTamano
                key={`${info.tamano.ancho}x${info.tamano.alto}`}
                actual={info.tamano}
                onAplicar={(tamano: Tamano): void => operar((actual: string): string => fijarTamanoSvg(actual, tamano))}
              />
            </Seccion>

            <Seccion titulo="Limpiar código">
              <PanelLimpiar onLimpiar={limpiar} onFormatear={(): void => operar(formatearSvg)} />
            </Seccion>

            <Seccion titulo="Descargar">
              <PanelExportar
                tamano={info.tamano}
                exportando={exportando}
                onExportar={(formato: FormatoExportacion, tamano: Tamano): void => {
                  void exportar(formato, tamano);
                }}
              />
            </Seccion>
          </>
        ) : (
          <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
            Corrige el código o deshaz el último cambio para seguir editando.
          </p>
        )}

        <button
          type="button"
          onClick={(): void => {
            documento.cerrar();
            setAviso(null);
          }}
          className="h-10 rounded-lg text-sm font-medium text-zinc-600 hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.06]"
        >
          Abrir otro SVG
        </button>
      </aside>
    </div>
  );
}
