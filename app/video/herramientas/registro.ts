import type { DatosHerramienta } from "./tipos";

export const HERRAMIENTAS: readonly DatosHerramienta[] = [
  { id: "recortar", etiqueta: "Recortar", icono: "tijera", tecla: "R", cambio: "tramo" },
  { id: "velocidad", etiqueta: "Velocidad", icono: "velocidad", tecla: "S", cambio: "velocidad" },
  { id: "efectos", etiqueta: "Velocidad y volumen por tramo", icono: "tramos", tecla: "E", cambio: "efectos" },
  { id: "girar", etiqueta: "Girar y voltear", icono: "girar", tecla: "T", cambio: "giro" },
  { id: "audio", etiqueta: "Audio", icono: "audio", tecla: "A", cambio: "audio" },
  { id: "subtitulos", etiqueta: "Subtítulos", icono: "subtitulos", tecla: "L", cambio: "subtitulos" },
  { id: "unir", etiqueta: "Unir clips", icono: "unir", tecla: "U", cambio: "clips" },
  { id: "pistas", etiqueta: "Pistas de audio", icono: "musica", tecla: "M", cambio: "pistas" },
  { id: "capas", etiqueta: "Capas", icono: "capas", tecla: "C", cambio: "capas" },
];
