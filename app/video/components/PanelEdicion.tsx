"use client";

import { AJUSTES_HERRAMIENTA } from "../herramientas/ajustes";
import type { ContextoHerramienta, DatosHerramienta } from "../herramientas/tipos";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { Cambio } from "../lib/edicion";
import { CLASE_BOTON, CLASE_BOTON_ICONO, Seccion } from "./Controles";
import { IconoVideo } from "./IconoVideo";
import { OpcionesExportacion } from "./OpcionesExportacion";
import { BarraProgreso, CLASE_PRIMARIO, ResultadoExportacion } from "./ResultadoExportacion";
import type { Exportacion } from "./useExportacion";
import type { ProcesoVideo } from "./useProcesoVideo";

/** Botones de deshacer y rehacer del panel. */
export interface ControlesHistorial {
  puedeDeshacer: boolean;
  puedeRehacer: boolean;
  deshacer: () => void;
  rehacer: () => void;
}

interface PanelEdicionProps {
  herramienta: DatosHerramienta;
  contexto: ContextoHerramienta;
  cambios: readonly Cambio[];
  /** Duración del resultado con todos los cambios. */
  duracionFinal: number;
  exportacion: Exportacion;
  proceso: ProcesoVideo;
  /** Aviso si el proyecto no se pudo guardar en el navegador. */
  avisoGuardado: string | null;
  onDeshacer: (cambio: Cambio) => void;
  historial: ControlesHistorial;
  onExportar: () => void;
  onDescargar: () => void;
}

function Avisos({ proceso, avisoGuardado }: { proceso: ProcesoVideo; avisoGuardado: string | null }): React.JSX.Element | null {
  const avisos: string[] = [proceso.aviso, avisoGuardado].filter((texto: string | null): texto is string => texto !== null);
  if (!proceso.error && avisos.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col gap-2 border-b border-black/[.06] px-3 py-3 dark:border-white/[.08]">
      {proceso.error && (
        <p role="alert" className="rounded-md bg-red-50 px-2.5 py-2 text-[12px] leading-4 text-red-800 dark:bg-red-950 dark:text-red-300">
          {proceso.error}
        </p>
      )}
      {avisos.map((texto: string) => (
        <p key={texto} className="rounded-md bg-amber-50 px-2.5 py-2 text-[12px] leading-4 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {texto}
        </p>
      ))}
    </div>
  );
}

function ListaCambios({
  cambios,
  duracionFinal,
  deshabilitada,
  onDeshacer,
}: {
  cambios: readonly Cambio[];
  duracionFinal: number;
  deshabilitada: boolean;
  onDeshacer: (cambio: Cambio) => void;
}): React.JSX.Element {
  if (cambios.length === 0) {
    return (
      <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
        Sin cambios: se exportará el video tal cual. Usa las herramientas de la izquierda; cada ajuste se suma aquí.
      </p>
    );
  }
  return (
    <>
      <ul className="flex flex-col gap-1">
        {cambios.map((cambio: Cambio) => (
          <li
            key={cambio.id}
            className="flex items-center gap-1 rounded-md bg-black/[.04] py-0.5 pr-0.5 pl-2 text-[12px] dark:bg-white/[.06]"
          >
            <span className="min-w-0 flex-1 truncate" title={cambio.texto}>
              {cambio.texto}
            </span>
            <button
              type="button"
              disabled={deshabilitada}
              aria-label={`Deshacer: ${cambio.texto}`}
              title="Deshacer este cambio"
              onClick={(): void => onDeshacer(cambio)}
              className={`${CLASE_BOTON_ICONO} h-6 w-6`}
            >
              <IconoVideo nombre="cerrar" tamano={12} />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
        Duración final: <strong className="font-semibold tabular-nums">{formatearTiempoPreciso(duracionFinal)}</strong>
      </p>
    </>
  );
}

/** Panel derecho: ajustes de la herramienta activa, cambios acumulados y exportación en un solo paso. */
export function PanelEdicion({
  herramienta,
  contexto,
  cambios,
  duracionFinal,
  exportacion,
  proceso,
  avisoGuardado,
  onDeshacer,
  historial,
  onExportar,
  onDescargar,
}: PanelEdicionProps): React.JSX.Element {
  const procesando: boolean = proceso.estado === "procesando";
  const sinVideo: boolean = proceso.archivo === null;
  const bloqueo: string | null = sinVideo ? "Abre un video para empezar." : exportacion.motivoBloqueo;
  const Ajustes = AJUSTES_HERRAMIENTA[herramienta.id];

  return (
    <>
      <div className="flex h-9 shrink-0 items-center gap-2 border-b border-black/[.06] px-3 text-[12px] font-semibold text-zinc-800 dark:border-white/[.08] dark:text-zinc-100">
        <IconoVideo nombre={herramienta.icono} tamano={15} />
        {herramienta.etiqueta}
        <kbd className="ml-auto rounded border border-black/[.1] px-1 text-[10px] font-normal text-zinc-500 dark:border-white/[.15]">
          {herramienta.tecla}
        </kbd>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <Avisos proceso={proceso} avisoGuardado={avisoGuardado} />
        <fieldset disabled={procesando || sinVideo} className="min-w-0 disabled:opacity-60">
          <Seccion titulo="Ajustes">
            <Ajustes {...contexto} />
          </Seccion>
          <Seccion titulo="Cambios">
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={!historial.puedeDeshacer}
                onClick={historial.deshacer}
                title="Deshacer el último paso (Ctrl+Z)"
                className={`${CLASE_BOTON} flex-1`}
              >
                <span aria-hidden="true">↶</span> Deshacer
              </button>
              <button
                type="button"
                disabled={!historial.puedeRehacer}
                onClick={historial.rehacer}
                title="Rehacer (Ctrl+Y o Ctrl+Mayús+Z)"
                className={`${CLASE_BOTON} flex-1`}
              >
                Rehacer <span aria-hidden="true">↷</span>
              </button>
            </div>
            <ListaCambios cambios={cambios} duracionFinal={duracionFinal} deshabilitada={procesando} onDeshacer={onDeshacer} />
          </Seccion>
          <Seccion titulo="Exportar">
            <OpcionesExportacion exportacion={exportacion} />
          </Seccion>
        </fieldset>
        <div className="flex flex-col gap-3 px-3 pb-4">
          {exportacion.nota && !procesando && <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">{exportacion.nota}</p>}
          {proceso.cargaFfmpeg !== null && (
            <BarraProgreso valor={proceso.cargaFfmpeg / 100} etiqueta="Descargando el motor de video (solo la primera vez)" />
          )}
          {procesando && <BarraProgreso valor={proceso.progreso} etiqueta="Exportando…" />}
          {bloqueo && !procesando && <p className="text-[11px] leading-4 text-amber-700 dark:text-amber-400">{bloqueo}</p>}
          <button type="button" disabled={procesando || bloqueo !== null} onClick={onExportar} className={CLASE_PRIMARIO}>
            <IconoVideo nombre="descargar" tamano={15} />
            {procesando ? "Exportando…" : exportacion.accion}
          </button>
          {proceso.resultado && (
            <ResultadoExportacion
              resultado={proceso.resultado}
              tamanoOriginal={proceso.archivo?.size ?? null}
              onDescargar={onDescargar}
            />
          )}
        </div>
      </div>
    </>
  );
}
