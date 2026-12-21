"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { construirNombreConExtension, extensionDeTipo, formatFileSize, porcentajeAhorro } from "../lib/archivos";
import { descargarBlob } from "../lib/lienzo";
import type { Tamano } from "../lib/recorte";
import { TIPO_SVG } from "../lib/svg";
import { extraerColores, reemplazarColor } from "../lib/svgColores";
import type { ColorSvg } from "../lib/svgColores";
import { exportarRaster, fijarTamanoSvg, formatearSvg, limpiarSvg } from "../lib/svgEditor";
import type { OpcionesLimpieza } from "../lib/svgEditor";
import {
  alternarBloqueo,
  alternarVisible,
  convertirEnTrazado,
  duplicar,
  fijarAlias,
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
import { leerSesion } from "../lib/svgSesion";
import type { SesionSvg } from "../lib/svgSesion";
import { desplazarTransform } from "../lib/svgManipulacion";
import { convertirSegmento, dividirSegmento, eliminarNodo, puedeDividir } from "../lib/svgTrazado";
import type { Comando, RefNodo } from "../lib/svgTrazado";
import { BarraArchivo } from "./BarraArchivo";
import { BarraHerramientas, COLOR_INICIAL_RELLENO, HERRAMIENTAS } from "./BarraHerramientas";
import { DialogoConfirmar, DialogoInicio } from "./DialogosEditor";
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
import { usePersistenciaSvg } from "./usePersistenciaSvg";
import type { PersistenciaSvg } from "./usePersistenciaSvg";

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

interface Aviso {
  tipo: "info" | "error";
  texto: string;
}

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
    // La primera sección del panel no lleva separador: el borde del panel ya la delimita.
    <section className="flex flex-col gap-3 border-t border-black/[.08] pt-4 first-of-type:border-t-0 first-of-type:pt-0 dark:border-white/[.145]">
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

interface EditorSvgProps {
  /** Enlace de vuelta al catálogo de imagen, como se ve en el host actual. */
  urlVolver: string;
}

const suscribirNada = (): (() => void) => (): void => undefined;

/**
 * El editor depende de lo guardado en el navegador (sesión tras F5), así que
 * solo se monta en el cliente; en el servidor queda un hueco vacío.
 */
export function EditorSvg({ urlVolver }: EditorSvgProps): React.JSX.Element {
  const enCliente: boolean = useSyncExternalStore(
    suscribirNada,
    (): boolean => true,
    (): boolean => false,
  );
  return enCliente ? <EditorSvgCliente urlVolver={urlVolver} /> : <div className="flex-1" />;
}

function EditorSvgCliente({ urlVolver }: EditorSvgProps): React.JSX.Element {
  const [sesionInicial] = useState<SesionSvg | null>(leerSesion);
  const documento = useDocumentoSvg(sesionInicial);
  const { texto, info, cambiar } = documento;
  const [aviso, setAviso] = useState<Aviso | null>(null);
  const informarMensaje = useCallback((mensaje: string): void => setAviso({ tipo: "error", texto: mensaje }), []);
  const persistencia: PersistenciaSvg = usePersistenciaSvg(documento, sesionInicial, informarMensaje);
  const [inicioAbierto, setInicioAbierto] = useState<boolean>(false);
  const [confirmarCierre, setConfirmarCierre] = useState<boolean>(false);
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

  /** Deja el editor como recién abierto (sin selección ni avisos). */
  const reiniciarEdicion = (): void => {
    setAviso(null);
    seleccionar(null);
    setHerramienta("seleccionar");
    setInicioAbierto(false);
  };

  const abrirLocal = (nuevoTexto: string, nombre: string): void => {
    persistencia.abrirLocal(nuevoTexto, nombre);
    reiniciarEdicion();
  };

  const abrirDeDrive = async (): Promise<void> => {
    if (await persistencia.abrirDeDrive()) {
      reiniciarEdicion();
    }
  };

  const cerrarLienzo = (): void => {
    persistencia.cerrar();
    reiniciarEdicion();
    setConfirmarCierre(false);
  };

  /** Sin Drive al día, cerrar pierde el trabajo: se pide confirmación. */
  const pedirCierre = (): void => {
    if (persistencia.estadoDrive === "sincronizado") {
      cerrarLienzo();
    } else {
      setConfirmarCierre(true);
    }
  };

  const descargarSvg = (): void => {
    descargarBlob(new Blob([texto], { type: TIPO_SVG }), construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, "svg"));
  };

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
      const control: boolean = evento.ctrlKey || evento.metaKey;
      const tecla: string = evento.key.toLowerCase();
      if (control && tecla === "s" && documento.abierto) {
        evento.preventDefault();
        if (persistencia.estadoDrive === "ninguno") {
          persistencia.guardarAhora();
        } else {
          void persistencia.guardarEnDrive();
        }
        return;
      }
      if (!info || inicioAbierto || confirmarCierre || esCampoDeTexto(evento.target)) {
        return;
      }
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
      descargarSvg();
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
    return (
      <>
        <DialogoInicio
          urlVolver={urlVolver}
          ocupado={persistencia.ocupado}
          reemplaza={false}
          onAbrir={abrirLocal}
          onAbrirDrive={(): void => void abrirDeDrive()}
        />
        {persistencia.dialogoCarpeta}
      </>
    );
  }

  return (
    <div className="flex w-full flex-col gap-3">
      <BarraArchivo
        urlVolver={urlVolver}
        nombre={documento.nombre}
        detalle={info ? `${info.tamano.ancho} × ${info.tamano.alto} · ${info.elementos} elementos · ${formatFileSize(info.bytes)}` : null}
        estadoLocal={persistencia.estadoLocal}
        estadoDrive={persistencia.estadoDrive}
        ocupado={persistencia.ocupado}
        puedeDeshacer={documento.puedeDeshacer}
        puedeRehacer={documento.puedeRehacer}
        onRenombrar={documento.renombrar}
        onNuevo={(): void => setInicioAbierto(true)}
        onAbrirDrive={(): void => void abrirDeDrive()}
        onGuardarDrive={(): void => void persistencia.guardarEnDrive()}
        onReconectar={(): void => void persistencia.reconectarDrive()}
        onDescargar={descargarSvg}
        onCerrar={pedirCierre}
        onDeshacer={documento.deshacer}
        onRehacer={documento.rehacer}
      />
      <div className="flex w-full flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
      <section className="flex min-w-0 flex-col gap-3">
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

      <aside className="flex min-w-0 flex-col gap-4 rounded-2xl lg:sticky lg:top-16 lg:max-h-[calc(100dvh-5rem)] lg:overflow-y-auto border border-black/[.08] bg-background p-5 dark:border-white/[.145]">
        {info?.tieneScripts && (
          <p className="rounded-lg bg-amber-50 px-4 py-3 text-[13px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
            Este SVG contiene scripts o eventos. La vista previa no los ejecuta; «Limpiar» los quita.
          </p>
        )}
        {aviso && <AvisoEditor aviso={aviso} />}

        {info ? (
          <>
            {/* Las capas van primero: al elegir una no se desplaza la lista. */}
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
                onAlias={(ruta: string, alias: string): void =>
                  editarCapa(ruta, (elemento: Element): void => fijarAlias(elemento, alias))
                }
                onMover={(ruta: string, direccion: DireccionCapa): void =>
                  editarYSeleccionar(ruta, (raiz: Element, elemento: Element): string => moverCapa(raiz, elemento, direccion))
                }
              />
            </Seccion>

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

      </aside>
      </div>
      {inicioAbierto && (
        <DialogoInicio
          urlVolver={urlVolver}
          ocupado={persistencia.ocupado}
          reemplaza={persistencia.estadoDrive !== "sincronizado"}
          onAbrir={abrirLocal}
          onAbrirDrive={(): void => void abrirDeDrive()}
          onCancelar={(): void => setInicioAbierto(false)}
        />
      )}
      {confirmarCierre && (
        <DialogoConfirmar
          titulo="¿Cerrar el lienzo?"
          mensaje="Se borra la copia guardada en este navegador. Si no lo has descargado ni guardado en Google Drive, perderás los cambios."
          confirmar="Cerrar lienzo"
          onConfirmar={cerrarLienzo}
          onCancelar={(): void => setConfirmarCierre(false)}
        />
      )}
      {persistencia.dialogoCarpeta}
    </div>
  );
}

