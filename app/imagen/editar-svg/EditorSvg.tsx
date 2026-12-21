"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { Icono } from "../components/Iconos";
import { ZonaArchivos } from "../components/ZonaArchivos";
import { construirNombreConExtension, extensionDeTipo, formatFileSize, porcentajeAhorro } from "../lib/archivos";
import { descargarBlob } from "../lib/lienzo";
import type { Tamano } from "../lib/recorte";
import { esSvg, TIPO_SVG } from "../lib/svg";
import { extraerColores, reemplazarColor } from "../lib/svgColores";
import type { ColorSvg } from "../lib/svgColores";
import { exportarRaster, fijarTamanoSvg, formatearSvg, limpiarSvg, SVG_EN_BLANCO } from "../lib/svgEditor";
import type { OpcionesLimpieza } from "../lib/svgEditor";
import {
  alternarBloqueo,
  alternarVisible,
  convertirEnTrazado,
  duplicar,
  elementoEnRuta,
  fijarContenidoTexto,
  fijarEstilo,
  fijarTransform,
  leerGeometria,
  leerTransform,
  listarCapas,
  modificarElemento,
  modificarSvg,
  moverCapa,
  escribirGeometria,
} from "../lib/svgEdicion";
import type { Capa, DireccionCapa } from "../lib/svgEdicion";
import { grosorInicial } from "../lib/svgFormas";
import type { EstiloNuevo } from "../lib/svgFormas";
import { bytesDeTexto } from "../lib/svgLimpieza";
import { desplazarTransform } from "../lib/svgManipulacion";
import { convertirSegmento, dividirSegmento, eliminarNodo, puedeDividir } from "../lib/svgTrazado";
import type { Comando, RefNodo } from "../lib/svgTrazado";
import { BarraHerramientas, COLOR_INICIAL_RELLENO, HERRAMIENTAS } from "./BarraHerramientas";
import { LienzoSvg } from "./LienzoSvg";
import { PanelCapas } from "./PanelCapas";
import { PanelSeleccion } from "./PanelSeleccion";
import type { AccionesNodo, AccionNodo } from "./PanelSeleccion";
import { PaletaColores } from "./PaletaColores";
import { PanelExportar } from "./PanelExportar";
import type { FormatoExportacion } from "./PanelExportar";
import { PanelLimpiar } from "./PanelLimpiar";
import { PanelTamano } from "./PanelTamano";
import type { EstiloSeleccion, Herramienta } from "./tipos";
import { useDocumentoSvg } from "./useDocumentoSvg";

/** Desplazamiento con las flechas (con Mayús, 10 veces más). */
const PASO_TECLADO: number = 1;
const PASO_TECLADO_GRANDE: number = 10;

const DESPLAZAMIENTOS: Readonly<Record<string, [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Calidad de WEBP/JPG al exportar (PNG no la usa). */
const CALIDAD_EXPORTACION: number = 0.92;
const SUFIJO_SALIDA: string = "_editado";
const NOMBRE_NUEVO: string = "dibujo.svg";

interface Aviso {
  tipo: "info" | "error";
  texto: string;
}

const CLASE_BOTON_ICONO: string =
  "flex h-10 w-10 items-center justify-center rounded-lg border border-black/[.1] text-zinc-700 hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-40 dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]";

const CLASE_BOTON_SECUNDARIO: string =
  "h-11 rounded-xl border border-black/[.1] px-4 text-sm font-medium text-black hover:bg-black/[.04] disabled:cursor-not-allowed disabled:opacity-50 dark:border-white/[.15] dark:text-zinc-50 dark:hover:bg-white/[.06]";

function esCampoDeTexto(objetivo: EventTarget | null): boolean {
  return (
    objetivo instanceof HTMLElement &&
    (objetivo.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(objetivo.tagName))
  );
}

/** Capas del texto, o lista vacía si no se puede leer. */
function capasDe(texto: string): Capa[] {
  try {
    return modificarSvg(texto, listarCapas).resultado;
  } catch {
    return [];
  }
}

/** Geometría del elemento en `ruta`, o `null` si no tiene nodos. */
function geometriaDe(texto: string, ruta: string): { etiqueta: string; comandos: Comando[] } | null {
  try {
    return modificarSvg(texto, (raiz: Element) => {
      const elemento: Element | null = elementoEnRuta(raiz, ruta);
      const comandos: Comando[] | null = elemento ? leerGeometria(elemento) : null;
      return elemento && comandos ? { etiqueta: elemento.localName, comandos } : null;
    }).resultado;
  } catch {
    return null;
  }
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : "No se pudo completar la operación.";
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-3 border-t border-black/[.08] pt-4 dark:border-white/[.145]">
      <h3 className="text-sm font-semibold text-black dark:text-zinc-50">{titulo}</h3>
      {children}
    </section>
  );
}

function AvisoEditor({ aviso }: { aviso: Aviso }): React.JSX.Element {
  const clases: string =
    aviso.tipo === "error"
      ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300"
      : "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300";
  return <p className={`rounded-lg px-4 py-3 text-sm ${clases}`}>{aviso.texto}</p>;
}

/** Pantalla inicial: abrir un archivo, pegar código o empezar con un ejemplo. */
function InicioEditor({ onAbrir }: { onAbrir: (texto: string, nombre: string) => void }): React.JSX.Element {
  const [codigo, setCodigo] = useState<string>("");
  const [aviso, setAviso] = useState<string | null>(null);

  const alRecibir = useCallback(
    (aceptados: File[], rechazados: number): void => {
      const archivo: File | undefined = aceptados[0];
      if (!archivo) {
        setAviso(rechazados > 0 ? "Solo se pueden abrir archivos SVG." : null);
        return;
      }
      void archivo.text().then((texto: string) => onAbrir(texto, archivo.name));
    },
    [onAbrir],
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <ZonaArchivos
        onArchivos={alRecibir}
        titulo="Arrastra tu SVG aquí o haz clic para elegirlo"
        accept={`${TIPO_SVG},.svg`}
        esAceptado={esSvg}
        descripcionFormatos="SVG"
        multiple={false}
      />
      {aviso && (
        <p className="rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:bg-amber-950 dark:text-amber-300">
          {aviso}
        </p>
      )}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <label htmlFor="codigo-inicial" className="text-sm font-medium text-black dark:text-zinc-50">
          O pega el código SVG
        </label>
        <textarea
          id="codigo-inicial"
          value={codigo}
          onChange={(evento): void => setCodigo(evento.target.value)}
          placeholder='<svg xmlns="http://www.w3.org/2000/svg" ...>'
          spellCheck={false}
          className="h-40 w-full resize-y rounded-lg border border-black/[.1] bg-zinc-50 p-3 font-mono text-[13px] text-black dark:border-white/[.15] dark:bg-zinc-950 dark:text-zinc-50"
        />
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={codigo.trim() === ""}
            onClick={(): void => onAbrir(codigo, NOMBRE_NUEVO)}
            className={CLASE_BOTON_SECUNDARIO}
          >
            Editar este código
          </button>
          <button type="button" onClick={(): void => onAbrir(SVG_EN_BLANCO, NOMBRE_NUEVO)} className={CLASE_BOTON_SECUNDARIO}>
            Empezar con un ejemplo
          </button>
        </div>
      </div>
    </div>
  );
}

export function EditorSvg(): React.JSX.Element {
  const documento = useDocumentoSvg();
  const { texto, info, cambiar } = documento;
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const [exportando, setExportando] = useState<boolean>(false);
  const [herramienta, setHerramienta] = useState<Herramienta>("seleccionar");
  const [seleccion, setSeleccion] = useState<string | null>(null);
  const [nodo, setNodo] = useState<RefNodo | null>(null);
  const [estiloPropio, setEstiloPropio] = useState<EstiloNuevo | null>(null);
  const [estiloSeleccion, setEstiloSeleccion] = useState<EstiloSeleccion | null>(null);

  const colores: ColorSvg[] = useMemo(() => (info ? extraerColores(texto) : []), [info, texto]);
  const capas: Capa[] = useMemo(() => (info ? capasDe(texto) : []), [info, texto]);
  /** La selección deja de valer si el elemento desaparece (deshacer, editar el código...). */
  const seleccionValida: string | null =
    seleccion !== null && capas.some((capa: Capa) => capa.ruta === seleccion) ? seleccion : null;
  const estiloNuevo: EstiloNuevo = estiloPropio ?? {
    relleno: COLOR_INICIAL_RELLENO,
    trazo: null,
    grosor: grosorInicial(info?.tamano ?? { ancho: 100, alto: 100 }),
  };

  const geometria: { etiqueta: string; comandos: Comando[] } | null = useMemo(
    () => (herramienta === "nodos" && seleccionValida !== null ? geometriaDe(texto, seleccionValida) : null),
    [herramienta, seleccionValida, texto],
  );
  const nodoValido: RefNodo | null = nodo && geometria && nodo.indice < geometria.comandos.length ? nodo : null;
  const tipoNodo: string = nodoValido && geometria ? (geometria.comandos[nodoValido.indice]?.tipo ?? "") : "";
  const accionesNodo: AccionesNodo | null =
    nodoValido && geometria
      ? {
          eliminar: geometria.etiqueta !== "line",
          dividir: geometria.etiqueta !== "line" && puedeDividir(geometria.comandos, nodoValido.indice),
          curva: geometria.etiqueta === "path" && ["L", "Q"].includes(tipoNodo),
          recta: geometria.etiqueta === "path" && ["C", "Q", "A"].includes(tipoNodo),
        }
      : null;

  const seleccionar = useCallback((ruta: string | null): void => {
    setSeleccion(ruta);
    setNodo(null);
  }, []);

  const elegirHerramienta = useCallback((nueva: Herramienta): void => {
    setHerramienta(nueva);
    setNodo(null);
  }, []);

  const informarError = (error: unknown): void => setAviso({ tipo: "error", texto: mensajeDe(error) });

  /** Aplica un cambio al elemento seleccionado. */
  const editarSeleccion = (cambio: (elemento: Element, raiz: Element) => void, grupo?: string): void => {
    if (seleccionValida === null) {
      return;
    }
    try {
      cambiar(modificarElemento(texto, seleccionValida, cambio), grupo);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  /** Aplica un cambio al elemento `ruta` y selecciona la ruta que devuelve. */
  const editarYSeleccionar = (ruta: string, cambio: (raiz: Element, elemento: Element) => string): void => {
    try {
      const { texto: nuevo, resultado } = modificarSvg(texto, (raiz: Element): string => {
        const elemento: Element | null = elementoEnRuta(raiz, ruta);
        return elemento ? cambio(raiz, elemento) : ruta;
      });
      cambiar(nuevo);
      seleccionar(resultado);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  const editarCapa = (ruta: string, cambio: (elemento: Element) => void): void => {
    try {
      cambiar(modificarElemento(texto, ruta, cambio));
    } catch (error: unknown) {
      informarError(error);
    }
  };

  const eliminarSeleccion = (): void => {
    editarSeleccion((elemento: Element): void => elemento.remove());
    seleccionar(null);
  };

  const duplicarSeleccion = (): void => {
    if (seleccionValida !== null) {
      editarYSeleccionar(seleccionValida, duplicar);
    }
  };

  const accionNodo = (accion: AccionNodo): void => {
    const ref: RefNodo | null = nodoValido;
    if (!ref) {
      return;
    }
    editarSeleccion((elemento: Element): void => {
      const comandos: Comando[] | null = leerGeometria(elemento);
      if (!comandos) {
        return;
      }
      const cambios: Readonly<Record<AccionNodo, () => Comando[]>> = {
        eliminar: (): Comando[] => eliminarNodo(comandos, ref.indice),
        dividir: (): Comando[] => dividirSegmento(comandos, ref.indice),
        curva: (): Comando[] => convertirSegmento(comandos, ref.indice, "curva"),
        recta: (): Comando[] => convertirSegmento(comandos, ref.indice, "recta"),
      };
      escribirGeometria(elemento, cambios[accion]());
    });
    if (accion === "eliminar") {
      setNodo(null);
    }
  };

  const desplazarSeleccion = (dx: number, dy: number): void => {
    if (seleccionValida !== null) {
      editarSeleccion(
        (elemento: Element): void => fijarTransform(elemento, desplazarTransform(leerTransform(elemento), dx, dy)),
        `teclado:${seleccionValida}`,
      );
    }
  };

  // Atajos de teclado. El manejador se renueva en cada render para ver el estado actual.
  const atajosRef = useRef<(evento: KeyboardEvent) => void>((): void => undefined);
  useEffect(() => {
    atajosRef.current = (evento: KeyboardEvent): void => {
      if (!info || esCampoDeTexto(evento.target)) {
        return;
      }
      const control: boolean = evento.ctrlKey || evento.metaKey;
      const tecla: string = evento.key.toLowerCase();
      if (control && tecla === "z") {
        evento.preventDefault();
        if (evento.shiftKey) {
          documento.rehacer();
        } else {
          documento.deshacer();
        }
      } else if (control && tecla === "y") {
        evento.preventDefault();
        documento.rehacer();
      } else if (control && tecla === "d") {
        evento.preventDefault();
        duplicarSeleccion();
      } else if (evento.key === "Delete" || evento.key === "Backspace") {
        if (herramienta === "nodos" && accionesNodo?.eliminar) {
          evento.preventDefault();
          accionNodo("eliminar");
        } else if (herramienta !== "nodos" && seleccionValida !== null) {
          evento.preventDefault();
          eliminarSeleccion();
        }
      } else if (evento.key in DESPLAZAMIENTOS && seleccionValida !== null && herramienta === "seleccionar") {
        evento.preventDefault();
        const [dx, dy] = DESPLAZAMIENTOS[evento.key];
        const paso: number = evento.shiftKey ? PASO_TECLADO_GRANDE : PASO_TECLADO;
        desplazarSeleccion(dx * paso, dy * paso);
      } else if (evento.key === "Escape" && herramienta !== "pluma") {
        if (nodoValido) {
          setNodo(null);
        } else {
          seleccionar(null);
        }
      } else if (!control && !evento.altKey) {
        const atajo: Herramienta | undefined = HERRAMIENTAS.find(
          (definicion: { tecla: string }) => definicion.tecla.toLowerCase() === tecla,
        )?.id;
        if (atajo) {
          elegirHerramienta(atajo);
        }
      }
    };
  });
  useEffect(() => {
    const alTeclear = (evento: KeyboardEvent): void => atajosRef.current(evento);
    window.addEventListener("keydown", alTeclear);
    return (): void => window.removeEventListener("keydown", alTeclear);
  }, []);

  /** Aplica una operación sobre el texto e informa del error si falla. */
  const operar = (operacion: (actual: string) => string, exito?: (antes: string, despues: string) => string): void => {
    try {
      const resultado: string = operacion(texto);
      cambiar(resultado);
      setAviso(exito ? { tipo: "info", texto: exito(texto, resultado) } : null);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  const limpiar = (opciones: OpcionesLimpieza): void =>
    operar(
      (actual: string): string => limpiarSvg(actual, opciones),
      (antes: string, despues: string): string => {
        const bytesAntes: number = bytesDeTexto(antes);
        const bytesDespues: number = bytesDeTexto(despues);
        return `Limpio: ${formatFileSize(bytesAntes)} → ${formatFileSize(bytesDespues)} (${porcentajeAhorro(bytesAntes, bytesDespues)} % menos).`;
      },
    );

  const exportar = async (formato: FormatoExportacion, tamano: Tamano): Promise<void> => {
    if (formato === "svg") {
      descargarBlob(new Blob([texto], { type: TIPO_SVG }), construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, "svg"));
      return;
    }
    setExportando(true);
    try {
      const blob: Blob = await exportarRaster(texto, tamano, formato, CALIDAD_EXPORTACION);
      descargarBlob(blob, construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, extensionDeTipo(formato)));
    } catch (error: unknown) {
      console.error("[imagen/editar-svg] no se pudo exportar", error);
      setAviso({ tipo: "error", texto: "No se pudo generar la imagen. Prueba con una escala menor." });
    } finally {
      setExportando(false);
    }
  };

  if (!documento.abierto) {
    return <InicioEditor onAbrir={documento.abrir} />;
  }

  return (
    <div className="flex w-full flex-wrap items-start gap-6">
      <section className="flex min-w-0 flex-[999_1_560px] flex-col gap-3">
        {info ? (
          <>
            <BarraHerramientas
              herramienta={herramienta}
              estilo={estiloNuevo}
              onHerramienta={elegirHerramienta}
              onEstilo={setEstiloPropio}
            />
            <LienzoSvg
              texto={texto}
              tamano={info.tamano}
              herramienta={herramienta}
              seleccion={seleccionValida}
              nodo={nodoValido}
              estiloNuevo={estiloNuevo}
              onCambiar={cambiar}
              onSeleccionar={seleccionar}
              onNodo={setNodo}
              onHerramienta={elegirHerramienta}
              onEstilo={setEstiloSeleccion}
            />
          </>
        ) : (
          <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-300">
            {documento.error ?? "El SVG no es válido."}
          </p>
        )}

        <details className="flex flex-col gap-2" open={!info}>
          <summary className="cursor-pointer text-sm font-medium text-black dark:text-zinc-50">Código</summary>
          <textarea
            id="codigo-svg"
            aria-label="Código SVG"
            value={texto}
            onChange={(evento): void => cambiar(evento.target.value, "escritura")}
            spellCheck={false}
            className="mt-2 h-80 w-full resize-y rounded-xl border border-black/[.1] bg-background p-3 font-mono text-[13px] leading-5 text-black dark:border-white/[.15] dark:text-zinc-50"
          />
        </details>
      </section>

      <aside className="flex min-w-0 flex-[1_1_320px] flex-col gap-4 rounded-2xl border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="truncate text-lg font-semibold text-black dark:text-zinc-50">{documento.nombre}</h2>
            {info && (
              <span className="text-[13px] text-zinc-600 dark:text-zinc-400">
                {info.tamano.ancho} × {info.tamano.alto} · {info.elementos} elementos · {formatFileSize(info.bytes)}
              </span>
            )}
          </div>
          <div className="flex shrink-0 gap-1.5">
            <button
              type="button"
              aria-label="Deshacer"
              title="Deshacer"
              disabled={!documento.puedeDeshacer}
              onClick={documento.deshacer}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="deshacer" tamano={18} />
            </button>
            <button
              type="button"
              aria-label="Rehacer"
              title="Rehacer"
              disabled={!documento.puedeRehacer}
              onClick={documento.rehacer}
              className={CLASE_BOTON_ICONO}
            >
              <Icono nombre="rehacer" tamano={18} />
            </button>
          </div>
        </div>

        {info?.tieneScripts && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Este SVG contiene scripts o eventos. La vista previa no los ejecuta; «Limpiar» los quita.
          </p>
        )}
        {aviso && <AvisoEditor aviso={aviso} />}

        {info ? (
          <>
            {seleccionValida !== null && estiloSeleccion && (
              <Seccion titulo={`Selección: <${estiloSeleccion.etiqueta}>`}>
                <PanelSeleccion
                  estilo={estiloSeleccion}
                  modoNodos={herramienta === "nodos"}
                  accionesNodo={accionesNodo}
                  onEstilo={(propiedad: string, valor: string | null, grupo: string): void =>
                    editarSeleccion(
                      (elemento: Element, raiz: Element): void => fijarEstilo(raiz, elemento, propiedad, valor),
                      `${grupo}:${seleccionValida}`,
                    )
                  }
                  onTexto={(contenido: string): void =>
                    editarSeleccion(
                      (elemento: Element): void => fijarContenidoTexto(elemento, contenido),
                      `texto:${seleccionValida}`,
                    )
                  }
                  onDuplicar={duplicarSeleccion}
                  onEliminar={eliminarSeleccion}
                  onConvertir={(): void => editarYSeleccionar(seleccionValida, convertirEnTrazado)}
                  onNodo={accionNodo}
                />
              </Seccion>
            )}

            <Seccion titulo={`Capas (${capas.length})`}>
              <PanelCapas
                capas={capas}
                seleccion={seleccionValida}
                onSeleccionar={(ruta: string): void => {
                  seleccionar(ruta);
                  if (herramienta !== "nodos") {
                    elegirHerramienta("seleccionar");
                  }
                }}
                onVisible={(ruta: string): void => editarCapa(ruta, alternarVisible)}
                onBloqueo={(ruta: string): void => editarCapa(ruta, alternarBloqueo)}
                onMover={(ruta: string, direccion: DireccionCapa): void =>
                  editarYSeleccionar(ruta, (raiz: Element, elemento: Element): string => moverCapa(raiz, elemento, direccion))
                }
              />
            </Seccion>

            <Seccion titulo={`Colores (${colores.length})`}>
              <PaletaColores
                colores={colores}
                onCambiar={(clave: string, nuevoHex: string, grupo: string): void => {
                  cambiar(reemplazarColor(texto, clave, nuevoHex), grupo);
                  setAviso(null);
                }}
              />
            </Seccion>

            <Seccion titulo="Tamaño">
              <PanelTamano
                key={`${info.tamano.ancho}x${info.tamano.alto}`}
                actual={info.tamano}
                onAplicar={(tamano: Tamano): void => operar((actual: string): string => fijarTamanoSvg(actual, tamano))}
              />
            </Seccion>

            <Seccion titulo="Limpiar código">
              <PanelLimpiar onLimpiar={limpiar} onFormatear={(): void => operar(formatearSvg)} />
            </Seccion>

            <Seccion titulo="Descargar">
              <PanelExportar
                tamano={info.tamano}
                exportando={exportando}
                onExportar={(formato: FormatoExportacion, tamano: Tamano): void => {
                  void exportar(formato, tamano);
                }}
              />
            </Seccion>
          </>
        ) : (
          <p className="text-[13px] text-zinc-600 dark:text-zinc-400">
            Corrige el código o deshaz el último cambio para seguir editando.
          </p>
        )}

        <button
          type="button"
          onClick={(): void => {
            documento.cerrar();
            setAviso(null);
            seleccionar(null);
            setHerramienta("seleccionar");
          }}
          className="h-10 rounded-lg text-sm font-medium text-zinc-600 hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.06]"
        >
          Abrir otro SVG
        </button>
      </aside>
    </div>
  );
}
