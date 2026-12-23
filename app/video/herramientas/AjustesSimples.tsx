"use client";

import { AjusteTramo } from "../components/AjusteTramo";
import { Ajuste, Interruptor, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { formatearTiempoPreciso } from "../lib/archivos";
import type { Rotacion } from "../lib/argumentos";
import { duracionFinal } from "../lib/edicion";
import type { ContextoHerramienta } from "./tipos";

/** Ajustes de Recortar, Velocidad, Girar y Audio: cada uno modifica una parte de la edición. */

export function AjustesRecortar({ rango, duracion, leerCabezal }: ContextoHerramienta): React.JSX.Element {
  return (
    <>
      <AjusteTramo
        rango={rango}
        duracion={duracion}
        leerCabezal={leerCabezal}
        explicacion="La vista previa reproduce solo la parte resaltada en amarillo; al exportar se descarta el resto."
      />
      <p className="text-[11px] leading-4 text-zinc-500 dark:text-zinc-400">
        Arrastra las asas amarillas para cambiar la entrada o la salida, o arrastra la zona amarilla para mover el tramo entero sin cambiar su duración. También puedes pulsar I y O con el cabezal en su sitio.
      </p>
    </>
  );
}

const VELOCIDADES: readonly OpcionSegmento<string>[] = [
  { id: "0.25", etiqueta: "0,25×" },
  { id: "0.5", etiqueta: "0,5×" },
  { id: "0.75", etiqueta: "0,75×" },
  { id: "1", etiqueta: "1×" },
  { id: "1.5", etiqueta: "1,5×" },
  { id: "2", etiqueta: "2×" },
  { id: "4", etiqueta: "4×" },
];

export function AjustesVelocidad({ estado, rango }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar } = estado;
  return (
    <Ajuste
      titulo="Velocidad"
      nota={
        <>
          La vista previa ya se reproduce a esta velocidad; el audio cambia de ritmo sin cambiar de tono. Duración final:{" "}
          <strong className="font-semibold tabular-nums">{formatearTiempoPreciso(duracionFinal(rango, edicion))}</strong>.
        </>
      }
    >
      <div className="grid grid-cols-4 gap-1">
        {VELOCIDADES.map((opcion: OpcionSegmento<string>) => (
          <Interruptor
            key={opcion.id}
            etiqueta={`Velocidad ${opcion.etiqueta}`}
            activo={edicion.velocidad === Number(opcion.id)}
            onCambio={(): void => cambiar({ velocidad: Number(opcion.id) })}
          >
            {opcion.etiqueta}
          </Interruptor>
        ))}
      </div>
    </Ajuste>
  );
}

type IdRotacion = "0" | "90" | "180" | "270";

const ROTACIONES: readonly OpcionSegmento<IdRotacion>[] = [
  { id: "0", etiqueta: "0°" },
  { id: "90", etiqueta: "90°" },
  { id: "180", etiqueta: "180°" },
  { id: "270", etiqueta: "270°" },
];

export function AjustesGirar({ estado }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar } = estado;
  return (
    <>
      <Ajuste titulo="Girar (sentido horario)">
        <Segmentos
          etiqueta="Girar"
          opciones={ROTACIONES}
          valor={String(edicion.rotacion) as IdRotacion}
          onCambio={(valor: IdRotacion): void => cambiar({ rotacion: Number(valor) as Rotacion })}
        />
      </Ajuste>
      <Ajuste titulo="Voltear" nota="El volteo se aplica después del giro. La vista previa ya lo muestra.">
        <div className="flex gap-1.5">
          <Interruptor
            etiqueta="Voltear horizontal"
            activo={edicion.voltearHorizontal}
            onCambio={(activo: boolean): void => cambiar({ voltearHorizontal: activo })}
          >
            <IconoVideo nombre="voltearH" tamano={14} />
            Horizontal
          </Interruptor>
          <Interruptor
            etiqueta="Voltear vertical"
            activo={edicion.voltearVertical}
            onCambio={(activo: boolean): void => cambiar({ voltearVertical: activo })}
          >
            <IconoVideo nombre="voltearV" tamano={14} />
            Vertical
          </Interruptor>
        </div>
      </Ajuste>
    </>
  );
}

type IdAudio = "mantener" | "quitar";

const AUDIO: readonly OpcionSegmento<IdAudio>[] = [
  { id: "mantener", etiqueta: "Mantener" },
  { id: "quitar", etiqueta: "Quitar" },
];

const VOLUMENES: readonly OpcionSegmento<string>[] = [
  { id: "0.25", etiqueta: "25 %" },
  { id: "0.5", etiqueta: "50 %" },
  { id: "1", etiqueta: "100 %" },
  { id: "1.5", etiqueta: "150 %" },
  { id: "2", etiqueta: "200 %" },
];

export function AjustesAudio({ estado }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar } = estado;
  return (
    <>
      <Ajuste titulo="Pista de audio" nota={edicion.conAudio ? undefined : "La vista previa queda en silencio y el video se exporta sin sonido."}>
        <Segmentos
          etiqueta="Pista de audio"
          opciones={AUDIO}
          valor={edicion.conAudio ? "mantener" : "quitar"}
          onCambio={(valor: IdAudio): void => cambiar({ conAudio: valor === "mantener" })}
        />
      </Ajuste>
      {edicion.conAudio && (
        <Ajuste titulo="Volumen" nota="La vista previa no puede sonar por encima del 100 %; el archivo exportado sí.">
          <Segmentos
            etiqueta="Volumen"
            opciones={VOLUMENES}
            valor={String(edicion.volumen)}
            onCambio={(valor: string): void => cambiar({ volumen: Number(valor) })}
          />
        </Ajuste>
      )}
    </>
  );
}
