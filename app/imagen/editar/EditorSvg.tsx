"use client";

import type { GoogleDriveAccount } from "@/app/lib/googleDriveAccount";
import { useGoogleDriveAccount } from "@/app/lib/useGoogleDriveAccount";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ReactNode } from "react";
import { Icono } from "../components/Iconos";
import type { NombreIcono } from "../components/Iconos";
import { construirNombreConExtension, extensionDeTipo, formatFileSize, porcentajeAhorro } from "../lib/archivos";
import { descargarBlob } from "../lib/lienzo";
import { crearZip } from "../lib/zip";
import type { Rect, Tamano } from "../lib/recorte";
import { tamanoExportacion, TIPO_SVG } from "../lib/svg";
import {
  aplicarEstilo,
  aplicarEstiloCopiado,
  aplicarFlechas,
  aplicarFuente,
  aplicarPintura,
  aplicarTexto,
  insertarImagen,
} from "../lib/svgApariencia";
import type { PinturaActual, PropiedadPintura, TipoPintura } from "../lib/svgApariencia";
import { escribirDegradado } from "../lib/svgDegradados";
import type { Degradado } from "../lib/svgDegradados";
import { esImagenInsertable, leerImagenInsertable } from "../lib/svgImagen";
import type { ImagenInsertable } from "../lib/svgImagen";
import { cssIncrustadoGoogle } from "../lib/svgTexto";
import type { FuenteDisponible } from "../lib/svgTexto";
import { pasoRejillaInicial } from "../lib/svgAjuste";
import { aplicarCombinacion, combinarTrazados, etiquetaCombinable, prepararCombinacion } from "../lib/svgBuscatrazos";
import type { Combinacion, OperacionTrazados } from "../lib/svgBuscatrazos";
import { escribirEfectos } from "../lib/svgFiltros";
import { matricesDeRepeticion, repetirElementos } from "../lib/svgRepetir";
import type { ElementoEnPantalla, OpcionesRepeticion } from "../lib/svgRepetir";
import type { Efectos } from "../lib/svgFiltros";
import { crearMascara, puedeEnmascararCon, quitarMascara } from "../lib/svgMascaras";
import type { TipoMascara } from "../lib/svgMascaras";
import { aplicarVectorizado, calcarImagen, enlaceDeImagen } from "../lib/svgVectorizar";
import type { ImagenCalcada } from "../lib/svgVectorizar";
import { desplazamientosAlinear, desplazamientosDistribuir, unirCajas } from "../lib/svgAlineacion";
import type { EjeDistribucion, ModoAlineacion } from "../lib/svgAlineacion";
import { extraerColores, reemplazarColor } from "../lib/svgColores";
import type { ColorSvg } from "../lib/svgColores";
import { exportarRaster, fijarTamanoSvg, formatearSvg, limpiarSvg } from "../lib/svgEditor";
import type { OpcionesLimpieza } from "../lib/svgEditor";
import { svgNativo } from "../lib/svgNativo";
import {
  agrupar,
  alternarBloqueo,
  alternarVisible,
  convertirEnTrazado,
  desagrupar,
  duplicarVarios,
  elementoEnRuta,
  elementosEnRutas,
  escribirGeometria,
  fijarAlias,
  fijarTransform,
  leerGeometria,
  leerTransform,
  listarCapas,
  modificarElemento,
  modificarSvg,
  moverCapa,
  ordenarCapas,
  rutaDe,
} from "../lib/svgEdicion";
import type { Capa, DireccionCapa, OrdenCapa } from "../lib/svgEdicion";
import { grosorInicial, OPCIONES_FORMA_INICIALES } from "../lib/svgFormas";
import type { EstiloNuevo, OpcionesForma } from "../lib/svgFormas";
import { bytesDeTexto } from "../lib/svgLimpieza";
import {
  escribirMesas,
  leerMesasDeTexto,
  mesaDeCaja,
  recortarSvg,
  sobresaleTrazo,
  sufijoArchivoMesa,
  svgDeMesa,
} from "../lib/svgMesas";
import type { Mesa, MesasDelDibujo } from "../lib/svgMesas";
import { desplazarTransform } from "../lib/svgManipulacion";
import { aplicar, invertir, traslacion } from "../lib/svgMatriz";
import type { Punto } from "../lib/svgMatriz";
import type { Matriz } from "../lib/svgMatriz";
import { copiarElementos, pegarEnSvg } from "../lib/svgPortapapeles";
import type { Pegado } from "../lib/svgPortapapeles";
import { alternarEnSeleccion, compararRutas, rutaPadre, RUTA_RAIZ, sonHermanas } from "../lib/svgRutas";
import { leerSesion } from "../lib/svgSesion";
import type { SesionSvg } from "../lib/svgSesion";
import { matrizDeMedida, matrizEnPadre, matrizVolteo } from "../lib/svgTransformacion";
import type { CampoMedida, EjeVolteo, Medidas } from "../lib/svgTransformacion";
import { convertirSegmento, dividirSegmento, eliminarNodo, puedeDividir } from "../lib/svgTrazado";
import type { Comando, RefNodo } from "../lib/svgTrazado";
import { BarraArchivo } from "./BarraArchivo";
import { BarraHerramientas, COLOR_INICIAL_RELLENO, HERRAMIENTAS } from "./BarraHerramientas";
import { DialogoConfirmar, DialogoInicio } from "./DialogosEditor";
import { LienzoSvg } from "./LienzoSvg";
import type { GeometriaElemento, LienzoApi, OpcionesAjuste } from "./LienzoSvg";
import { PanelCapas } from "./PanelCapas";
import { MenuContextual } from "../components/MenuContextual";
import type { GruposMenu, OpcionMenu } from "../components/MenuContextual";
import { PanelEfectos } from "./PanelEfectos";
import { PanelRepetir } from "./PanelRepetir";
import type { Pivote } from "./PanelRepetir";
import { PanelSeleccion } from "./PanelSeleccion";
import type { AccionesNodo, AccionNodo } from "./PanelSeleccion";
import { PanelTransformar } from "./PanelTransformar";
import type { ReferenciaAlineacion } from "./PanelTransformar";
import { PaletaColores } from "./PaletaColores";
import { PanelExportar } from "./PanelExportar";
import type { AreaExportacion, FormatoExportacion } from "./PanelExportar";
import { PanelMesas } from "./PanelMesas";
import type { OrigenMesa } from "./PanelMesas";
import { PanelLimpiar } from "./PanelLimpiar";
import { PanelTamano } from "./PanelTamano";
import type { EstiloCopiado, EstiloSeleccion, Herramienta } from "./tipos";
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
/** Se añade al nombre del SVG exportado sin datos del editor. */
const SUFIJO_NATIVO: string = "_nativo";

/** Cada pegado se desplaza esta fracción del lado mayor del dibujo respecto al anterior. */
const FRACCION_DESPLAZAMIENTO_PEGADO: number = 1 / 50;

type Pestana = "diseno" | "documento" | "codigo";

const PESTANAS: readonly { id: Pestana; nombre: string; icono: NombreIcono }[] = [
  { id: "diseno", nombre: "Diseño", icono: "ajustes" },
  { id: "documento", nombre: "Documento", icono: "archivo" },
  { id: "codigo", nombre: "Código", icono: "codigo" },
];

const AJUSTE_INICIAL: OpcionesAjuste = { guias: true, rejilla: false, pasoRejilla: 0 };

interface Aviso {
  tipo: "info" | "error";
  texto: string;
}

/** Transformación en pantalla para un elemento (alinear, voltear, medidas...). */
interface MovimientoPantalla {
  ruta: string;
  padre: Matriz;
  matriz: Matriz;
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

/** Bloque del panel de propiedades, con un título pequeño como en las apps de diseño. */
/** Caja de pantalla pasada a unidades del dibujo (la caja que envuelve sus cuatro esquinas). */
function cajaEnDibujo(caja: Rect, pantallaADibujo: Matriz): Rect {
  const esquinas: Punto[] = [
    { x: caja.x, y: caja.y },
    { x: caja.x + caja.ancho, y: caja.y },
    { x: caja.x, y: caja.y + caja.alto },
    { x: caja.x + caja.ancho, y: caja.y + caja.alto },
  ].map((punto: Punto) => aplicar(pantallaADibujo, punto));
  const xs: number[] = esquinas.map((punto: Punto) => punto.x);
  const ys: number[] = esquinas.map((punto: Punto) => punto.y);
  const x: number = Math.min(...xs);
  const y: number = Math.min(...ys);
  return { x, y, ancho: Math.max(...xs) - x, alto: Math.max(...ys) - y };
}

function Seccion({ titulo, children }: { titulo: string; children: ReactNode }): React.JSX.Element {
  return (
    <section className="flex flex-col gap-2.5 border-b border-black/[.06] px-3 py-3 dark:border-white/[.08]">
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{titulo}</h3>
      {children}
    </section>
  );
}

function AvisoEditor({ aviso, onCerrar }: { aviso: Aviso; onCerrar: () => void }): React.JSX.Element {
  const clases: string =
    aviso.tipo === "error"
      ? "bg-red-50 text-red-800 dark:bg-red-950 dark:text-red-300"
      : "bg-green-50 text-green-800 dark:bg-green-950 dark:text-green-300";
  return (
    <div className={`m-3 mb-0 flex items-start gap-2 rounded-md px-3 py-2 text-[12px] ${clases}`}>
      <p className="flex-1">{aviso.texto}</p>
      <button type="button" aria-label="Cerrar aviso" onClick={onCerrar} className="opacity-70 hover:opacity-100">
        <Icono nombre="cerrar" tamano={13} />
      </button>
    </div>
  );
}

interface EditorSvgProps {
  /** Enlace de vuelta al catálogo de imagen, como se ve en el host actual. */
  urlVolver: string;
}

/** Acciones del menú del clic derecho. */
type AccionMenu =
  | "cortar"
  | "copiar"
  | "pegar"
  | "duplicar"
  | "agrupar"
  | "desagrupar"
  | OrdenCapa
  | "voltear-h"
  | "voltear-v"
  | "todo"
  | "eliminar";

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
  const lienzoRef = useRef<LienzoApi>(null);
  /** Pegados seguidos desde la última copia: cada uno se desplaza un poco más. */
  const pegadosRef = useRef<number>(0);
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null);
  const cerrarMenu = useCallback((): void => setMenu(null), []);
  const [inicioAbierto, setInicioAbierto] = useState<boolean>(false);
  const [confirmarCierre, setConfirmarCierre] = useState<boolean>(false);
  const [exportando, setExportando] = useState<boolean>(false);
  const [herramienta, setHerramienta] = useState<Herramienta>("seleccionar");
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [nodo, setNodo] = useState<RefNodo | null>(null);
  const [estiloPropio, setEstiloPropio] = useState<EstiloNuevo | null>(null);
  const [opcionesForma, setOpcionesForma] = useState<OpcionesForma>(OPCIONES_FORMA_INICIALES);
  const [cargandoFuente, setCargandoFuente] = useState<string | null>(null);
  const [combinando, setCombinando] = useState<boolean>(false);
  const [vectorizando, setVectorizando] = useState<boolean>(false);
  /** Texto más reciente, para las operaciones que terminan tras una espera (fuentes, imágenes). */
  const textoRef = useRef<string>(texto);
  useEffect(() => {
    textoRef.current = texto;
  }, [texto]);
  /** Hojas `@font-face` ya descargadas, por familia. */
  const fuentesRef = useRef<Map<string, string>>(new Map<string, string>());
  const [estiloSeleccion, setEstiloSeleccion] = useState<EstiloSeleccion | null>(null);
  const [medidas, setMedidas] = useState<Medidas | null>(null);
  const [ajuste, setAjuste] = useState<OpcionesAjuste>(AJUSTE_INICIAL);
  const [pestana, setPestana] = useState<Pestana>("diseno");

  const colores: ColorSvg[] = useMemo(() => (info ? extraerColores(texto) : []), [info, texto]);
  const capas: Capa[] = useMemo(() => (info ? capasDe(texto) : []), [info, texto]);
  const mesasDibujo: MesasDelDibujo = useMemo(() => leerMesasDeTexto(texto), [texto]);
  /** La selección pierde los elementos que desaparecen (deshacer, editar el código...). */
  const seleccionValida: string[] = useMemo(() => {
    const rutas: Set<string> = new Set<string>(capas.map((capa: Capa) => capa.ruta));
    return seleccion.filter((ruta: string) => rutas.has(ruta));
  }, [capas, seleccion]);
  const unica: string | null = seleccionValida.length === 1 ? seleccionValida[0] : null;
  const claveSeleccion: string = seleccionValida.join("|");
  const estiloNuevo: EstiloNuevo = estiloPropio ?? {
    relleno: COLOR_INICIAL_RELLENO,
    trazo: null,
    grosor: grosorInicial(info?.tamano ?? { ancho: 100, alto: 100 }),
  };
  const ajusteEfectivo: OpcionesAjuste = {
    ...ajuste,
    pasoRejilla: ajuste.pasoRejilla > 0 ? ajuste.pasoRejilla : pasoRejillaInicial(info?.tamano ?? { ancho: 100, alto: 100 }),
  };

  const geometria: { etiqueta: string; comandos: Comando[] } | null = useMemo(
    () => (herramienta === "nodos" && unica !== null ? geometriaDe(texto, unica) : null),
    [herramienta, unica, texto],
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
  const hayGrupo: boolean = capas.some((capa: Capa) => seleccionValida.includes(capa.ruta) && capa.etiqueta === "g");
  const puedeCombinar: boolean =
    seleccionValida.length > 1 &&
    capas.filter((capa: Capa) => seleccionValida.includes(capa.ruta)).every((capa: Capa) => etiquetaCombinable(capa.etiqueta));
  // La forma de un recorte o máscara es el elemento de arriba (el último en orden de dibujo).
  const etiquetaArriba: string | undefined = capas
    .filter((capa: Capa) => seleccionValida.includes(capa.ruta))
    .sort((a: Capa, b: Capa) => compararRutas(a.ruta, b.ruta))
    .at(-1)?.etiqueta;
  const vectorizable: boolean = unica !== null && capas.find((capa: Capa) => capa.ruta === unica)?.etiqueta === "image";
  const enmascarable: boolean = seleccionValida.length > 1 && sonHermanas(seleccionValida) && etiquetaArriba !== undefined;
  const mascaras: Readonly<Record<TipoMascara, boolean>> = {
    recorte: enmascarable && puedeEnmascararCon(etiquetaArriba ?? "", "recorte"),
    mascara: enmascarable && puedeEnmascararCon(etiquetaArriba ?? "", "mascara"),
  };

  const seleccionar = useCallback((rutas: string[]): void => {
    setSeleccion(rutas);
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
    seleccionar([]);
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

  const cuentaDrive: GoogleDriveAccount | null = useGoogleDriveAccount();
  const desconectarDrive = (): void => {
    if (!cuentaDrive) {
      return;
    }
    const confirmado: boolean = window.confirm(
      `¿Desconectar Google Drive (${cuentaDrive.email})?

` +
        "Se retira el permiso de la app en tu cuenta de Google. El dibujo se queda en este navegador, " +
        "pero deja de guardarse en Drive. Puedes volver a conectarlo cuando quieras.",
    );
    if (!confirmado) {
      return;
    }
    void persistencia.desconectarDrive().then((): void => setAviso({ tipo: "info", texto: "Google Drive desconectado." }));
  };

  const descargarSvg = (): void => {
    descargarBlob(new Blob([texto], { type: TIPO_SVG }), construirNombreConExtension(documento.nombre, SUFIJO_SALIDA, "svg"));
  };

  /** Aplica un cambio a todos los elementos seleccionados (en orden del documento). */
  const editarSeleccion = (cambio: (elemento: Element, raiz: Element) => void, grupo?: string): void => {
    if (seleccionValida.length === 0) {
      return;
    }
    try {
      const { texto: nuevo } = modificarSvg(texto, (raiz: Element): void => {
        elementosEnRutas(raiz, seleccionValida).forEach((elemento: Element) => cambio(elemento, raiz));
      });
      cambiar(nuevo, grupo);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  /** Aplica un cambio sobre el texto y selecciona las rutas que devuelve. */
  const editarYSeleccionar = (cambio: (raiz: Element) => string[]): void => {
    try {
      const { texto: nuevo, resultado } = modificarSvg(texto, cambio);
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

  /** Cambia el documento más reciente (tras una espera, `texto` puede haber quedado atrás). */
  const editarActual = <T,>(cambio: (raiz: Element) => T): T | null => {
    try {
      const { texto: nuevo, resultado } = modificarSvg(textoRef.current, cambio);
      textoRef.current = nuevo;
      cambiar(nuevo);
      return resultado;
    } catch (error: unknown) {
      informarError(error);
      return null;
    }
  };

  const cambiarPintura = (propiedad: PropiedadPintura, tipo: TipoPintura): void => {
    if (!estiloSeleccion) {
      return;
    }
    const actual: PinturaActual =
      propiedad === "fill"
        ? { color: estiloSeleccion.relleno, degradado: estiloSeleccion.degradadoRelleno }
        : { color: estiloSeleccion.trazo, degradado: estiloSeleccion.degradadoTrazo };
    editarActual((raiz: Element): void => aplicarPintura(raiz, elementosEnRutas(raiz, seleccionValida), propiedad, tipo, actual));
  };

  const cambiarDegradado = (degradado: Degradado, geometriaNueva: boolean, grupo: string): void => {
    try {
      cambiar(modificarSvg(texto, (raiz: Element): void => escribirDegradado(raiz, degradado, geometriaNueva)).texto, grupo);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  /** Pone la familia en los textos elegidos; las de Google se descargan e incrustan antes. */
  const cambiarFuente = async (fuente: FuenteDisponible): Promise<void> => {
    const rutas: string[] = seleccionValida;
    let css: string | null = fuentesRef.current.get(fuente.familia) ?? null;
    if (fuente.google && css === null) {
      setCargandoFuente(fuente.nombre);
      try {
        css = await cssIncrustadoGoogle(fuente);
        fuentesRef.current.set(fuente.familia, css);
      } catch (error: unknown) {
        informarError(error);
      } finally {
        setCargandoFuente(null);
      }
    }
    editarActual((raiz: Element): void => aplicarFuente(raiz, elementosEnRutas(raiz, rutas), fuente, css));
  };

  const copiarEstilo = (estilo: EstiloCopiado): void => {
    if (seleccionValida.length === 0) {
      setAviso({ tipo: "info", texto: "Selecciona antes los objetos a los que quieres pasar el estilo y pulsa el de origen." });
      return;
    }
    editarSeleccion((elemento: Element, raiz: Element): void => aplicarEstiloCopiado(raiz, elemento, estilo));
  };

  /** Inserta una imagen de mapa de bits centrada en el dibujo y la selecciona. */
  const insertarArchivoImagen = async (archivo: Blob): Promise<void> => {
    if (!info) {
      return;
    }
    if (!esImagenInsertable(archivo)) {
      setAviso({ tipo: "error", texto: "Solo se pueden insertar imágenes PNG, JPG, WebP o GIF." });
      return;
    }
    try {
      const imagen: ImagenInsertable = await leerImagenInsertable(archivo);
      const ruta: string | null = editarActual((raiz: Element): string => insertarImagen(raiz, imagen.url, imagen.tamano, info.tamano));
      if (ruta !== null) {
        seleccionar([ruta]);
        elegirHerramienta("seleccionar");
      }
    } catch (error: unknown) {
      informarError(error);
    }
  };

  const eliminarSeleccion = (): void => {
    editarSeleccion((elemento: Element): void => elemento.remove());
    seleccionar([]);
  };

  const duplicarSeleccion = (): void => {
    editarYSeleccionar((raiz: Element): string[] => duplicarVarios(raiz, elementosEnRutas(raiz, seleccionValida)));
  };

  const agruparSeleccion = (): void => {
    if (seleccionValida.length < 2) {
      return;
    }
    editarYSeleccionar((raiz: Element): string[] => [agrupar(raiz, elementosEnRutas(raiz, seleccionValida))]);
  };

  /** Combina las formas elegidas en un trazado (paper.js se carga la primera vez). */
  const combinarSeleccion = async (operacion: OperacionTrazados): Promise<void> => {
    const base: string = textoRef.current;
    const rutas: string[] = seleccionValida;
    setCombinando(true);
    try {
      const { resultado: combinacion } = modificarSvg(base, (raiz: Element): Combinacion =>
        prepararCombinacion(raiz, elementosEnRutas(raiz, rutas), operacion),
      );
      const d: string = await combinarTrazados(combinacion, operacion);
      if (textoRef.current !== base) {
        setAviso({ tipo: "info", texto: "El dibujo cambió mientras se combinaba; vuelve a intentarlo." });
        return;
      }
      const ruta: string | null = editarActual((raiz: Element): string =>
        aplicarCombinacion(raiz, elementosEnRutas(raiz, rutas), operacion, d),
      );
      if (ruta !== null) {
        seleccionar([ruta]);
      }
    } catch (error: unknown) {
      informarError(error);
    } finally {
      setCombinando(false);
    }
  };

  /** Calca la imagen elegida en trazados de `colores` colores (imagetracerjs se carga la primera vez). */
  const vectorizarSeleccion = async (colores: number): Promise<void> => {
    const base: string = textoRef.current;
    const ruta: string | null = unica;
    if (ruta === null) {
      return;
    }
    setVectorizando(true);
    try {
      const { resultado: url } = modificarSvg(base, (raiz: Element): string | null => {
        const imagen: Element | null = elementoEnRuta(raiz, ruta);
        return imagen ? enlaceDeImagen(imagen) : null;
      });
      if (!url) {
        throw new Error("La imagen no tiene contenido que vectorizar.");
      }
      // Deja pintar «Vectorizando…» antes del cálculo, que bloquea la página un momento.
      await new Promise<void>((resolver: () => void): void => {
        window.setTimeout(resolver, 30);
      });
      const calco: ImagenCalcada = await calcarImagen(url, colores);
      if (textoRef.current !== base) {
        setAviso({ tipo: "info", texto: "El dibujo cambió mientras se vectorizaba; vuelve a intentarlo." });
        return;
      }
      const nueva: string | null = editarActual((raiz: Element): string => {
        const imagen: Element | null = elementoEnRuta(raiz, ruta);
        if (!imagen) {
          throw new Error("La imagen ya no está en el dibujo.");
        }
        return aplicarVectorizado(raiz, imagen, calco);
      });
      if (nueva !== null) {
        seleccionar([nueva]);
      }
    } catch (error: unknown) {
      informarError(error);
    } finally {
      setVectorizando(false);
    }
  };

  const enmascararSeleccion = (tipo: TipoMascara): void => {
    editarYSeleccionar((raiz: Element): string[] => [crearMascara(raiz, elementosEnRutas(raiz, seleccionValida), tipo)]);
  };

  const quitarMascaraSeleccion = (): void => {
    editarYSeleccionar((raiz: Element): string[] =>
      elementosEnRutas(raiz, seleccionValida).flatMap((elemento: Element): string[] => quitarMascara(raiz, elemento)),
    );
  };

  /** Desagrupa todos los grupos elegidos; los demás elementos siguen seleccionados. */
  const desagruparSeleccion = (): void => {
    editarYSeleccionar((raiz: Element): string[] => {
      // Se guardan elementos, no rutas: cada desagrupado mueve las rutas de lo que va detrás.
      const resultado: Element[] = elementosEnRutas(raiz, seleccionValida).flatMap((elemento: Element): Element[] =>
        desagrupar(raiz, elemento)
          .map((ruta: string) => elementoEnRuta(raiz, ruta))
          .filter((hijo: Element | null): hijo is Element => hijo !== null),
      );
      return resultado.map((elemento: Element) => rutaDe(raiz, elemento));
    });
  };

  /** Aplica a cada elemento su transformación en pantalla (en un solo paso de historial). */
  const moverEnPantalla = (movimientos: readonly MovimientoPantalla[]): void => {
    if (movimientos.length === 0) {
      return;
    }
    try {
      const { texto: nuevo } = modificarSvg(texto, (raiz: Element): void => {
        for (const { ruta, padre, matriz } of movimientos) {
          const elemento: Element | null = elementoEnRuta(raiz, ruta);
          if (elemento) {
            fijarTransform(elemento, matrizEnPadre(padre, matriz, leerTransform(elemento)));
          }
        }
      });
      cambiar(nuevo);
    } catch (error: unknown) {
      informarError(error);
    }
  };

  const medirSeleccion = (): GeometriaElemento[] => lienzoRef.current?.medir(seleccionValida) ?? [];

  /** Misma transformación en pantalla para toda la selección. */
  const transformarSeleccion = (matriz: (caja: Rect) => Matriz): void => {
    const geometrias: GeometriaElemento[] = medirSeleccion();
    const caja: Rect | null = unirCajas(geometrias.map((geometria: GeometriaElemento) => geometria.caja));
    if (!caja) {
      return;
    }
    const comun: Matriz = matriz(caja);
    moverEnPantalla(geometrias.map(({ ruta, padre }: GeometriaElemento) => ({ ruta, padre, matriz: comun })));
  };

  /** Copias giradas o reflejadas alrededor del pivote; quedan elegidas las copias. */
  const repetirSeleccion = (opciones: OpcionesRepeticion, pivote: Pivote): void => {
    const geometrias: GeometriaElemento[] = medirSeleccion();
    const documentoPantalla: Matriz | null | undefined = lienzoRef.current?.documento();
    let centro: Punto | null = null;
    if (pivote.tipo === "punto") {
      centro = documentoPantalla ? aplicar(documentoPantalla, { x: pivote.x, y: pivote.y }) : null;
    } else {
      const caja: Rect | null | undefined =
        pivote.tipo === "dibujo"
          ? lienzoRef.current?.cajaDocumento()
          : unirCajas(geometrias.map((geometria: GeometriaElemento) => geometria.caja));
      centro = caja ? { x: caja.x + caja.ancho / 2, y: caja.y + caja.alto / 2 } : null;
    }
    const matrices: Matriz[] = centro ? matricesDeRepeticion(opciones, centro) : [];
    if (geometrias.length === 0 || matrices.length === 0) {
      return;
    }
    editarYSeleccionar((raiz: Element): string[] =>
      repetirElementos(
        raiz,
        geometrias
          .map(({ ruta, padre }: GeometriaElemento): ElementoEnPantalla | null => {
            const elemento: Element | null = elementoEnRuta(raiz, ruta);
            return elemento ? { elemento, padre } : null;
          })
          .filter((elemento: ElementoEnPantalla | null): elemento is ElementoEnPantalla => elemento !== null),
        matrices,
      ),
    );
  };

  const voltear = (eje: EjeVolteo): void => transformarSeleccion((caja: Rect): Matriz => matrizVolteo(caja, eje));

  const cambiarMedida = (campo: CampoMedida, valor: number, proporcional: boolean): void => {
    const documentoPantalla: Matriz | null | undefined = lienzoRef.current?.documento();
    if (medidas && documentoPantalla) {
      transformarSeleccion((): Matriz => matrizDeMedida(medidas, campo, valor, documentoPantalla, proporcional));
    }
  };

  const alinear = (modo: ModoAlineacion, referencia: ReferenciaAlineacion): void => {
    const geometrias: GeometriaElemento[] = medirSeleccion();
    const cajas: Rect[] = geometrias.map((geometria: GeometriaElemento) => geometria.caja);
    const destino: Rect | null | undefined =
      referencia === "lienzo" || cajas.length < 2 ? lienzoRef.current?.cajaDocumento() : unirCajas(cajas);
    if (!destino) {
      return;
    }
    const deltas = desplazamientosAlinear(cajas, modo, destino);
    moverEnPantalla(
      geometrias.map(({ ruta, padre }: GeometriaElemento, indice: number) => ({
        ruta,
        padre,
        matriz: traslacion(deltas[indice].x, deltas[indice].y),
      })),
    );
  };

  const distribuir = (eje: EjeDistribucion): void => {
    const geometrias: GeometriaElemento[] = medirSeleccion();
    const deltas = desplazamientosDistribuir(
      geometrias.map((geometria: GeometriaElemento) => geometria.caja),
      eje,
    );
    moverEnPantalla(
      geometrias.map(({ ruta, padre }: GeometriaElemento, indice: number) => ({
        ruta,
        padre,
        matriz: traslacion(deltas[indice].x, deltas[indice].y),
      })),
    );
  };

  /** Selecciona todo lo que está al nivel de la selección actual (o el primer nivel). */
  const seleccionarTodo = (): void => {
    const principal: string | undefined = seleccionValida.at(-1);
    const contexto: string = principal === undefined ? RUTA_RAIZ : (rutaPadre(principal) ?? RUTA_RAIZ);
    seleccionar(
      capas
        .filter((capa: Capa) => rutaPadre(capa.ruta) === contexto && !capa.bloqueada && !capa.oculta)
        .map((capa: Capa) => capa.ruta),
    );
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
    editarSeleccion(
      (elemento: Element): void => fijarTransform(elemento, desplazarTransform(leerTransform(elemento), dx, dy)),
      `teclado:${claveSeleccion}`,
    );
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
      const haySeleccion: boolean = seleccionValida.length > 0;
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
      } else if (control && tecla === "a") {
        evento.preventDefault();
        elegirHerramienta("seleccionar");
        seleccionarTodo();
      } else if (control && tecla === "g") {
        evento.preventDefault();
        if (evento.shiftKey) {
          desagruparSeleccion();
        } else {
          agruparSeleccion();
        }
      } else if (evento.key === "Delete" || evento.key === "Backspace") {
        if (herramienta === "nodos" && accionesNodo?.eliminar) {
          evento.preventDefault();
          accionNodo("eliminar");
        } else if (herramienta !== "nodos" && haySeleccion) {
          evento.preventDefault();
          eliminarSeleccion();
        }
      } else if (evento.key in DESPLAZAMIENTOS && haySeleccion && herramienta === "seleccionar") {
        evento.preventDefault();
        const [dx, dy] = DESPLAZAMIENTOS[evento.key];
        const paso: number = evento.shiftKey ? PASO_TECLADO_GRANDE : PASO_TECLADO;
        desplazarSeleccion(dx * paso, dy * paso);
      } else if (evento.key === "Escape" && herramienta !== "pluma") {
        if (nodoValido) {
          setNodo(null);
        } else {
          seleccionar([]);
        }
      } else if (evento.shiftKey && !control && !evento.altKey && (tecla === "h" || tecla === "v")) {
        if (haySeleccion) {
          evento.preventDefault();
          voltear(tecla === "h" ? "horizontal" : "vertical");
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

  /** Pega código SVG desplazado de lo anterior; `false` si el texto no era SVG. */
  const pegarTexto = (contenido: string): boolean => {
    if (!info) {
      return false;
    }
    const paso: number = Math.max(1, Math.round(Math.max(info.tamano.ancho, info.tamano.alto) * FRACCION_DESPLAZAMIENTO_PEGADO));
    try {
      const pegado: Pegado | null = pegarEnSvg(texto, contenido, paso * (pegadosRef.current + 1));
      if (!pegado) {
        return false;
      }
      pegadosRef.current += 1;
      cambiar(pegado.texto);
      seleccionar(pegado.rutas);
      elegirHerramienta("seleccionar");
      return true;
    } catch (error: unknown) {
      informarError(error);
      return true;
    }
  };

  /** Al cortar, lo pegado vuelve a su sitio; al copiar, se pega desplazado. */
  const trasCopiar = (cortar: boolean): void => {
    pegadosRef.current = cortar ? -1 : 0;
    if (cortar) {
      eliminarSeleccion();
    }
  };

  /** Copiar y cortar desde el menú (sin evento del portapapeles). */
  const copiarDesdeMenu = async (cortar: boolean): Promise<void> => {
    const copiado: string | null = seleccionValida.length > 0 ? copiarElementos(texto, seleccionValida) : null;
    if (copiado === null) {
      return;
    }
    try {
      await navigator.clipboard.writeText(copiado);
      trasCopiar(cortar);
    } catch {
      setAviso({ tipo: "error", texto: `El navegador no dejó usar el portapapeles; usa ${cortar ? "Ctrl+X" : "Ctrl+C"}.` });
    }
  };

  const pegarDesdeMenu = async (): Promise<void> => {
    try {
      const contenido: string = await navigator.clipboard.readText();
      if (!pegarTexto(contenido)) {
        setAviso({ tipo: "info", texto: "El portapapeles no tiene código SVG." });
      }
    } catch {
      setAviso({ tipo: "error", texto: "El navegador no dejó leer el portapapeles; usa Ctrl+V." });
    }
  };

  const ordenarSeleccion = (orden: OrdenCapa): void => {
    editarYSeleccionar((raiz: Element): string[] => ordenarCapas(raiz, elementosEnRutas(raiz, seleccionValida), orden));
  };

  /** Opciones del clic derecho según lo que haya elegido (solo datos; las ejecuta `ejecutarMenu`). */
  const gruposMenu = (): GruposMenu<AccionMenu> => {
    const pegar: OpcionMenu<AccionMenu> = { id: "pegar", etiqueta: "Pegar", atajo: "Ctrl+V" };
    const todo: OpcionMenu<AccionMenu> = { id: "todo", etiqueta: "Seleccionar todo", atajo: "Ctrl+A" };
    if (seleccionValida.length === 0) {
      return [[pegar], [todo]];
    }
    return [
      [
        { id: "cortar", etiqueta: "Cortar", atajo: "Ctrl+X" },
        { id: "copiar", etiqueta: "Copiar", atajo: "Ctrl+C" },
        pegar,
        { id: "duplicar", etiqueta: "Duplicar", atajo: "Ctrl+D" },
      ],
      [
        { id: "agrupar", etiqueta: "Agrupar", atajo: "Ctrl+G", deshabilitada: seleccionValida.length < 2 },
        { id: "desagrupar", etiqueta: "Desagrupar", atajo: "Ctrl+Mayús+G", deshabilitada: estiloSeleccion?.etiqueta !== "g" },
      ],
      [
        { id: "frente", etiqueta: "Traer al frente" },
        { id: "subir", etiqueta: "Subir" },
        { id: "bajar", etiqueta: "Bajar" },
        { id: "fondo", etiqueta: "Enviar al fondo" },
      ],
      [
        { id: "voltear-h", etiqueta: "Voltear horizontal", atajo: "Mayús+H" },
        { id: "voltear-v", etiqueta: "Voltear vertical", atajo: "Mayús+V" },
      ],
      [todo],
      [{ id: "eliminar", etiqueta: "Eliminar", atajo: "Supr", peligrosa: true }],
    ];
  };

  const ejecutarMenu = (accion: AccionMenu): void => {
    switch (accion) {
      case "cortar":
      case "copiar":
        void copiarDesdeMenu(accion === "cortar");
        return;
      case "pegar":
        void pegarDesdeMenu();
        return;
      case "duplicar":
        duplicarSeleccion();
        return;
      case "agrupar":
        agruparSeleccion();
        return;
      case "desagrupar":
        desagruparSeleccion();
        return;
      case "frente":
      case "subir":
      case "bajar":
      case "fondo":
        ordenarSeleccion(accion);
        return;
      case "voltear-h":
      case "voltear-v":
        voltear(accion === "voltear-h" ? "horizontal" : "vertical");
        return;
      case "todo":
        elegirHerramienta("seleccionar");
        seleccionarTodo();
        return;
      case "eliminar":
        eliminarSeleccion();
        return;
    }
  };

  // Copiar, cortar y pegar con el portapapeles del sistema (código SVG en texto).
  const portapapelesRef = useRef<(evento: ClipboardEvent) => void>((): void => undefined);
  useEffect(() => {
    portapapelesRef.current = (evento: ClipboardEvent): void => {
      if (!info || inicioAbierto || confirmarCierre || esCampoDeTexto(evento.target) || !evento.clipboardData) {
        return;
      }
      if (evento.type === "paste") {
        const imagen: File | undefined = Array.from(evento.clipboardData.files).find(esImagenInsertable);
        if (imagen) {
          evento.preventDefault();
          void insertarArchivoImagen(imagen);
          return;
        }
        if (pegarTexto(evento.clipboardData.getData("text/plain"))) {
          evento.preventDefault();
        }
        return;
      }
      const copiado: string | null = seleccionValida.length > 0 ? copiarElementos(texto, seleccionValida) : null;
      if (copiado === null) {
        return;
      }
      evento.preventDefault();
      evento.clipboardData.setData("text/plain", copiado);
      trasCopiar(evento.type === "cut");
    };
  });
  useEffect(() => {
    const alPortapapeles = (evento: ClipboardEvent): void => portapapelesRef.current(evento);
    document.addEventListener("copy", alPortapapeles);
    document.addEventListener("cut", alPortapapeles);
    document.addEventListener("paste", alPortapapeles);
    return (): void => {
      document.removeEventListener("copy", alPortapapeles);
      document.removeEventListener("cut", alPortapapeles);
      document.removeEventListener("paste", alPortapapeles);
    };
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

  /** Guarda las mesas en el SVG. Al quitar la última desaparece su `<metadata>`, así que se suelta la selección. */
  const cambiarMesas = (mesas: Mesa[]): void => {
    operar((actual: string): string => modificarSvg(actual, (raiz: Element): void => escribirMesas(raiz, mesas)).texto);
    if (mesas.length === 0) {
      seleccionar([]);
    }
  };

  /** Caja de la selección en unidades del dibujo (necesita el lienzo en pantalla). */
  const cajaSeleccion = (): Rect | null => {
    const enPantalla: Rect | null = unirCajas(medirSeleccion().map((geometria: GeometriaElemento) => geometria.caja));
    const documentoPantalla: Matriz | null | undefined = lienzoRef.current?.documento();
    return enPantalla && documentoPantalla ? cajaEnDibujo(enPantalla, invertir(documentoPantalla)) : null;
  };

  /** Solo lo seleccionado, recortado a su caja (más lo que sobresalen los trazos). */
  const svgDeSeleccion = (): { texto: string; tamano: Tamano } | null => {
    const caja: Rect | null = cajaSeleccion();
    if (!caja) {
      return null;
    }
    const margen: number = modificarSvg(texto, (raiz: Element): number =>
      sobresaleTrazo(elementosEnRutas(raiz, seleccionValida)),
    ).resultado;
    const conMargen: Rect = {
      x: caja.x - margen,
      y: caja.y - margen,
      ancho: caja.ancho + 2 * margen,
      alto: caja.alto + 2 * margen,
    };
    return recortarSvg(texto, conMargen, seleccionValida);
  };

  const anadirMesa = (origen: OrigenMesa): void => {
    const caja: Rect | null = origen === "seleccion" ? cajaSeleccion() : mesasDibujo.vista;
    if (caja) {
      cambiarMesas([...mesasDibujo.mesas, mesaDeCaja(caja, mesasDibujo.mesas)]);
    }
  };

  const exportar = async (formato: FormatoExportacion, escala: number, area: AreaExportacion, nativo: boolean): Promise<void> => {
    if (!info) {
      return;
    }
    const extension: string = formato === "svg" ? "svg" : extensionDeTipo(formato);
    const sufijoNativo: string = nativo ? SUFIJO_NATIVO : "";
    const archivo = (fuente: string, tamano: Tamano): Promise<Blob> =>
      formato === "svg"
        ? Promise.resolve(new Blob([nativo ? svgNativo(fuente) : fuente], { type: TIPO_SVG }))
        : exportarRaster(fuente, tamanoExportacion(tamano, escala), formato, CALIDAD_EXPORTACION);
    const nombreMesa = (mesa: Mesa): string =>
      construirNombreConExtension(documento.nombre, `_${sufijoArchivoMesa(mesa)}${sufijoNativo}`, extension);
    setExportando(true);
    try {
      if (area.tipo === "seleccion") {
        const recorte: { texto: string; tamano: Tamano } | null = svgDeSeleccion();
        if (recorte) {
          descargarBlob(
            await archivo(recorte.texto, recorte.tamano),
            construirNombreConExtension(documento.nombre, `_seleccion${sufijoNativo}`, extension),
          );
        }
      } else if (area.tipo === "dibujo") {
        descargarBlob(
          await archivo(texto, info.tamano),
          construirNombreConExtension(documento.nombre, `${SUFIJO_SALIDA}${sufijoNativo}`, extension),
        );
      } else if (area.tipo === "mesa") {
        const mesa: Mesa | undefined = mesasDibujo.mesas[area.indice];
        if (mesa) {
          const recorte: { texto: string; tamano: Tamano } = svgDeMesa(texto, mesa);
          descargarBlob(await archivo(recorte.texto, recorte.tamano), nombreMesa(mesa));
        }
      } else {
        const archivos: { nombre: string; blob: Blob }[] = [];
        for (const mesa of mesasDibujo.mesas) {
          const recorte: { texto: string; tamano: Tamano } = svgDeMesa(texto, mesa);
          archivos.push({ nombre: nombreMesa(mesa), blob: await archivo(recorte.texto, recorte.tamano) });
        }
        descargarBlob(await crearZip(archivos), construirNombreConExtension(documento.nombre, `_mesas${sufijoNativo}`, "zip"));
      }
    } catch (error: unknown) {
      console.error("[imagen/editar] no se pudo exportar", error);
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

  const panelDiseno: ReactNode =
    seleccionValida.length > 0 && estiloSeleccion ? (
      <>
        {medidas && herramienta !== "nodos" && (
          <Seccion titulo={seleccionValida.length > 1 ? `${seleccionValida.length} elementos` : `Transformar · <${estiloSeleccion.etiqueta}>`}>
            <PanelTransformar
              medidas={medidas}
              cantidad={seleccionValida.length}
              puedeAgrupar={seleccionValida.length > 1 && sonHermanas(seleccionValida)}
              puedeDesagrupar={hayGrupo}
              onMedida={cambiarMedida}
              onVoltear={voltear}
              onAlinear={alinear}
              onDistribuir={distribuir}
              onAgrupar={agruparSeleccion}
              onDesagrupar={desagruparSeleccion}
              puedeCombinar={puedeCombinar}
              combinando={combinando}
              onCombinar={(operacion: OperacionTrazados): void => void combinarSeleccion(operacion)}
              mascaras={mascaras}
              enmascarado={seleccionValida.length === 1 && estiloSeleccion.enmascarado}
              onMascara={enmascararSeleccion}
              onQuitarMascara={quitarMascaraSeleccion}
              vectorizable={vectorizable}
              vectorizando={vectorizando}
              onVectorizar={(colores: number): void => void vectorizarSeleccion(colores)}
            />
          </Seccion>
        )}
        {medidas && herramienta !== "nodos" && (
          <Seccion titulo="Repetir alrededor de un punto">
            <PanelRepetir onRepetir={repetirSeleccion} />
          </Seccion>
        )}
        <Seccion titulo={herramienta === "nodos" ? "Nodos y apariencia" : "Apariencia"}>
          <PanelSeleccion
            estilo={estiloSeleccion}
            modoNodos={herramienta === "nodos"}
            accionesNodo={accionesNodo}
            cargandoFuente={cargandoFuente}
            onEstilo={(propiedad: string, valor: string | null, grupo: string): void =>
              editarSeleccion(
                (elemento: Element, raiz: Element): void => aplicarEstilo(raiz, elemento, propiedad, valor),
                `${grupo}:${claveSeleccion}`,
              )
            }
            onPintura={cambiarPintura}
            onDegradado={(degradado: Degradado, geometriaNueva: boolean, grupo: string): void =>
              cambiarDegradado(degradado, geometriaNueva, `${grupo}:${claveSeleccion}`)
            }
            onFlechas={(inicio: boolean, fin: boolean): void =>
              editarSeleccion((elemento: Element, raiz: Element): void => aplicarFlechas(raiz, elemento, inicio, fin, estiloSeleccion.trazo))
            }
            onFuente={(fuente: FuenteDisponible): void => void cambiarFuente(fuente)}
            onTexto={(contenido: string): void =>
              editarSeleccion((elemento: Element): void => aplicarTexto(elemento, contenido), `texto:${claveSeleccion}`)
            }
            onDuplicar={duplicarSeleccion}
            onEliminar={eliminarSeleccion}
            onConvertir={(): void =>
              editarYSeleccionar((raiz: Element): string[] =>
                elementosEnRutas(raiz, seleccionValida).map((elemento: Element) => convertirEnTrazado(raiz, elemento)),
              )
            }
            onNodo={accionNodo}
          />
        </Seccion>
        <Seccion titulo="Efectos">
          <PanelEfectos
            fusion={estiloSeleccion.fusion}
            efectos={estiloSeleccion.efectos}
            onFusion={(modo: string): void =>
              editarSeleccion((elemento: Element, raiz: Element): void =>
                aplicarEstilo(raiz, elemento, "mix-blend-mode", modo === "normal" ? null : modo),
              )
            }
            onEfectos={(efectos: Efectos, grupo: string): void =>
              editarSeleccion(
                (elemento: Element, raiz: Element): void => escribirEfectos(raiz, elemento, efectos),
                `${grupo}:${claveSeleccion}`,
              )
            }
          />
        </Seccion>
      </>
    ) : (
      <div className="flex flex-col gap-2 px-3 py-4 text-[12px] leading-5 text-zinc-500 dark:text-zinc-400">
        <p>Elige un objeto en el lienzo o en las capas para ver sus propiedades.</p>
        <ul className="flex flex-col gap-0.5">
          <li>Mayús+clic o arrastrar en vacío: varios</li>
          <li>Ctrl+G / Ctrl+Mayús+G: agrupar / desagrupar</li>
          <li>Ctrl+C / Ctrl+V: copiar y pegar (también código SVG)</li>
          <li>Alt al arrastrar: sin ajuste magnético</li>
        </ul>
      </div>
    );

  return (
    <div data-app-diseno="" className="flex flex-col bg-background text-zinc-900 lg:h-dvh lg:overflow-hidden dark:text-zinc-100">
      {menu && info && <MenuContextual x={menu.x} y={menu.y} grupos={gruposMenu()} onElegir={ejecutarMenu} onCerrar={cerrarMenu} />}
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
        cuentaDrive={cuentaDrive ? cuentaDrive.email : null}
        onDesconectarDrive={desconectarDrive}
        onDescargar={descargarSvg}
        onCerrar={pedirCierre}
        onDeshacer={documento.deshacer}
        onRehacer={documento.rehacer}
      />
      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        <BarraHerramientas
          herramienta={herramienta}
          estilo={estiloNuevo}
          opcionesForma={opcionesForma}
          onHerramienta={elegirHerramienta}
          onEstilo={setEstiloPropio}
          onOpcionesForma={setOpcionesForma}
          onImagen={(archivo: File): void => void insertarArchivoImagen(archivo)}
        />

        <aside className="order-3 flex max-h-72 min-h-0 flex-col border-t border-black/[.08] bg-background lg:order-none lg:max-h-none lg:w-60 lg:shrink-0 lg:border-t-0 lg:border-r dark:border-white/[.1]">
          <div className="flex h-9 shrink-0 items-center gap-1.5 border-b border-black/[.06] px-3 dark:border-white/[.08]">
            <Icono nombre="capas" tamano={14} className="text-zinc-500" />
            <h2 className="text-[12px] font-semibold">Capas</h2>
            <span className="ml-auto text-[11px] tabular-nums text-zinc-500">{capas.length}</span>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto">
            <PanelCapas
              capas={capas}
              seleccion={seleccionValida}
              onSeleccionar={(ruta: string, alternar: boolean): void => {
                seleccionar(alternar ? alternarEnSeleccion(seleccionValida, ruta) : [ruta]);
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
                editarYSeleccionar((raiz: Element): string[] => {
                  const elemento: Element | null = elementoEnRuta(raiz, ruta);
                  return elemento ? [moverCapa(raiz, elemento, direccion)] : [ruta];
                })
              }
            />
          </div>
        </aside>

        <section className="flex h-[70vh] min-w-0 flex-col lg:h-auto lg:min-h-0 lg:flex-1">
          {info ? (
            <LienzoSvg
              ref={lienzoRef}
              texto={texto}
              tamano={info.tamano}
              herramienta={herramienta}
              seleccion={seleccionValida}
              nodo={nodoValido}
              estiloNuevo={estiloNuevo}
              opcionesForma={opcionesForma}
              ajuste={ajusteEfectivo}
              onCambiar={cambiar}
              onSeleccionar={seleccionar}
              onNodo={setNodo}
              onHerramienta={elegirHerramienta}
              onEstilo={setEstiloSeleccion}
              onMedidas={setMedidas}
              onAjuste={setAjuste}
              onCuentagotas={copiarEstilo}
              onMenuContextual={(x: number, y: number): void => setMenu({ x, y })}
            />
          ) : (
            <div className="lienzo-fondo flex flex-1 items-center justify-center p-6">
              <p className="max-w-sm rounded-md bg-red-50 px-4 py-3 text-[13px] text-red-800 dark:bg-red-950 dark:text-red-300">
                {documento.error ?? "El SVG no es válido."} Corrige el código en la pestaña «Código» o deshaz el último cambio.
              </p>
            </div>
          )}
        </section>

        <aside className="order-2 flex min-h-0 flex-col border-t border-black/[.08] bg-background lg:order-none lg:w-72 lg:shrink-0 lg:border-t-0 lg:border-l dark:border-white/[.1]">
          <div role="tablist" aria-label="Paneles" className="flex h-9 shrink-0 items-stretch border-b border-black/[.06] px-1 dark:border-white/[.08]">
            {PESTANAS.map(({ id, nombre }) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={pestana === id}
                onClick={(): void => setPestana(id)}
                className={`relative flex-1 text-[12px] font-medium ${
                  pestana === id
                    ? "text-zinc-900 after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:rounded-full after:bg-indigo-600 dark:text-zinc-50"
                    : "text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200"
                }`}
              >
                {nombre}
              </button>
            ))}
          </div>
          {aviso && <AvisoEditor aviso={aviso} onCerrar={(): void => setAviso(null)} />}
          {info?.tieneScripts && pestana !== "codigo" && (
            <p className="m-3 mb-0 rounded-md bg-amber-50 px-3 py-2 text-[12px] text-amber-800 dark:bg-amber-950 dark:text-amber-300">
              Este SVG contiene scripts o eventos. La vista previa no los ejecuta; «Limpiar» los quita.
            </p>
          )}
          <div className="min-h-0 flex-1 overflow-y-auto">
            {pestana === "codigo" ? (
              <textarea
                id="codigo-svg"
                aria-label="Código SVG"
                value={texto}
                onChange={(evento): void => cambiar(evento.target.value, "escritura")}
                spellCheck={false}
                className="block h-[60vh] w-full resize-none bg-background p-3 font-mono text-[11.5px] leading-[1.15rem] text-zinc-900 focus:outline-none lg:h-full dark:text-zinc-100"
              />
            ) : !info ? (
              <p className="px-3 py-4 text-[12px] text-zinc-500">Corrige el código o deshaz el último cambio para seguir editando.</p>
            ) : pestana === "diseno" ? (
              panelDiseno
            ) : (
              <>
                <Seccion titulo="Tamaño del dibujo">
                  <PanelTamano
                    key={`${info.tamano.ancho}x${info.tamano.alto}`}
                    actual={info.tamano}
                    onAplicar={(tamano: Tamano): void => operar((actual: string): string => fijarTamanoSvg(actual, tamano))}
                  />
                </Seccion>
                <Seccion titulo={`Mesas de trabajo (${mesasDibujo.mesas.length})`}>
                  <PanelMesas
                    mesas={mesasDibujo.mesas}
                    haySeleccion={seleccionValida.length > 0}
                    onCambiar={cambiarMesas}
                    onAnadir={anadirMesa}
                  />
                </Seccion>
                <Seccion titulo={`Colores del documento (${colores.length})`}>
                  <PaletaColores
                    colores={colores}
                    onCambiar={(clave: string, nuevoHex: string, grupo: string): void => {
                      cambiar(reemplazarColor(texto, clave, nuevoHex), grupo);
                      setAviso(null);
                    }}
                  />
                </Seccion>
                <Seccion titulo="Limpiar código">
                  <PanelLimpiar onLimpiar={limpiar} onFormatear={(): void => operar(formatearSvg)} />
                </Seccion>
                <Seccion titulo="Exportar">
                  <PanelExportar
                    tamano={info.tamano}
                    mesas={mesasDibujo.mesas}
                    tamanosMesas={mesasDibujo.tamanos}
                    haySeleccion={seleccionValida.length > 0}
                    exportando={exportando}
                    onExportar={(formato: FormatoExportacion, escala: number, area: AreaExportacion, nativo: boolean): void => {
                      void exportar(formato, escala, area, nativo);
                    }}
                  />
                </Seccion>
              </>
            )}
          </div>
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
