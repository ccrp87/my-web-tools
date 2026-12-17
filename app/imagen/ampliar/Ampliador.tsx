"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { BeforeAfterSlider } from "../quitar-fondo/BeforeAfterSlider";
import { construirNombreSalida, formatFileSize } from "../lib/archivos";
import { LADO_MAXIMO, MODELOS_AMPLIACION, validarTamano } from "../lib/ampliar";
import type { FactorAmpliacion, ValidacionTamano } from "../lib/ampliar";
import { cargarImagen, descargarBlob } from "../lib/lienzo";
import type { Tamano } from "../lib/recorte";
import type { MensajeWorker, PeticionAmpliar } from "./mensajes";

const FACTORES: readonly FactorAmpliacion[] = [2, 4];

type Fase =
  | { tipo: "inactivo" }
  | { tipo: "descargando"; porcentaje: number }
  | { tipo: "ampliando"; actual: number; total: number }
  | { tipo: "error"; mensaje: string };

interface ImagenCargada {
  archivo: File;
  url: string;
  tamano: Tamano;
}

interface ResultadoAmpliacion {
  blob: Blob;
  url: string;
  tamano: Tamano;
  factor: FactorAmpliacion;
}

const CLASE_BOTON_PRINCIPAL: string =
  "flex h-12 items-center justify-center gap-2 rounded-xl bg-foreground text-[15px] font-semibold text-background transition-colors hover:bg-[#383838] disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-[#ccc]";

const CLASE_BOTON_SECUNDARIO: string =
  "flex h-12 items-center justify-center gap-2 rounded-xl border border-black/[.1] text-[15px] font-medium text-black transition-colors hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

function textoFase(fase: Fase): string {
  if (fase.tipo === "descargando") {
    return `Descargando el modelo... ${fase.porcentaje}%`;
  }
  if (fase.tipo === "ampliando") {
    return `Ampliando... tesela ${fase.actual} de ${fase.total}`;
  }
  return "";
}

function porcentajeFase(fase: Fase): number {
  if (fase.tipo === "descargando") {
    return fase.porcentaje;
  }
  if (fase.tipo === "ampliando") {
    return Math.round(((fase.actual - 1) / fase.total) * 100);
  }
  return 0;
}

/** Amplía una imagen ×2 o ×4 con un modelo de super-resolución que corre en un Web Worker. */
export function Ampliador(): React.JSX.Element {
  const [imagen, setImagen] = useState<ImagenCargada | null>(null);
  const [factor, setFactor] = useState<FactorAmpliacion>(2);
  const [fase, setFase] = useState<Fase>({ tipo: "inactivo" });
  const [resultado, setResultado] = useState<ResultadoAmpliacion | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const urlsRef = useRef<{ imagen: string | null; resultado: string | null }>({ imagen: null, resultado: null });

  const trabajando: boolean = fase.tipo === "descargando" || fase.tipo === "ampliando";

  const fijarResultado = useCallback((nuevo: ResultadoAmpliacion | null): void => {
    if (urlsRef.current.resultado) {
      URL.revokeObjectURL(urlsRef.current.resultado);
    }
    urlsRef.current.resultado = nuevo?.url ?? null;
    setResultado(nuevo);
  }, []);

  const terminarWorker = useCallback((): void => {
    workerRef.current?.terminate();
    workerRef.current = null;
  }, []);

  useEffect(() => {
    const urls = urlsRef.current;
    return (): void => {
      terminarWorker();
      if (urls.imagen) {
        URL.revokeObjectURL(urls.imagen);
      }
      if (urls.resultado) {
        URL.revokeObjectURL(urls.resultado);
      }
    };
  }, [terminarWorker]);

  const alRecibir = useCallback(
    async (aceptados: File[], rechazados: number): Promise<void> => {
      const archivo: File | undefined = aceptados[0];
      if (!archivo) {
        setAviso(rechazados > 0 ? "El archivo no es JPG, PNG o WEBP." : null);
        return;
      }
      try {
        const bitmap: ImageBitmap = await cargarImagen(archivo);
        const tamano: Tamano = { ancho: bitmap.width, alto: bitmap.height };
        bitmap.close();
        if (urlsRef.current.imagen) {
          URL.revokeObjectURL(urlsRef.current.imagen);
        }
        const url: string = URL.createObjectURL(archivo);
        urlsRef.current.imagen = url;
        setImagen({ archivo, url, tamano });
        fijarResultado(null);
        setFase({ tipo: "inactivo" });
        setAviso(aceptados.length > 1 ? "Esta herramienta amplía una imagen a la vez: se usó la primera." : null);
      } catch (error: unknown) {
        console.error("[imagen/ampliar] no se pudo leer", archivo.name, error);
        setAviso("No se pudo leer la imagen.");
      }
    },
    [fijarResultado],
  );

  const cambiarFactor = (nuevo: FactorAmpliacion): void => {
    setFactor(nuevo);
    fijarResultado(null);
    setFase({ tipo: "inactivo" });
  };

  const obtenerWorker = (): Worker => {
    if (!workerRef.current) {
      workerRef.current = new Worker(new URL("./ampliar.worker.ts", import.meta.url), { type: "module" });
    }
    return workerRef.current;
  };

  const ampliar = async (tamanoEntrada: Tamano): Promise<void> => {
    if (!imagen) {
      return;
    }
    fijarResultado(null);
    setFase({ tipo: "descargando", porcentaje: 0 });
    const factorElegido: FactorAmpliacion = factor;
    try {
      const bitmap: ImageBitmap = await createImageBitmap(imagen.archivo, {
        imageOrientation: "from-image",
        resizeWidth: tamanoEntrada.ancho,
        resizeHeight: tamanoEntrada.alto,
        resizeQuality: "high",
      });
      const worker: Worker = obtenerWorker();
      worker.onmessage = (evento: MessageEvent<MensajeWorker>): void => {
        const mensaje: MensajeWorker = evento.data;
        if (mensaje.tipo === "descarga") {
          setFase({ tipo: "descargando", porcentaje: mensaje.porcentaje });
        } else if (mensaje.tipo === "tesela") {
          setFase({ tipo: "ampliando", actual: mensaje.actual, total: mensaje.total });
        } else if (mensaje.tipo === "listo") {
          fijarResultado({
            blob: mensaje.blob,
            url: URL.createObjectURL(mensaje.blob),
            tamano: { ancho: mensaje.ancho, alto: mensaje.alto },
            factor: factorElegido,
          });
          setFase({ tipo: "inactivo" });
        } else {
          setFase({ tipo: "error", mensaje: mensaje.mensaje });
        }
      };
      worker.onerror = (evento: ErrorEvent): void => {
        console.error("[imagen/ampliar] error del worker", evento);
        terminarWorker();
        setFase({ tipo: "error", mensaje: "El proceso en segundo plano falló. Prueba con una imagen más pequeña." });
      };
      const peticion: PeticionAmpliar = { tipo: "ampliar", bitmap, factor: factorElegido };
      worker.postMessage(peticion, [bitmap]);
    } catch (error: unknown) {
      console.error("[imagen/ampliar] no se pudo iniciar", error);
      setFase({ tipo: "error", mensaje: "No se pudo preparar la imagen." });
    }
  };

  const cancelar = (): void => {
    terminarWorker();
    setFase({ tipo: "inactivo" });
  };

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
        {aviso && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {aviso}
          </p>
        )}
      </div>
    );
  }

  const validacion: ValidacionTamano = validarTamano(imagen.tamano, factor);
  const nombreSalida: string = construirNombreSalida(imagen.archivo.name, `_x${resultado?.factor ?? factor}`, "image/png");

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-4">
        <div className="overflow-hidden rounded-2xl bg-zinc-900 p-4 sm:p-6">
          {resultado ? (
            <BeforeAfterSlider
              beforeSrc={imagen.url}
              beforeAlt="Imagen original"
              afterSrc={resultado.url}
              afterAlt={`Imagen ampliada ×${resultado.factor}`}
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local (blob:)
            <img src={imagen.url} alt="Imagen a ampliar" className="mx-auto max-h-[560px] w-auto rounded object-contain" />
          )}
        </div>
        <ZonaArchivos
          onArchivos={(aceptados: File[], rechazados: number): void => {
            if (!trabajando) {
              void alRecibir(aceptados, rechazados);
            }
          }}
          compacta
          multiple={false}
          titulo="Cambiar imagen"
        />
        {aviso && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            {aviso}
          </p>
        )}
      </section>

      <aside className="flex min-w-0 flex-[1_1_300px] flex-col gap-5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold text-black dark:text-zinc-50">Ampliar</h2>
          <span className="truncate text-[13px] text-zinc-600 dark:text-zinc-400">
            {imagen.archivo.name} · {imagen.tamano.ancho} × {imagen.tamano.alto} · {formatFileSize(imagen.archivo.size)}
          </span>
        </div>

        <div className="flex flex-col gap-2.5">
          <span className="text-sm font-medium text-black dark:text-zinc-50">Factor</span>
          <div role="group" aria-label="Factor de ampliación" className="grid grid-cols-2 gap-1.5">
            {FACTORES.map((opcion: FactorAmpliacion) => {
              const activo: boolean = opcion === factor;
              return (
                <button
                  key={opcion}
                  type="button"
                  aria-pressed={activo}
                  disabled={trabajando}
                  onClick={(): void => cambiarFactor(opcion)}
                  className={`h-10 rounded-lg border text-[13px] font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    activo
                      ? "border-foreground bg-foreground text-background"
                      : "border-black/[.1] bg-background text-zinc-700 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
                  }`}
                >
                  ×{opcion} · hasta {LADO_MAXIMO[opcion]} px
                </button>
              );
            })}
          </div>
          <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
            Resultado: {validacion.tamanoReducido.ancho * factor} × {validacion.tamanoReducido.alto * factor} px
          </span>
        </div>

        {!validacion.valido && (
          <p className="rounded-lg bg-amber-50 px-3 py-2.5 text-[13px] leading-5 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Para ×{factor} el lado mayor puede medir hasta {validacion.ladoMaximo} px: con más tardaría muchos minutos o
            agotaría la memoria. Se reducirá primero a {validacion.tamanoReducido.ancho} × {validacion.tamanoReducido.alto}{" "}
            px.
          </p>
        )}

        {trabajando && (
          <div className="flex flex-col gap-2" role="status" aria-live="polite">
            <span className="text-[13px] text-zinc-700 dark:text-zinc-300">{textoFase(fase)}</span>
            <span className="h-1.5 overflow-hidden rounded-full bg-indigo-100 dark:bg-indigo-950">
              <span
                className="block h-full rounded-full bg-indigo-600 transition-[width]"
                style={{ width: `${Math.max(4, porcentajeFase(fase))}%` }}
              />
            </span>
          </div>
        )}

        {fase.tipo === "error" && (
          <p className="rounded-lg bg-red-50 px-3 py-2.5 text-[13px] text-red-800 dark:bg-red-950 dark:text-red-300">
            {fase.mensaje}
          </p>
        )}

        <div className="flex flex-col gap-2.5">
          {trabajando ? (
            <button type="button" onClick={cancelar} className={CLASE_BOTON_SECUNDARIO}>
              Cancelar
            </button>
          ) : (
            <button
              type="button"
              onClick={(): void => {
                void ampliar(validacion.tamanoReducido);
              }}
              className={CLASE_BOTON_PRINCIPAL}
            >
              <Icono nombre="ampliar" tamano={18} />
              {validacion.valido ? `Ampliar ×${factor}` : `Reducir y ampliar ×${factor}`}
            </button>
          )}
          {resultado && !trabajando && (
            <button
              type="button"
              onClick={(): void => descargarBlob(resultado.blob, nombreSalida)}
              className={CLASE_BOTON_SECUNDARIO}
            >
              <Icono nombre="descargar" tamano={18} />
              Descargar PNG · {resultado.tamano.ancho} × {resultado.tamano.alto} · {formatFileSize(resultado.blob.size)}
            </button>
          )}
        </div>

        <p className="text-xs leading-5 text-zinc-600 dark:text-zinc-400">
          La imagen no sale de tu equipo. La primera vez se descarga el modelo (unos{" "}
          {MODELOS_AMPLIACION[factor].tamanoMb} MB) y queda guardado en el navegador. Puede tardar varios minutos; la
          transparencia no se conserva.
        </p>
      </aside>
    </div>
  );
}
