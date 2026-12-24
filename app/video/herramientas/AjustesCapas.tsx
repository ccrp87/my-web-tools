"use client";

import { Ajuste, BotonArchivo, CLASE_BOTON, CLASE_BOTON_ICONO, Interruptor, Segmentos } from "../components/Controles";
import type { OpcionSegmento } from "../components/Controles";
import { IconoVideo } from "../components/IconoVideo";
import type { HerramientaDibujo } from "../lib/anotaciones";
import { ACCEPT_VIDEO, formatearTiempoPreciso } from "../lib/archivos";
import { ajustarCapa, GROSOR_ANOTACION, nombreCapa, TAMANO_TEXTO_INICIAL } from "../lib/capas";
import type { AjusteCapa, Capa, CapaAnotacion } from "../lib/capas";
import { leerDuracion } from "../lib/duracionVideo";
import type { Edicion } from "../lib/edicion";
import { mover } from "../lib/lista";
import { leerProporcionImagen, leerProporcionVideo } from "../lib/renderCapas";
import type { ContextoHerramienta } from "./tipos";

const TAMANOS_TEXTO: readonly OpcionSegmento<string>[] = [
  { id: "0.05", etiqueta: "S" },
  { id: "0.08", etiqueta: "M" },
  { id: "0.12", etiqueta: "L" },
  { id: "0.18", etiqueta: "XL" },
];

const ANCHOS_ARCHIVO: readonly OpcionSegmento<string>[] = [
  { id: "0.2", etiqueta: "20 %" },
  { id: "0.35", etiqueta: "35 %" },
  { id: "0.5", etiqueta: "50 %" },
  { id: "0.75", etiqueta: "75 %" },
  { id: "1", etiqueta: "100 %" },
];

const GROSORES: readonly OpcionSegmento<string>[] = [
  { id: String(GROSOR_ANOTACION.fino), etiqueta: "Fino" },
  { id: String(GROSOR_ANOTACION.medio), etiqueta: "Medio" },
  { id: String(GROSOR_ANOTACION.grueso), etiqueta: "Grueso" },
];

const COLORES: readonly string[] = ["#ffffff", "#000000", "#facc15", "#ef4444", "#38bdf8", "#22c55e"];

const EMOJIS: readonly string[] = ["😀", "😂", "😍", "😮", "😢", "😡", "👍", "👎", "👏", "🙌", "🔥", "❤️", "⭐", "✅", "❌", "⚠️", "👉", "👆", "💡", "🎉"];

const HERRAMIENTAS_DIBUJO: readonly { id: HerramientaDibujo; etiqueta: string; simbolo: string }[] = [
  { id: "flecha", etiqueta: "Flecha", simbolo: "➝" },
  { id: "linea", etiqueta: "Línea", simbolo: "╱" },
  { id: "rectangulo", etiqueta: "Rectángulo", simbolo: "▭" },
  { id: "elipse", etiqueta: "Elipse", simbolo: "◯" },
  { id: "trazo", etiqueta: "A mano", simbolo: "✎" },
];

const ICONO_TIPO: Record<Capa["tipo"], string> = { texto: "T", imagen: "▣", video: "▶", forma: "◇", trazo: "✎" };

/** Valor de un segmento que más se acerca a `valor`, para marcar el activo aunque se haya cambiado arrastrando. */
function opcionCercana(opciones: readonly OpcionSegmento<string>[], valor: number): string {
  let mejor: string = opciones[0].id;
  for (const opcion of opciones) {
    if (Math.abs(Number(opcion.id) - valor) < Math.abs(Number(mejor) - valor)) {
      mejor = opcion.id;
    }
  }
  return Math.abs(Number(mejor) - valor) < 0.005 ? mejor : "";
}

/** Muestras de color y selector libre. */
function SelectorColor({ color, etiqueta, onCambio }: { color: string; etiqueta: string; onCambio: (color: string) => void }): React.JSX.Element {
  return (
    <div className="flex flex-wrap items-center gap-1" role="group" aria-label={etiqueta}>
      {COLORES.map((muestra: string) => (
        <button
          key={muestra}
          type="button"
          aria-label={`Color ${muestra}`}
          aria-pressed={color === muestra}
          onClick={(): void => onCambio(muestra)}
          className={`h-6 w-6 rounded-full border ${color === muestra ? "ring-2 ring-violet-500 ring-offset-1" : "border-black/20 dark:border-white/30"}`}
          style={{ backgroundColor: muestra }}
        />
      ))}
      <input
        type="color"
        aria-label="Otro color"
        value={color}
        onChange={(evento: React.ChangeEvent<HTMLInputElement>): void => onCambio(evento.target.value)}
        className="h-6 w-8 cursor-pointer rounded border-0 bg-transparent p-0"
      />
    </div>
  );
}

export function AjustesCapas({
  estado,
  duracion,
  leerCabezal,
  buscar,
  capaActiva,
  elegirCapa,
  anadirCapa,
  dibujo,
}: ContextoHerramienta): React.JSX.Element {
  const { edicion, cambiar, actualizar } = estado;
  const capas: readonly Capa[] = edicion.capas;
  const activa: Capa | undefined = capas.find((capa: Capa): boolean => capa.id === capaActiva);

  const modificar = (id: number, cambios: AjusteCapa): void => {
    cambiar({ capas: capas.map((capa: Capa): Capa => (capa.id === id ? ajustarCapa(capa, cambios, duracion) : capa)) });
  };

  const completarAsincrono = (id: number, leer: Promise<AjusteCapa>): void => {
    void leer.then((cambios: AjusteCapa): void =>
      actualizar(
        (actual: Edicion): Edicion => ({
          ...actual,
          capas: actual.capas.map((capa: Capa): Capa => (capa.id === id ? ({ ...capa, ...cambios } as Capa) : capa)),
        }),
      ),
    );
  };

  const anadirImagen = (archivos: File[]): void => {
    const archivo: File | undefined = archivos[0];
    if (archivo) {
      const id: number = anadirCapa({ tipo: "imagen", archivo, ancho: 0.3, proporcion: null, x: 0.65, y: 0.05 });
      completarAsincrono(id, leerProporcionImagen(archivo).then((proporcion: number | null): AjusteCapa => ({ proporcion })));
    }
  };

  const anadirVideo = (archivos: File[]): void => {
    const archivo: File | undefined = archivos[0];
    if (archivo) {
      const id: number = anadirCapa({ tipo: "video", archivo, ancho: 0.35, proporcion: null, duracion: null, x: 0.6, y: 0.6 });
      completarAsincrono(
        id,
        Promise.all([leerProporcionVideo(archivo), leerDuracion(archivo)]).then(
          ([proporcion, largo]: [number | null, number | null]): AjusteCapa => ({ proporcion, duracion: largo }),
        ),
      );
    }
  };

  const anadirEmoji = (emoji: string): void => {
    anadirCapa({ tipo: "texto", texto: emoji, tamano: 0.15, color: "#ffffff", fondo: false, x: 0.45, y: 0.4 });
  };

  const elegirHerramientaDibujo = (herramienta: HerramientaDibujo): void => {
    const yaActiva: boolean = dibujo.activo && dibujo.estilo.herramienta === herramienta;
    dibujo.cambiarEstilo({ herramienta });
    dibujo.activar(!yaActiva);
  };

  const quitar = (id: number): void => {
    cambiar({ capas: capas.filter((capa: Capa): boolean => capa.id !== id) });
    if (capaActiva === id) {
      elegirCapa(null);
    }
  };

  const conRelleno: boolean = dibujo.estilo.herramienta === "rectangulo" || dibujo.estilo.herramienta === "elipse";

  return (
    <>
      <Ajuste
        titulo="Capas superpuestas"
        nota="Texto, imagen o video encima del resultado durante un intervalo. Se añaden en la selección (I/O) o en el cabezal durante 3 s. En la vista previa arrastra una capa para moverla o su asa para cambiar el tamaño; en la línea de tiempo arrastra su barra o sus bordes. Las de abajo en la lista quedan encima. El video de una capa va sin sonido."
      >
        <div className="grid grid-cols-3 gap-1">
          <button
            type="button"
            onClick={(): void =>
              void anadirCapa({ tipo: "texto", texto: "Texto", tamano: TAMANO_TEXTO_INICIAL, color: "#ffffff", fondo: true, x: 0.05, y: 0.75 })
            }
            className={CLASE_BOTON}
          >
            Texto
          </button>
          <BotonArchivo accept="image/*" onArchivos={anadirImagen}>
            Imagen…
          </BotonArchivo>
          <BotonArchivo accept={ACCEPT_VIDEO} onArchivos={anadirVideo}>
            Video…
          </BotonArchivo>
        </div>
      </Ajuste>
      <Ajuste
        titulo="Anotaciones"
        nota="Un emoticono se añade como texto. Con una herramienta de dibujo activa, arrastra sobre la vista previa para dibujar (cada trazo o forma es una capa); vuelve a pulsarla o Escape para dejar de dibujar."
      >
        <div className="grid grid-cols-10 gap-0.5" role="group" aria-label="Emoticonos">
          {EMOJIS.map((emoji: string) => (
            <button
              key={emoji}
              type="button"
              aria-label={`Añadir ${emoji}`}
              onClick={(): void => anadirEmoji(emoji)}
              className="flex h-6 items-center justify-center rounded text-[15px] hover:bg-black/[.06] dark:hover:bg-white/[.08]"
            >
              {emoji}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-5 gap-1" role="group" aria-label="Herramientas de dibujo">
          {HERRAMIENTAS_DIBUJO.map((herramienta: { id: HerramientaDibujo; etiqueta: string; simbolo: string }) => {
            const herramientaActiva: boolean = dibujo.activo && dibujo.estilo.herramienta === herramienta.id;
            return (
              <button
                key={herramienta.id}
                type="button"
                aria-pressed={herramientaActiva}
                title={herramienta.etiqueta}
                aria-label={herramienta.etiqueta}
                onClick={(): void => elegirHerramientaDibujo(herramienta.id)}
                className={`${CLASE_BOTON} px-0 text-[15px] ${
                  herramientaActiva ? "border-violet-500 bg-violet-50 text-violet-700 dark:border-violet-400 dark:bg-violet-500/15 dark:text-violet-200" : ""
                }`}
              >
                {herramienta.simbolo}
              </button>
            );
          })}
        </div>
        <SelectorColor color={dibujo.estilo.color} etiqueta="Color de lo que se dibuja" onCambio={(color: string): void => dibujo.cambiarEstilo({ color })} />
        <Segmentos
          etiqueta="Grosor de lo que se dibuja"
          opciones={GROSORES}
          valor={opcionCercana(GROSORES, dibujo.estilo.grosor)}
          onCambio={(valor: string): void => dibujo.cambiarEstilo({ grosor: Number(valor) })}
        />
        {conRelleno && (
          <Interruptor etiqueta="Rellenar la forma" activo={dibujo.estilo.relleno} onCambio={(relleno: boolean): void => dibujo.cambiarEstilo({ relleno })}>
            <span className="text-[11px]">Relleno</span>
          </Interruptor>
        )}
      </Ajuste>
      {capas.length > 0 && (
        <ol className="flex flex-col gap-1">
          {capas.map((capa: Capa, indice: number) => {
            const nombre: string = nombreCapa(capa);
            const elegida: boolean = capa.id === capaActiva;
            return (
              <li
                key={capa.id}
                className={`flex items-center gap-1 rounded-md border py-0.5 pr-0.5 pl-1 ${
                  elegida ? "border-violet-500 bg-violet-50 dark:border-violet-400 dark:bg-violet-500/15" : "border-black/[.08] dark:border-white/[.1]"
                }`}
              >
                <button
                  type="button"
                  aria-pressed={elegida}
                  title="Elegir y llevar el cabezal a su inicio"
                  onClick={(): void => {
                    elegirCapa(capa.id);
                    buscar(capa.inicio);
                  }}
                  className="flex min-w-0 flex-1 items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-black/[.04] dark:hover:bg-white/[.06]"
                >
                  <span className="w-3 shrink-0 text-center text-[11px] font-semibold text-violet-700 dark:text-violet-300">{ICONO_TIPO[capa.tipo]}</span>
                  <span className="min-w-0 flex-1 truncate text-[12px]" title={nombre}>
                    {nombre}
                  </span>
                  <span className="shrink-0 text-[10px] tabular-nums text-zinc-500">
                    {formatearTiempoPreciso(capa.inicio)}–{formatearTiempoPreciso(capa.fin)}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${nombre} (queda detrás)`}
                  disabled={indice === 0}
                  onClick={(): void => cambiar({ capas: mover(capas, indice, -1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↑</span>
                </button>
                <button
                  type="button"
                  aria-label={`Subir ${nombre} (queda delante)`}
                  disabled={indice === capas.length - 1}
                  onClick={(): void => cambiar({ capas: mover(capas, indice, 1) })}
                  className={`${CLASE_BOTON_ICONO} h-6 w-6`}
                >
                  <span aria-hidden="true">↓</span>
                </button>
                <button type="button" aria-label={`Quitar ${nombre}`} onClick={(): void => quitar(capa.id)} className={`${CLASE_BOTON_ICONO} h-6 w-6`}>
                  <IconoVideo nombre="cerrar" tamano={12} />
                </button>
              </li>
            );
          })}
        </ol>
      )}
      {activa && <EditorCapa capa={activa} leerCabezal={leerCabezal} onCambiar={(cambios: AjusteCapa): void => modificar(activa.id, cambios)} />}
    </>
  );
}

interface EditorCapaProps {
  capa: Capa;
  leerCabezal: () => number;
  onCambiar: (cambios: AjusteCapa) => void;
}

/** Color, grosor y relleno de una forma o un trazo. */
function EditorAnotacion({ capa, onCambiar }: { capa: CapaAnotacion; onCambiar: (cambios: AjusteCapa) => void }): React.JSX.Element {
  return (
    <>
      <SelectorColor color={capa.color} etiqueta="Color de la anotación" onCambio={(color: string): void => onCambiar({ color })} />
      <Segmentos
        etiqueta="Grosor de la anotación"
        opciones={GROSORES}
        valor={opcionCercana(GROSORES, capa.grosor)}
        onCambio={(valor: string): void => onCambiar({ grosor: Number(valor) })}
      />
      {capa.tipo === "forma" && (capa.forma === "rectangulo" || capa.forma === "elipse") && (
        <Interruptor etiqueta="Rellenar la forma" activo={capa.relleno} onCambio={(relleno: boolean): void => onCambiar({ relleno })}>
          <span className="text-[11px]">Relleno</span>
        </Interruptor>
      )}
    </>
  );
}

/** Ajustes de la capa elegida: contenido, tamaño y momento en que aparece y desaparece. */
function EditorCapa({ capa, leerCabezal, onCambiar }: EditorCapaProps): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5 rounded-md border border-violet-500/40 p-2">
      {capa.tipo === "texto" ? (
        <>
          <textarea
            aria-label="Texto de la capa"
            value={capa.texto}
            rows={2}
            onChange={(evento: React.ChangeEvent<HTMLTextAreaElement>): void => onCambiar({ texto: evento.target.value })}
            className="w-full resize-y rounded-md border border-black/[.1] bg-transparent px-2 py-1 text-[12px] dark:border-white/[.15]"
          />
          <Segmentos
            etiqueta="Tamaño del texto"
            opciones={TAMANOS_TEXTO}
            valor={opcionCercana(TAMANOS_TEXTO, capa.tamano)}
            onCambio={(valor: string): void => onCambiar({ tamano: Number(valor) })}
          />
          <div className="flex flex-wrap items-center gap-1">
            <SelectorColor color={capa.color} etiqueta="Color del texto" onCambio={(color: string): void => onCambiar({ color })} />
            <span className="ml-auto">
              <Interruptor etiqueta="Recuadro oscuro detrás del texto" activo={capa.fondo} onCambio={(fondo: boolean): void => onCambiar({ fondo })}>
                <span className="text-[11px]">Fondo</span>
              </Interruptor>
            </span>
          </div>
        </>
      ) : capa.tipo === "forma" || capa.tipo === "trazo" ? (
        <EditorAnotacion capa={capa} onCambiar={onCambiar} />
      ) : (
        <Segmentos
          etiqueta="Ancho de la capa"
          opciones={ANCHOS_ARCHIVO}
          valor={opcionCercana(ANCHOS_ARCHIVO, capa.ancho)}
          onCambio={(valor: string): void => onCambiar({ ancho: Number(valor) })}
        />
      )}
      {(["inicio", "fin"] as const).map((borde: "inicio" | "fin") => (
        <div key={borde} className="flex items-center gap-1 text-[11px] text-zinc-600 dark:text-zinc-300">
          <span className="w-10">{borde === "inicio" ? "Desde" : "Hasta"}</span>
          <span className="font-semibold tabular-nums">{formatearTiempoPreciso(capa[borde])}</span>
          <button
            type="button"
            onClick={(): void => onCambiar(borde === "inicio" ? { inicio: leerCabezal() } : { fin: leerCabezal() })}
            className={`${CLASE_BOTON} ml-auto h-6 px-1.5 text-[11px]`}
          >
            Cabezal
          </button>
        </div>
      ))}
    </div>
  );
}
