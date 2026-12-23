"use client";

import { useState } from "react";
import { Ajuste, BotonArchivo, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import type { ContextoProceso, ResultadoVideo } from "../components/useProcesoVideo";
import { buildOutputFileName, getFileExtension } from "../lib/archivos";
import { argumentosSubtitulos } from "../lib/argumentos";
import type { ContenedorSubtitulos } from "../lib/argumentos";
import { ejecutarFfmpeg } from "../lib/ffmpeg";
import type { ConfiguracionOperacion, ContextoOperacion } from "./tipos";

const EXTENSIONES_SUBTITULOS: readonly string[] = ["srt", "vtt", "ass"];
const ACCEPT_SUBTITULOS: string = EXTENSIONES_SUBTITULOS.map((extension: string): string => `.${extension}`).join(",");

const CONTENEDORES: readonly OpcionSegmento<ContenedorSubtitulos>[] = [
  { id: "mkv", etiqueta: "MKV (rápido)" },
  { id: "mp4", etiqueta: "MP4" },
];

const IDIOMAS: readonly OpcionSegmento<string>[] = [
  { id: "spa", etiqueta: "Español" },
  { id: "eng", etiqueta: "Inglés" },
  { id: "por", etiqueta: "Portugués" },
  { id: "fra", etiqueta: "Francés" },
];

const TIPO_MIME: Readonly<Record<ContenedorSubtitulos, string>> = {
  mkv: "video/x-matroska",
  mp4: "video/mp4",
};

export function useSubtitulos({ proceso }: ContextoOperacion): ConfiguracionOperacion {
  const [subtitulos, setSubtitulos] = useState<File | null>(null);
  const [rechazado, setRechazado] = useState<string | null>(null);
  const [contenedor, setContenedor] = useState<ContenedorSubtitulos>("mkv");
  const [idioma, setIdioma] = useState<string>("spa");

  const elegir = (archivos: File[]): void => {
    const archivo: File = archivos[0];
    if (EXTENSIONES_SUBTITULOS.includes(getFileExtension(archivo.name))) {
      setSubtitulos(archivo);
      setRechazado(null);
    } else {
      setRechazado(`«${archivo.name}» no es un archivo SRT, VTT o ASS.`);
    }
    proceso.invalidar();
  };

  const procesador = async ({ archivo, obtenerFfmpeg }: ContextoProceso): Promise<ResultadoVideo> => {
    if (!subtitulos) {
      throw new Error("Falta el archivo de subtítulos.");
    }
    const blob: Blob = await ejecutarFfmpeg(await obtenerFfmpeg(), {
      archivo,
      adicionales: [subtitulos],
      extensionSalida: contenedor,
      tipoMime: TIPO_MIME[contenedor],
      argumentos: (entrada: string, salida: string, adicionales: readonly string[]): string[] =>
        argumentosSubtitulos(entrada, adicionales[0], salida, { contenedor, idioma }),
    });
    return { blob, nombre: buildOutputFileName(archivo.name, "subtitulado", contenedor) };
  };

  return {
    procesador,
    motivoBloqueo: subtitulos ? null : "Elige un archivo de subtítulos.",
    ajustes: (
      <>
        <Ajuste titulo="Archivo de subtítulos" nota={rechazado ?? "SRT, VTT o ASS. Se añade como pista que el reproductor puede activar."}>
          {subtitulos && (
            <span className="truncate text-[12px] font-medium" title={subtitulos.name}>
              {subtitulos.name}
            </span>
          )}
          <BotonArchivo accept={ACCEPT_SUBTITULOS} onArchivos={elegir}>
            <IconoVideo nombre="subtitulos" tamano={14} />
            {subtitulos ? "Cambiar archivo…" : "Elegir archivo…"}
          </BotonArchivo>
        </Ajuste>
        <Ajuste
          titulo="Contenedor"
          nota={contenedor === "mkv" ? "Copia el video sin recodificar: es casi instantáneo." : "Recodifica a H.264: tarda más, pero se abre en más dispositivos."}
        >
          <Segmentos
            etiqueta="Contenedor"
            opciones={CONTENEDORES}
            valor={contenedor}
            onCambio={(valor: ContenedorSubtitulos): void => {
              setContenedor(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
        <Ajuste titulo="Idioma de la pista">
          <Segmentos
            etiqueta="Idioma"
            opciones={IDIOMAS}
            valor={idioma}
            onCambio={(valor: string): void => {
              setIdioma(valor);
              proceso.invalidar();
            }}
          />
        </Ajuste>
      </>
    ),
  };
}
