"use client";

import { formatFileSize } from "../lib/archivos";
import { IconoVideo } from "./IconoVideo";
import type { ResultadoListo } from "./useProcesoVideo";

export const CLASE_PRIMARIO: string =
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
export function BarraProgreso({ valor, etiqueta }: { valor: number | null; etiqueta: string }): React.JSX.Element {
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

interface ResultadoExportacionProps {
  resultado: ResultadoListo;
  tamanoOriginal: number | null;
  onDescargar: () => void;
}

/** Resultado exportado: vista previa, tamaños y botón de descarga. */
export function ResultadoExportacion({ resultado, tamanoOriginal, onDescargar }: ResultadoExportacionProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-2">
      <VistaResultado key={resultado.url} resultado={resultado} />
      <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400" title={resultado.nombre}>
        {resultado.nombre}
        {tamanoOriginal !== null && (
          <>
            <br />
            {formatFileSize(tamanoOriginal)} → {formatFileSize(resultado.blob.size)}
          </>
        )}
      </p>
      <button
        type="button"
        onClick={onDescargar}
        className="flex h-8 w-full items-center justify-center gap-1.5 rounded-md border border-indigo-600 px-3 text-[13px] font-medium text-indigo-700 hover:bg-indigo-50 dark:text-indigo-300 dark:hover:bg-indigo-500/10"
      >
        <IconoVideo nombre="descargar" tamano={15} />
        Descargar ({formatFileSize(resultado.blob.size)})
      </button>
    </div>
  );
}
