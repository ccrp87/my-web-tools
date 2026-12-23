"use client";

import { useState } from "react";
import { Ajuste, BotonArchivo, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import { getFileExtension } from "../lib/archivos";
import { EXTENSIONES_SUBTITULOS, leerSubtitulos } from "../lib/subtitulos";
import type { Cue } from "../lib/subtitulos";
import type { ContextoHerramienta } from "./tipos";

const ACCEPT_SUBTITULOS: string = EXTENSIONES_SUBTITULOS.map((extension: string): string => `.${extension}`).join(",");

const IDIOMAS: readonly OpcionSegmento<string>[] = [
  { id: "spa", etiqueta: "Español" },
  { id: "eng", etiqueta: "Inglés" },
  { id: "por", etiqueta: "Portugués" },
  { id: "fra", etiqueta: "Francés" },
];

export function AjustesSubtitulos({ estado }: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar } = estado;
  const [rechazo, setRechazo] = useState<string | null>(null);

  const elegir = async (archivos: File[]): Promise<void> => {
    const archivo: File = archivos[0];
    if (!EXTENSIONES_SUBTITULOS.includes(getFileExtension(archivo.name))) {
      setRechazo(`«${archivo.name}» no es un archivo SRT o VTT.`);
      return;
    }
    const cues: Cue[] = leerSubtitulos(await archivo.text());
    if (cues.length === 0) {
      setRechazo(`«${archivo.name}» no contiene subtítulos con tiempos válidos.`);
      return;
    }
    setRechazo(null);
    cambiar({ subtitulos: { nombre: archivo.name, cues, idioma: edicion.subtitulos?.idioma ?? "spa" } });
  };

  const subtitulos = edicion.subtitulos;
  return (
    <>
      <Ajuste
        titulo="Archivo de subtítulos"
        nota={
          rechazo ??
          "SRT o VTT. Se ve en la vista previa y se exporta como pista que el reproductor puede activar (MP4, MOV, MKV o WEBM), ajustada al tramo y la velocidad."
        }
      >
        {subtitulos && (
          <span className="truncate text-[12px] font-medium" title={subtitulos.nombre}>
            {subtitulos.nombre} · {subtitulos.cues.length} líneas
          </span>
        )}
        <BotonArchivo accept={ACCEPT_SUBTITULOS} onArchivos={(archivos: File[]): void => void elegir(archivos)}>
          <IconoVideo nombre="subtitulos" tamano={14} />
          {subtitulos ? "Cambiar archivo…" : "Elegir archivo…"}
        </BotonArchivo>
      </Ajuste>
      {subtitulos && (
        <Ajuste titulo="Idioma de la pista">
          <Segmentos
            etiqueta="Idioma"
            opciones={IDIOMAS}
            valor={subtitulos.idioma}
            onCambio={(idioma: string): void => cambiar({ subtitulos: { ...subtitulos, idioma } })}
          />
        </Ajuste>
      )}
    </>
  );
}
