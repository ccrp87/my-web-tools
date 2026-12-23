"use client";

import { CONTENEDORES_VIDEO } from "../lib/exportacion";
import type { CalidadExportacion, ContenedorVideo, DatosContenedor, ResolucionExportacion } from "../lib/exportacion";
import { BITRATES_AUDIO_KBPS, buscarFormato, FORMATOS_AUDIO } from "../lib/formatos";
import type { FormatoAudio } from "../lib/formatos";
import type { TipoFotograma } from "../lib/fotograma";
import { Ajuste, Interruptor, Segmentos } from "./Controles";
import type { OpcionSegmento } from "./Controles";
import type { Exportacion, OpcionesExportacion as Opciones, TipoExportacion } from "./useExportacion";

const TIPOS: readonly OpcionSegmento<TipoExportacion>[] = [
  { id: "video", etiqueta: "Video" },
  { id: "gif", etiqueta: "GIF" },
  { id: "audio", etiqueta: "Audio" },
  { id: "imagen", etiqueta: "Imagen" },
];

const CONTENEDORES: readonly OpcionSegmento<ContenedorVideo>[] = CONTENEDORES_VIDEO.map(
  (contenedor: DatosContenedor): OpcionSegmento<ContenedorVideo> => ({ id: contenedor.id, etiqueta: contenedor.etiqueta }),
);

const CALIDADES: readonly OpcionSegmento<CalidadExportacion>[] = [
  { id: "alta", etiqueta: "Alta" },
  { id: "media", etiqueta: "Media" },
  { id: "baja", etiqueta: "Ligera" },
];

const RESOLUCIONES: readonly OpcionSegmento<ResolucionExportacion>[] = [
  { id: "original", etiqueta: "Original" },
  { id: "1080", etiqueta: "1080p" },
  { id: "720", etiqueta: "720p" },
  { id: "480", etiqueta: "480p" },
];

const FPS_GIF: readonly OpcionSegmento<string>[] = [
  { id: "10", etiqueta: "10 fps" },
  { id: "15", etiqueta: "15 fps" },
  { id: "24", etiqueta: "24 fps" },
];

const ANCHOS_GIF: readonly OpcionSegmento<string>[] = [
  { id: "320", etiqueta: "320" },
  { id: "480", etiqueta: "480" },
  { id: "640", etiqueta: "640" },
  { id: "original", etiqueta: "Original" },
];

const FORMATOS: readonly OpcionSegmento<string>[] = FORMATOS_AUDIO.map(
  (formato: FormatoAudio): OpcionSegmento<string> => ({ id: formato.id, etiqueta: formato.etiqueta }),
);

const BITRATES: readonly OpcionSegmento<string>[] = BITRATES_AUDIO_KBPS.map(
  (kbps: number): OpcionSegmento<string> => ({ id: String(kbps), etiqueta: `${kbps}k` }),
);

const IMAGENES: readonly OpcionSegmento<TipoFotograma>[] = [
  { id: "image/png", etiqueta: "PNG" },
  { id: "image/jpeg", etiqueta: "JPG" },
];

function AjustesVideo({ opciones, cambiar, admiteCopiaRapida }: Exportacion): React.JSX.Element {
  const copia: boolean = admiteCopiaRapida && opciones.copiaRapida;
  return (
    <>
      {admiteCopiaRapida && (
        <Interruptor
          etiqueta="Corte rápido sin recodificar"
          activo={opciones.copiaRapida}
          onCambio={(activo: boolean): void => cambiar({ copiaRapida: activo })}
        >
          Corte rápido sin recodificar
        </Interruptor>
      )}
      {!copia && (
        <>
          <Ajuste titulo="Formato">
            <Segmentos
              etiqueta="Formato"
              opciones={CONTENEDORES}
              valor={opciones.contenedor}
              onCambio={(contenedor: ContenedorVideo): void => cambiar({ contenedor })}
            />
          </Ajuste>
          <Ajuste titulo="Calidad" nota="«Ligera» ocupa mucho menos y basta para compartir por chat o correo.">
            <Segmentos
              etiqueta="Calidad"
              opciones={CALIDADES}
              valor={opciones.calidad}
              onCambio={(calidad: CalidadExportacion): void => cambiar({ calidad })}
            />
          </Ajuste>
          <Ajuste titulo="Resolución máxima" nota="Nunca se agranda: un video más pequeño conserva su tamaño.">
            <Segmentos
              etiqueta="Resolución máxima"
              opciones={RESOLUCIONES}
              valor={opciones.resolucion}
              onCambio={(resolucion: ResolucionExportacion): void => cambiar({ resolucion })}
            />
          </Ajuste>
        </>
      )}
    </>
  );
}

function AjustesGif({ opciones, cambiar }: Exportacion): React.JSX.Element {
  return (
    <>
      <Ajuste titulo="Fotogramas por segundo">
        <Segmentos
          etiqueta="Fotogramas por segundo"
          opciones={FPS_GIF}
          valor={String(opciones.fps)}
          onCambio={(valor: string): void => cambiar({ fps: Number(valor) })}
        />
      </Ajuste>
      <Ajuste titulo="Ancho máximo (px)">
        <Segmentos
          etiqueta="Ancho máximo"
          opciones={ANCHOS_GIF}
          valor={opciones.anchoGif === null ? "original" : String(opciones.anchoGif)}
          onCambio={(valor: string): void => cambiar({ anchoGif: valor === "original" ? null : Number(valor) })}
        />
      </Ajuste>
    </>
  );
}

function AjustesAudioExportado({ opciones, cambiar }: Exportacion): React.JSX.Element {
  const formato: FormatoAudio = buscarFormato(FORMATOS_AUDIO, opciones.idFormatoAudio);
  return (
    <>
      <Ajuste titulo="Formato">
        <Segmentos
          etiqueta="Formato de audio"
          opciones={FORMATOS}
          valor={formato.id}
          onCambio={(idFormatoAudio: string): void => cambiar({ idFormatoAudio })}
        />
      </Ajuste>
      {formato.admiteBitrate && (
        <Ajuste titulo="Calidad (kbps)">
          <Segmentos
            etiqueta="Bitrate"
            opciones={BITRATES}
            valor={String(opciones.bitrateKbps)}
            onCambio={(valor: string): void => cambiar({ bitrateKbps: Number(valor) })}
          />
        </Ajuste>
      )}
    </>
  );
}

function AjustesImagen({ opciones, cambiar }: Exportacion): React.JSX.Element {
  return (
    <Ajuste titulo="Formato de imagen">
      <Segmentos
        etiqueta="Formato de imagen"
        opciones={IMAGENES}
        valor={opciones.tipoImagen}
        onCambio={(tipoImagen: TipoFotograma): void => cambiar({ tipoImagen })}
      />
    </Ajuste>
  );
}

const AJUSTES_POR_TIPO: Record<TipoExportacion, (exportacion: Exportacion) => React.JSX.Element> = {
  video: AjustesVideo,
  gif: AjustesGif,
  audio: AjustesAudioExportado,
  imagen: AjustesImagen,
};

/** Selector de lo que se exporta (video, GIF, audio o imagen) y sus opciones. */
export function OpcionesExportacion({ exportacion }: { exportacion: Exportacion }): React.JSX.Element {
  const { opciones, cambiar } = exportacion;
  const AjustesTipo = AJUSTES_POR_TIPO[opciones.tipo];
  return (
    <>
      <Segmentos
        etiqueta="Exportar como"
        opciones={TIPOS}
        valor={opciones.tipo}
        onCambio={(tipo: Opciones["tipo"]): void => cambiar({ tipo })}
      />
      <AjustesTipo {...exportacion} />
    </>
  );
}
