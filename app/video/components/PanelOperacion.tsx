"use client";

import { formatFileSize } from "../lib/archivos";
import type { ConfiguracionOperacion, DatosOperacion } from "../operaciones/tipos";
import { Seccion } from "./Controles";
import { IconoVideo } from "./IconoVideo";
import type { ProcesoVideo, ResultadoListo } from "./useProcesoVideo";

interface PanelOperacionProps {
  datos: DatosOperacion;
  configuracion: ConfiguracionOperacion;
  proceso: ProcesoVideo;
  onProcesar: () => void;
  onDescargar: () => void;
}

const CLASE_PRIMARIO: string =
  "flex h-8 w-full items-center justify-center gap-1.5 rounded-md bg-indigo-600 px-3 text-[13px] font-medium text-white shadow-sm hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50";

/** Vista previa del resultado según su tipo MIME. */
function VistaResultado({ resultado }: { resultado: ResultadoListo }): React.JSX.Element {
  const tipo: string = resultado.blob.type;
  const clase: string = "max-h-48 w-full rounded-md bg-black/[.04] object-contain dark:bg-white/[.06]";
  if (tipo.startsWith("image/")) {
    // eslint-disable-next-line @next/next/no-img-element -- URL de objeto local, next/image no aplica.
    return <img src={resultado.url} alt="Resultado" className={clase} />;
  }
  if (tipo.startsWith("audio/")) {
    return <audio src={resultado.url} controls className="w-full" />;
  }
  return <video src={resultado.url} controls playsInline className={clase} />;
}

/** Barra de progreso fina; sin valor se anima indeterminada. */
function BarraProgreso({ valor, etiqueta }: { valor: number | null; etiqueta: string }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
        <span>{etiqueta}</span>
        {valor !== null && <span className="tabular-nums">{Math.round(valor * 100)}%</span>}
      </div>
      <div
        role="progressbar"
        aria-label={etiqueta}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={valor === null ? undefined : Math.round(valor * 100)}
        className="h-1.5 overflow-hidden rounded-full bg-black/[.08] dark:bg-white/[.1]"
      >
        <div
          className={`h-full rounded-full bg-indigo-600 transition-[width] ${valor === null ? "w-1/3 animate-pulse" : ""}`}
          style={valor === null ? undefined : { width: `${valor * 100}%` }}
        />
      </div>
    </div>
  );
}

/** Panel derecho: ajustes de la operación activa, botón de exportar y resultado. */
export function PanelOperacion({ datos, configuracion, proceso, onProcesar, onDescargar }: PanelOperacionProps): React.JSX.Element {
  const procesando: boolean = proceso.estado === "procesando";
  const sinVideo: boolean = proceso.archivo === null;
  const bloqueo: string | null = sinVideo ? "Abre un video para empezar." : configuracion.motivoBloqueo;

  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-black/[.06] px-3 text-[12px] font-semibold text-zinc-800 dark:border-white/[.08] dark:text-zinc-100">
        <IconoVideo nombre={datos.icono} tamano={15} />
        {datos.etiqueta}
        <kbd className="ml-auto rounded border border-black/[.1] px-1 text-[10px] font-normal text-zinc-500 dark:border-white/[.15]">
          {datos.tecla}
        </kbd>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        {(proceso.error || proceso.aviso) && (
          <div className="flex flex-col gap-2 border-b border-black/[.06] px-3 py-3 dark:border-white/[.08]">
            {proceso.error && (
              <p role="alert" className="rounded-md bg-red-50 px-2.5 py-2 text-[12px] leading-4 text-red-800 dark:bg-red-950 dark:text-red-300">
                {proceso.error}
              </p>
            )}
            {proceso.aviso && (
              <p className="rounded-md bg-amber-50 px-2.5 py-2 text-[12px] leading-4 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                {proceso.aviso}
              </p>
            )}
          </div>
        )}
        <Seccion titulo="Ajustes">
          <fieldset disabled={procesando || sinVideo} className="flex min-w-0 flex-col gap-3 disabled:opacity-60">
            {configuracion.ajustes}
          </fieldset>
        </Seccion>
        <Seccion titulo="Exportar">
          {proceso.cargaFfmpeg !== null && (
            <BarraProgreso valor={proceso.cargaFfmpeg / 100} etiqueta="Descargando el motor de video (solo la primera vez)" />
          )}
          {procesando && <BarraProgreso valor={proceso.progreso} etiqueta={datos.accionEnCurso} />}
          {bloqueo && !procesando && <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">{bloqueo}</p>}
          <button type="button" disabled={procesando || bloqueo !== null} onClick={onProcesar} className={CLASE_PRIMARIO}>
            <IconoVideo nombre={datos.icono} tamano={15} />
            {procesando ? datos.accionEnCurso : datos.accion}
          </button>
          {proceso.resultado && (
            <div className="flex flex-col gap-2">
              <VistaResultado key={proceso.resultado.url} resultado={proceso.resultado} />
              <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400" title={proceso.resultado.nombre}>
                {proceso.resultado.nombre}
                {proceso.archivo && (
                  <>
                    <br />
                    {formatFileSize(proceso.archivo.size)} → {formatFileSize(proceso.resultado.blob.size)}
                  </>
                )}
              </p>
              <button
                type="button"
                onClick={onDescargar}
                className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-indigo-600 px-3 text-[13px] font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
              >
                <IconoVideo nombre="descargar" tamano={15} />
                Descargar ({formatFileSize(proceso.resultado.blob.size)})
              </button>
            </div>
          )}
        </Seccion>
      </div>
    </>
  );
}
