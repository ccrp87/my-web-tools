"use client";

import { useCallback, useEffect, useState } from "react";
import { GrupoSegmentado } from "../components/GrupoSegmentado";
import type { OpcionSegmento } from "../components/GrupoSegmentado";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { construirNombreSalida, tipoSalidaDe } from "../lib/archivos";
import type { TipoImagenSalida } from "../lib/archivos";
import { cargarImagen, codificar, descargarBlob } from "../lib/lienzo";
import { INTENSIDAD_INICIAL, INTENSIDAD_MAXIMA, INTENSIDAD_MINIMA } from "../lib/pixelar";
import type { EfectoPrivacidad } from "../lib/pixelar";
import type { Rect } from "../lib/recorte";
import { detectarCaras } from "./detectarCaras";
import { renderizarPixelado } from "./efectos";
import { EscenarioPixelar } from "./EscenarioPixelar";
import type { ZonaPrivacidad } from "./EscenarioPixelar";

/** Calidad de JPG/WEBP al exportar (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;

const OPCIONES_EFECTO: readonly OpcionSegmento<EfectoPrivacidad>[] = [
  { id: "pixelar", etiqueta: "Pixelar" },
  { id: "difuminar", etiqueta: "Difuminar" },
];

interface ImagenCargada {
  archivo: File;
  bitmap: ImageBitmap;
}

interface Aviso {
  tipo: "info" | "alerta";
  texto: string;
}

const CLASE_AVISO: Readonly<Record<Aviso["tipo"], string>> = {
  info: "bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200",
  alerta: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
};

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-12 items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

function nuevaZona(rect: Rect, origen: ZonaPrivacidad["origen"]): ZonaPrivacidad {
  return { id: crypto.randomUUID(), rect, origen };
}

export function Pixelador(): React.JSX.Element {
  const [imagen, setImagen] = useState<ImagenCargada | null>(null);
  const [zonas, setZonas] = useState<ZonaPrivacidad[]>([]);
  const [seleccionadaId, setSeleccionadaId] = useState<string | null>(null);
  const [efecto, setEfecto] = useState<EfectoPrivacidad>("pixelar");
  const [intensidad, setIntensidad] = useState<number>(INTENSIDAD_INICIAL);
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [cargando, setCargando] = useState<boolean>(false);
  const [detectando, setDetectando] = useState<boolean>(false);
  const [exportando, setExportando] = useState<boolean>(false);

  // Libera el bitmap anterior al cambiar de imagen y al salir de la página.
  useEffect(() => {
    return (): void => imagen?.bitmap.close();
  }, [imagen]);

  const alRecibir = useCallback(async (aceptados: File[], rechazados: number): Promise<void> => {
    const archivo: File | undefined = aceptados[0];
    if (!archivo) {
      setAviso(rechazados > 0 ? { tipo: "alerta", texto: "Elige una imagen JPG, PNG o WEBP." } : null);
      return;
    }
    setCargando(true);
    try {
      const bitmap: ImageBitmap = await cargarImagen(archivo);
      setImagen({ archivo, bitmap });
      setZonas([]);
      setSeleccionadaId(null);
      setAviso(
        aceptados.length > 1
          ? { tipo: "alerta", texto: "Esta herramienta trabaja con una imagen a la vez: se cargó la primera." }
          : null,
      );
    } catch (error: unknown) {
      console.error("[imagen/pixelar] no se pudo leer", archivo.name, error);
      setAviso({ tipo: "alerta", texto: "No se pudo leer la imagen." });
    } finally {
      setCargando(false);
    }
  }, []);

  const detectar = async (): Promise<void> => {
    if (!imagen) {
      return;
    }
    setDetectando(true);
    setAviso({ tipo: "info", texto: "Buscando caras... La primera vez se descarga el detector (solo el modelo, tu imagen no sale del equipo)." });
    try {
      const caras: Rect[] = await detectarCaras(imagen.bitmap);
      // Las caras nuevas sustituyen a las detectadas antes; las zonas a mano se conservan.
      setZonas((actuales: ZonaPrivacidad[]) => [
        ...actuales.filter((zona: ZonaPrivacidad) => zona.origen === "manual"),
        ...caras.map((cara: Rect) => nuevaZona(cara, "auto")),
      ]);
      setSeleccionadaId(null);
      setAviso(
        caras.length === 0
          ? {
              tipo: "alerta",
              texto: "No se encontraron caras. Funciona mejor con caras de frente y cercanas; puedes marcarlas arrastrando sobre la imagen.",
            }
          : { tipo: "info", texto: `Se ${caras.length === 1 ? "detectó 1 cara" : `detectaron ${caras.length} caras`}. Revisa que no falte ninguna.` },
      );
    } catch (error: unknown) {
      console.error("[imagen/pixelar] falló la detección", error);
      setAviso({
        tipo: "alerta",
        texto: "No se pudo cargar el detector de caras. Revisa tu conexión o marca las zonas a mano.",
      });
    } finally {
      setDetectando(false);
    }
  };

  const crearZona = useCallback((rect: Rect): void => {
    const zona: ZonaPrivacidad = nuevaZona(rect, "manual");
    setZonas((actuales: ZonaPrivacidad[]) => [...actuales, zona]);
    setSeleccionadaId(zona.id);
  }, []);

  const cambiarZona = useCallback((id: string, rect: Rect): void => {
    setZonas((actuales: ZonaPrivacidad[]) =>
      actuales.map((zona: ZonaPrivacidad) => (zona.id === id ? { ...zona, rect } : zona)),
    );
  }, []);

  const borrarZona = useCallback((id: string): void => {
    setZonas((actuales: ZonaPrivacidad[]) => actuales.filter((zona: ZonaPrivacidad) => zona.id !== id));
    setSeleccionadaId((actual: string | null) => (actual === id ? null : actual));
  }, []);

  const descargar = async (): Promise<void> => {
    if (!imagen) {
      return;
    }
    setExportando(true);
    try {
      const tipo: TipoImagenSalida = tipoSalidaDe(imagen.archivo.type);
      const lienzo: HTMLCanvasElement = renderizarPixelado(
        imagen.bitmap,
        zonas.map((zona: ZonaPrivacidad) => zona.rect),
        efecto,
        intensidad,
      );
      const blob: Blob = await codificar(lienzo, tipo, CALIDAD_EXPORTACION);
      descargarBlob(blob, construirNombreSalida(imagen.archivo.name, "_pixelada", tipo));
    } catch (error: unknown) {
      console.error("[imagen/pixelar] no se pudo exportar", error);
      setAviso({ tipo: "alerta", texto: "No se pudo generar la imagen. Intenta con una imagen más pequeña." });
    } finally {
      setExportando(false);
    }
  };

  const cambiarImagen = (): void => {
    setImagen(null);
    setZonas([]);
    setSeleccionadaId(null);
    setAviso(null);
  };

  const bloqueAviso: React.JSX.Element | null = aviso && (
    <p role="status" className={`rounded-lg px-4 py-3 text-sm ${CLASE_AVISO[aviso.tipo]}`}>
      {aviso.texto}
    </p>
  );

  if (!imagen) {
    return (
      <div className="flex w-full flex-col gap-4">
        <ZonaArchivos
          onArchivos={(aceptados: File[], rechazados: number): void => {
            void alRecibir(aceptados, rechazados);
          }}
          multiple={false}
          titulo="Arrastra una imagen aquí o haz clic para elegirla"
        />
        {cargando && <p className="text-sm text-zinc-600 dark:text-zinc-400">Cargando imagen...</p>}
        {bloqueAviso}
      </div>
    );
  }

  const ocupado: boolean = detectando || exportando;

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <div className="overflow-hidden rounded-2xl bg-zinc-900 p-4 sm:p-6">
          <EscenarioPixelar
            bitmap={imagen.bitmap}
            zonas={zonas}
            seleccionadaId={seleccionadaId}
            efecto={efecto}
            intensidad={intensidad}
            onCrear={crearZona}
            onCambiar={cambiarZona}
            onSeleccionar={setSeleccionadaId}
            onBorrar={borrarZona}
          />
        </div>
        <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
          Arrastra sobre la imagen para tapar una zona (caras, matrículas, datos). Arrastra una zona para moverla;
          selecciónala y pulsa Supr para borrarla.
        </p>
        {bloqueAviso}
      </section>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Ajustes</h2>
          <span className="truncate text-[13px] text-zinc-600 dark:text-zinc-400">
            {imagen.archivo.name} · {imagen.bitmap.width} × {imagen.bitmap.height}
          </span>
        </div>

        <button
          type="button"
          disabled={ocupado}
          onClick={(): void => {
            void detectar();
          }}
          className="flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-700 text-[15px] font-semibold text-white transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Icono nombre="pixelar" tamano={18} />
          {detectando ? "Detectando caras..." : "Detectar caras"}
        </button>

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-black dark:text-zinc-50">Efecto</span>
          <GrupoSegmentado
            etiqueta="Efecto"
            opciones={OPCIONES_EFECTO}
            valor={efecto}
            onCambio={setEfecto}
            columnas={2}
            deshabilitado={exportando}
          />
        </div>

        <div className="flex flex-col gap-2.5">
          <div className="flex items-baseline justify-between">
            <label htmlFor="intensidad" className="text-sm font-medium text-black dark:text-zinc-50">
              Intensidad
            </label>
            <span className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">{intensidad}%</span>
          </div>
          <input
            id="intensidad"
            type="range"
            min={INTENSIDAD_MINIMA}
            max={INTENSIDAD_MAXIMA}
            value={intensidad}
            disabled={exportando}
            onChange={(evento): void => setIntensidad(Number(evento.target.value))}
            className="w-full accent-indigo-700"
          />
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-black dark:text-zinc-50">Zonas ({zonas.length})</span>
            {zonas.length > 0 && (
              <button
                type="button"
                onClick={(): void => {
                  setZonas([]);
                  setSeleccionadaId(null);
                }}
                className="h-9 rounded-lg px-2.5 text-[13px] font-medium text-zinc-600 hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.06]"
              >
                Borrar todas
              </button>
            )}
          </div>
          {zonas.length === 0 ? (
            <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
              Aún no hay zonas. Detecta caras o dibuja una zona sobre la imagen.
            </p>
          ) : (
            <ul className="flex max-h-56 flex-col gap-1 overflow-y-auto">
              {zonas.map((zona: ZonaPrivacidad, indice: number) => (
                <li key={zona.id} className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-pressed={zona.id === seleccionadaId}
                    onClick={(): void => setSeleccionadaId(zona.id)}
                    className={`flex h-9 flex-1 items-center gap-2 rounded-lg px-2.5 text-left text-[13px] ${
                      zona.id === seleccionadaId
                        ? "bg-indigo-50 text-indigo-900 dark:bg-indigo-950 dark:text-indigo-200"
                        : "text-zinc-700 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.06]"
                    }`}
                  >
                    <span className="font-semibold">{indice + 1}</span>
                    <span>{zona.origen === "auto" ? "Cara" : "A mano"}</span>
                    <span className="ml-auto text-zinc-500">
                      {zona.rect.ancho} × {zona.rect.alto}
                    </span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Borrar zona ${indice + 1}`}
                    onClick={(): void => borrarZona(zona.id)}
                    className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-500 hover:bg-black/[.05] dark:hover:bg-white/[.08]"
                  >
                    <Icono nombre="cerrar" tamano={16} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            disabled={ocupado || zonas.length === 0}
            onClick={(): void => {
              void descargar();
            }}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]"
          >
            <Icono nombre="descargar" tamano={18} />
            {exportando ? "Generando..." : "Descargar"}
          </button>
          <button type="button" disabled={ocupado} onClick={cambiarImagen} className={CLASE_BOTON_SECUNDARIO}>
            Cambiar imagen
          </button>
        </div>
      </aside>
    </div>
  );
}
