"use client";

import { AjustesAudio, AjustesGirar, AjustesRecortar, AjustesVelocidad } from "./AjustesSimples";
import { AjustesCapas } from "./AjustesCapas";
import { AjustesEfectos } from "./AjustesEfectos";
import { AjustesPistas } from "./AjustesPistas";
import { AjustesSubtitulos } from "./AjustesSubtitulos";
import { AjustesUnir } from "./AjustesUnir";
import type { ContextoHerramienta, IdHerramienta } from "./tipos";

/** Panel de ajustes de cada herramienta. */
export const AJUSTES_HERRAMIENTA: Record<IdHerramienta, (contexto: ContextoHerramienta) => React.JSX.Element> = {
  recortar: AjustesRecortar,
  velocidad: AjustesVelocidad,
  efectos: AjustesEfectos,
  girar: AjustesGirar,
  audio: AjustesAudio,
  subtitulos: AjustesSubtitulos,
  unir: AjustesUnir,
  pistas: AjustesPistas,
  capas: AjustesCapas,
};
