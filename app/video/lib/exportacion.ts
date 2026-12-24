import { cadenaAtempo, filtroTransformacion, par } from "./argumentos";
import type { Rotacion } from "./argumentos";
import type { CapaColocada } from "./capas";
import { VOLUMEN_ATENUADO } from "./edicion";
import type { PistaColocada } from "./edicion";
import type { IntervaloVolumen } from "./efectos";
import type { FormatoAudio } from "./formatos";
import { velocidadPieza } from "./piezas";
import type { Pieza } from "./piezas";

/**
 * Comando único de FFmpeg que aplica toda la edición acumulada (tramo, clips,
 * velocidad, giro, audio, capas y subtítulos) y codifica al formato elegido.
 * Las comas dentro de expresiones de filtros van escapadas (`\,`).
 */

export type ContenedorVideo = "mp4" | "webm" | "mov" | "mkv" | "avi";
export type CalidadExportacion = "alta" | "media" | "baja";
/** Alto máximo en píxeles, o "original" para no escalar. */
export type ResolucionExportacion = "original" | "1080" | "720" | "480";

export interface DatosContenedor {
  id: ContenedorVideo;
  etiqueta: string;
  tipoMime: string;
  /** Códec de la pista de subtítulos, o `null` si el contenedor no los admite. */
  codecSubtitulos: string | null;
}

export const CONTENEDORES_VIDEO: readonly DatosContenedor[] = [
  { id: "mp4", etiqueta: "MP4", tipoMime: "video/mp4", codecSubtitulos: "mov_text" },
  { id: "webm", etiqueta: "WEBM", tipoMime: "video/webm", codecSubtitulos: "webvtt" },
  { id: "mov", etiqueta: "MOV", tipoMime: "video/quicktime", codecSubtitulos: "mov_text" },
  { id: "mkv", etiqueta: "MKV", tipoMime: "video/x-matroska", codecSubtitulos: "srt" },
  { id: "avi", etiqueta: "AVI", tipoMime: "video/x-msvideo", codecSubtitulos: null },
];

export function datosContenedor(id: ContenedorVideo): DatosContenedor {
  return CONTENEDORES_VIDEO.find((contenedor: DatosContenedor): boolean => contenedor.id === id) ?? CONTENEDORES_VIDEO[0];
}

export interface SalidaVideo {
  tipo: "video";
  contenedor: ContenedorVideo;
  calidad: CalidadExportacion;
  resolucion: ResolucionExportacion;
}

export interface SalidaGif {
  tipo: "gif";
  fps: number;
  /** Ancho máximo en píxeles, o `null` para conservar el original. */
  ancho: number | null;
}

export interface SalidaAudio {
  tipo: "audio";
  formato: FormatoAudio;
  bitrateKbps: number;
}

/** Corte sin recodificar: solo cuando la edición se limita a un tramo. */
export interface SalidaCopia {
  tipo: "copia";
}

export type SalidaExportacion = SalidaVideo | SalidaGif | SalidaAudio | SalidaCopia;

export interface PlanExportacion {
  /** Parte del video principal que se conserva, o `null` para el video entero. */
  tramo: { inicio: number; fin: number } | null;
  velocidad: number;
  rotacion: Rotacion;
  voltearHorizontal: boolean;
  voltearVertical: boolean;
  conAudio: boolean;
  volumen: number;
  /** Cantidad de clips unidos; son los primeros archivos adicionales. */
  clips: number;
  /**
   * Orden del resultado: trozos del principal (relativos al tramo) y clips.
   * Una sola pieza del principal entero equivale a no cortar nada.
   */
  piezas: readonly Pieza[];
  /**
   * Pistas de audio añadidas, en el tiempo del resultado; son los archivos
   * adicionales que siguen a los clips.
   */
  pistas: readonly PistaColocada[];
  /**
   * Partes del audio original con volumen propio, en segundos relativos al
   * tramo (antes de cortar y de cambiar la velocidad).
   */
  volumenesTramo: readonly IntervaloVolumen[];
  /**
   * Capas superpuestas (PNG ya renderizados o videos), en el tiempo y los
   * píxeles del resultado girado; son los archivos que siguen a las pistas.
   */
  capas: readonly CapaColocada[];
  /** Duración del resultado en segundos (para el silencio de base y la atenuación). */
  duracion: number;
  /** Tamaño al que se encajan los clips unidos (el del video principal). */
  tamano: { ancho: number; alto: number };
  /** Idioma de la pista de subtítulos (último archivo adicional), o `null` sin subtítulos. */
  idiomaSubtitulos: string | null;
  salida: SalidaExportacion;
}

const CRF_H264: Readonly<Record<CalidadExportacion, number>> = { alta: 23, media: 28, baja: 33 };
const CRF_VP8: Readonly<Record<CalidadExportacion, number>> = { alta: 10, media: 20, baja: 30 };
const BITRATE_VP8: Readonly<Record<CalidadExportacion, string>> = { alta: "4M", media: "2M", baja: "1M" };
const CALIDAD_MPEG4: Readonly<Record<CalidadExportacion, number>> = { alta: 3, media: 6, baja: 10 };

function segundos(valor: number): string {
  return Math.max(0, valor).toFixed(3);
}

function codecsVideo(salida: SalidaVideo): string[] {
  switch (salida.contenedor) {
    case "webm":
      return [
        "-c:v", "libvpx", "-deadline", "realtime", "-cpu-used", "5",
        "-crf", String(CRF_VP8[salida.calidad]), "-b:v", BITRATE_VP8[salida.calidad],
      ];
    case "avi":
      return ["-c:v", "mpeg4", "-q:v", String(CALIDAD_MPEG4[salida.calidad])];
    default:
      return ["-c:v", "libx264", "-preset", "veryfast", "-crf", String(CRF_H264[salida.calidad])];
  }
}

function codecsAudio(salida: SalidaVideo): string[] {
  switch (salida.contenedor) {
    case "webm":
      return ["-c:a", "libvorbis", "-b:a", "128k"];
    case "avi":
      return ["-c:a", "libmp3lame", "-b:a", "192k"];
    default:
      return ["-c:a", "aac", "-b:a", "128k"];
  }
}

/** Entradas: el principal (con el tramo como opciones de entrada) y los adicionales. */
function entradas(entrada: string, adicionales: readonly string[], plan: PlanExportacion): string[] {
  const principal: string[] = plan.tramo
    ? ["-ss", segundos(plan.tramo.inicio), "-t", segundos(plan.tramo.fin - plan.tramo.inicio), "-i", entrada]
    : ["-i", entrada];
  return [...principal, ...adicionales.flatMap((ruta: string): string[] => ["-i", ruta])];
}

/** Corte rápido: copia los flujos tal cual y corta en el fotograma clave más cercano. */
function argumentosCopia(entrada: string, salida: string, plan: PlanExportacion): string[] {
  const tramo: string[] = plan.tramo
    ? ["-ss", segundos(plan.tramo.inicio), "-i", entrada, "-t", segundos(plan.tramo.fin - plan.tramo.inicio)]
    : ["-i", entrada];
  return [...tramo, "-c", "copy", "-avoid_negative_ts", "make_zero", salida];
}

interface Grafo {
  filtros: string[];
  /** Etiqueta del video ya unido, p. ej. "[0:v]" o "[vu]". */
  video: string;
  /** Etiqueta del audio ya unido, o `null` si no se usa audio. */
  audio: string | null;
}

/** Indica si el resultado es el principal entero, sin cortes, clips ni velocidades por tramo. */
function principalEntero(plan: PlanExportacion): boolean {
  return plan.clips === 0 && plan.piezas.length === 1 && plan.piezas[0].tipo === "principal" && velocidadPieza(plan.piezas[0]) === 1;
}

/**
 * Aplica los volúmenes por tramo al audio original antes de cortarlo: el
 * tiempo `t` del filtro es el del tramo conservado, porque el corte de
 * entrada (`-ss`) lo pone a cero. Devuelve la etiqueta del audio resultante.
 */
function audioConVolumenes(filtros: string[], plan: PlanExportacion): string {
  if (plan.volumenesTramo.length === 0) {
    return "[0:a]";
  }
  const cadena: string = plan.volumenesTramo
    .map(
      (intervalo: IntervaloVolumen): string =>
        `volume=${Number(intervalo.volumen.toFixed(2))}:enable=between(t\\,${segundos(intervalo.desde)}\\,${segundos(intervalo.hasta)})`,
    )
    .join(",");
  filtros.push(`[0:a]${cadena}[av]`);
  return "[av]";
}

/** Etiquetas de las copias de una pista para usarla en varias piezas (`split`/`asplit`). */
function copias(filtros: string[], origen: string, filtro: "split" | "asplit", prefijo: string, cantidad: number): string[] {
  if (cantidad === 1) {
    return [origen];
  }
  const etiquetas: string[] = Array.from({ length: cantidad }, (_: unknown, indice: number): string => `[${prefijo}${indice}]`);
  filtros.push(`${origen}${filtro}=${cantidad}${etiquetas.join("")}`);
  return etiquetas;
}

/**
 * Corta el principal en sus piezas y las concatena con los clips en el orden
 * del plan. Con clips, cada pieza se encaja al tamaño del principal a 30 fps.
 */
function grafoUnion(plan: PlanExportacion, conVideo: boolean, conAudio: boolean): Grafo {
  const previos: string[] = [];
  const audioOriginal: string = conAudio ? audioConVolumenes(previos, plan) : "[0:a]";
  if (principalEntero(plan)) {
    return { filtros: previos, video: "[0:v]", audio: conAudio ? audioOriginal : null };
  }
  const ancho: number = par(plan.tamano.ancho);
  const alto: number = par(plan.tamano.alto);
  const encaje: string =
    plan.clips > 0
      ? `,scale=${ancho}:${alto}:force_original_aspect_ratio=decrease,pad=${ancho}:${alto}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30,format=yuv420p`
      : "";
  const formatoAudio: string = plan.clips > 0 ? ",aresample=44100,aformat=channel_layouts=stereo" : "";
  const trozos: number = plan.piezas.filter((pieza: Pieza): boolean => pieza.tipo === "principal").length;
  const filtros: string[] = [...previos];
  const videos: string[] = conVideo ? copias(filtros, "[0:v]", "split", "m", trozos) : [];
  const audios: string[] = conAudio ? copias(filtros, audioOriginal, "asplit", "n", trozos) : [];
  const pares: string[] = [];
  let trozo: number = 0;

  plan.piezas.forEach((pieza: Pieza, indice: number): void => {
    const velocidad: number = velocidadPieza(pieza);
    const recorte: { video: string; audio: string } | null =
      pieza.tipo === "principal"
        ? {
            video: `trim=start=${segundos(pieza.desde)}:end=${segundos(pieza.hasta)},setpts=${velocidad === 1 ? "PTS-STARTPTS" : `(PTS-STARTPTS)/${velocidad}`}`,
            audio: `atrim=start=${segundos(pieza.desde)}:end=${segundos(pieza.hasta)},asetpts=PTS-STARTPTS${velocidad === 1 ? "" : `,${cadenaAtempo(velocidad)}`}`,
          }
        : null;
    const origenVideo: string = pieza.tipo === "principal" ? videos[trozo] : `[${pieza.indice + 1}:v]`;
    const origenAudio: string = pieza.tipo === "principal" ? audios[trozo] : `[${pieza.indice + 1}:a]`;
    if (conVideo) {
      const cadena: string = recorte ? `${recorte.video}${encaje}` : encaje.slice(1);
      filtros.push(`${origenVideo}${cadena || "null"}[v${indice}]`);
      pares.push(`[v${indice}]`);
    }
    if (conAudio) {
      const cadena: string = recorte ? `${recorte.audio}${formatoAudio}` : formatoAudio.slice(1);
      filtros.push(`${origenAudio}${cadena || "anull"}[a${indice}]`);
      pares.push(`[a${indice}]`);
    }
    if (pieza.tipo === "principal") {
      trozo += 1;
    }
  });

  const salidas: string = `${conVideo ? "[vu]" : ""}${conAudio ? "[au]" : ""}`;
  filtros.push(`${pares.join("")}concat=n=${plan.piezas.length}:v=${conVideo ? 1 : 0}:a=${conAudio ? 1 : 0}${salidas}`);
  return { filtros, video: "[vu]", audio: conAudio ? "[au]" : null };
}

/** Filtros de video comunes: velocidad y giro. */
function filtrosComunes(plan: PlanExportacion): string[] {
  const filtros: string[] = [];
  if (plan.velocidad !== 1) {
    filtros.push(`setpts=PTS/${plan.velocidad}`);
  }
  const giro: string | null = filtroTransformacion(plan);
  if (giro) {
    filtros.push(giro);
  }
  return filtros;
}

/** Filtros propios de la salida: paleta del GIF, o escala y formato del video. */
function filtrosSalida(salida: SalidaVideo | SalidaGif): string[] {
  if (salida.tipo === "gif") {
    const escala: string = salida.ancho === null ? "" : `,scale=min(${salida.ancho}\\,iw):-1:flags=lanczos`;
    return [`fps=${salida.fps}${escala},split[g1][g2];[g1]palettegen[p];[g2][p]paletteuse=dither=bayer`];
  }
  const filtros: string[] = [];
  if (salida.resolucion !== "original") {
    filtros.push(`scale=-2:min(${salida.resolucion}\\,ih)`);
  }
  filtros.push("format=yuv420p");
  return filtros;
}

/**
 * Superpone las capas sobre `base` (el video ya girado) en orden: la última
 * queda encima. Las imágenes son PNG de un solo fotograma, que `overlay`
 * repite; los videos se retrasan a su inicio y se ocultan al acabar.
 * Devuelve la etiqueta del video resultante.
 */
function superponerCapas(filtros: string[], base: string, plan: PlanExportacion): string {
  let actual: string = base;
  plan.capas.forEach((capa: CapaColocada, indice: number): void => {
    let fuente: string = `[${plan.clips + plan.pistas.length + 1 + indice}:v]`;
    if (capa.tipo === "video") {
      filtros.push(`${fuente}setpts=PTS-STARTPTS+${segundos(capa.inicio)}/TB,scale=${capa.ancho}:${capa.alto}[c${indice}]`);
      fuente = `[c${indice}]`;
    }
    const salida: string = `[o${indice}]`;
    const fin: string = capa.tipo === "video" ? ":eof_action=pass" : "";
    filtros.push(
      `${actual}${fuente}overlay=x=${capa.x}:y=${capa.y}:enable=between(t\\,${segundos(capa.inicio)}\\,${segundos(capa.fin)})${fin}${salida}`,
    );
    actual = salida;
  });
  return actual;
}

/** Cadena de video completa desde `entrada` hasta `[v]`, con las capas entre el giro y la salida. */
function grafoVideo(filtros: string[], entrada: string, plan: PlanExportacion, salida: SalidaVideo | SalidaGif): void {
  const comunes: string[] = filtrosComunes(plan);
  if (plan.capas.length === 0) {
    filtros.push(`${entrada}${[...comunes, ...filtrosSalida(salida)].join(",")}[v]`);
    return;
  }
  filtros.push(`${entrada}${comunes.length > 0 ? comunes.join(",") : "null"}[vb]`);
  const conCapas: string = superponerCapas(filtros, "[vb]", plan);
  filtros.push(`${conCapas}${filtrosSalida(salida).join(",")}[v]`);
}

function cadenaAudio(plan: PlanExportacion): string | null {
  const filtros: string[] = [];
  if (plan.velocidad !== 1) {
    filtros.push(cadenaAtempo(plan.velocidad));
  }
  if (plan.volumen !== 1) {
    filtros.push(`volume=${Number(plan.volumen.toFixed(2))}`);
  }
  return filtros.length > 0 ? filtros.join(",") : null;
}

/** Expresión `enable` con los intervalos en que suena alguna pista que atenúa el original. */
function intervalosAtenuacion(plan: PlanExportacion): string | null {
  const partes: string[] = plan.pistas
    .filter((pista: PistaColocada): boolean => pista.atenuarOriginal)
    .map((pista: PistaColocada): string => {
      const fin: number = pista.duracion === null ? plan.duracion : Math.min(plan.duracion, pista.inicio + pista.duracion);
      return `between(t\\,${segundos(pista.inicio)}\\,${segundos(fin)})`;
    });
  return partes.length > 0 ? partes.join("+") : null;
}

/** `atrim` con la parte elegida del archivo de la pista, o nada si suena entera. */
function recortePista(pista: PistaColocada): string {
  if (pista.desde <= 0 && pista.hasta === null) {
    return "";
  }
  const fin: string = pista.hasta === null ? "" : `:end=${segundos(pista.hasta)}`;
  return `atrim=start=${segundos(pista.desde)}${fin},asetpts=PTS-STARTPTS,`;
}

/**
 * Mezcla las pistas añadidas sobre `base` (el audio original ya procesado, o
 * `null` para partir de silencio) y deja el resultado en `[a]`. Las pistas no
 * cambian de velocidad y se cortan al terminar el video.
 */
function mezclarPistas(filtros: string[], base: string | null, plan: PlanExportacion): void {
  let fondo: string;
  if (base === null) {
    filtros.push(`anullsrc=r=44100:cl=stereo,atrim=duration=${segundos(plan.duracion)}[fondo]`);
    fondo = "[fondo]";
  } else {
    const atenuacion: string | null = intervalosAtenuacion(plan);
    if (atenuacion) {
      filtros.push(`${base}volume=${VOLUMEN_ATENUADO}:enable=${atenuacion}[fondo]`);
      fondo = "[fondo]";
    } else {
      fondo = base;
    }
  }
  const etiquetas: string[] = plan.pistas.map((pista: PistaColocada, indice: number): string => {
    const retraso: number = Math.round(Math.max(0, pista.inicio) * 1000);
    const etiqueta: string = `[p${indice}]`;
    filtros.push(
      `[${plan.clips + 1 + indice}:a]${recortePista(pista)}aresample=44100,aformat=channel_layouts=stereo,volume=${Number(pista.volumen.toFixed(2))},adelay=${retraso}:all=1${etiqueta}`,
    );
    return etiqueta;
  });
  filtros.push(`${fondo}${etiquetas.join("")}amix=inputs=${etiquetas.length + 1}:duration=first:dropout_transition=0:normalize=0[a]`);
}

/**
 * Argumentos del comando de exportación. `adicionales` son las rutas de los
 * clips (en orden), las de las pistas de audio, las de las capas y, si hay,
 * la del archivo SRT de subtítulos.
 */
export function argumentosExportacion(
  entrada: string,
  adicionales: readonly string[],
  salida: string,
  plan: PlanExportacion,
): string[] {
  const destino: SalidaExportacion = plan.salida;
  if (destino.tipo === "copia") {
    return argumentosCopia(entrada, salida, plan);
  }
  const conVideo: boolean = destino.tipo !== "audio";
  const conAudio: boolean = plan.conAudio && destino.tipo !== "gif";
  const conPistas: boolean = plan.pistas.length > 0 && destino.tipo !== "gif";
  const grafo: Grafo = grafoUnion(plan, conVideo, conAudio);
  const filtros: string[] = [...grafo.filtros];
  const mapas: string[] = [];

  if (destino.tipo !== "audio") {
    grafoVideo(filtros, grafo.video, plan, destino);
    mapas.push("-map", "[v]");
  }

  if (conPistas) {
    let base: string | null = null;
    if (conAudio) {
      filtros.push(`${grafo.audio ?? "[0:a]"}${cadenaAudio(plan) ?? "anull"}[ao]`);
      base = "[ao]";
    }
    mezclarPistas(filtros, base, plan);
    mapas.push("-map", "[a]");
  } else if (conAudio) {
    const cadena: string | null = cadenaAudio(plan);
    if (cadena === null && principalEntero(plan) && plan.volumenesTramo.length === 0) {
      // Sin filtros de audio se copia la pista si existe: un video mudo no falla.
      mapas.push("-map", destino.tipo === "audio" ? "0:a" : "0:a?");
    } else {
      filtros.push(`${grafo.audio ?? "[0:a]"}${cadena ?? "anull"}[a]`);
      mapas.push("-map", "[a]");
    }
  }
  const hayAudio: boolean = conAudio || conPistas;

  const subtitulos: boolean = destino.tipo === "video" && plan.idiomaSubtitulos !== null;
  const codecSubtitulos: string | null = destino.tipo === "video" ? datosContenedor(destino.contenedor).codecSubtitulos : null;
  if (subtitulos && codecSubtitulos) {
    mapas.push("-map", `${plan.clips + plan.pistas.length + plan.capas.length + 1}:0`);
  }

  const argumentos: string[] = [...entradas(entrada, adicionales, plan)];
  if (filtros.length > 0) {
    argumentos.push("-filter_complex", filtros.join(";"));
  }
  argumentos.push(...mapas);

  if (destino.tipo === "gif") {
    return [...argumentos, "-loop", "0", salida];
  }
  if (destino.tipo === "audio") {
    argumentos.push("-c:a", destino.formato.codec);
    if (destino.formato.admiteBitrate) {
      argumentos.push("-b:a", `${destino.bitrateKbps}k`);
    }
    return [...argumentos, salida];
  }

  argumentos.push(...codecsVideo(destino));
  if (hayAudio) {
    argumentos.push(...codecsAudio(destino));
  }
  if (subtitulos && codecSubtitulos) {
    argumentos.push("-c:s", codecSubtitulos, "-metadata:s:s:0", `language=${plan.idiomaSubtitulos}`);
  }
  if (destino.contenedor === "mp4" || destino.contenedor === "mov") {
    argumentos.push("-movflags", "+faststart");
  }
  return [...argumentos, salida];
}
