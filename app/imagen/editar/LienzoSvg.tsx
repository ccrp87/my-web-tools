"use client";

import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent as EventoRaton, PointerEvent as EventoPuntero, Ref } from "react";
import { Icono } from "../components/Iconos";
import type { Rect, Tamano } from "../lib/recorte";
import { ajustarCaja, ajustarPunto, lineasDeCaja, SIN_GUIAS } from "../lib/svgAjuste";
import type { DestinosAjuste, Guias, Rejilla } from "../lib/svgAjuste";
import { seCruzan, unirCajas } from "../lib/svgAlineacion";
import {
  ATRIBUTO_BLOQUEO,
  ATRIBUTO_RUTA,
  convertibleEnTrazado,
  crearElemento,
  editableEnNodos,
  elementoEnRuta,
  ESPACIO_SVG,
  esGrafico,
  escribirGeometria,
  fijarTransform,
  leerGeometria,
  leerTransform,
  modificarElemento,
  modificarSvg,
  prepararVista,
} from "../lib/svgEdicion";
import { estiloParaCopiar } from "../lib/svgCuentagotas";
import { leerDegradadoVivo } from "../lib/svgDegradados";
import { leerEfectos } from "../lib/svgFiltros";
import { leerLineas, registrarFuentesEnPagina } from "../lib/svgTexto";
import type { AlineacionTexto } from "../lib/svgTexto";
import { ADMITEN_FLECHAS, normalizarPatron, tieneMarcador } from "../lib/svgTrazoAvanzado";
import type { ExtremoTrazo, UnionTrazo } from "../lib/svgTrazoAvanzado";
import { hexDeColor } from "../lib/svgEstilo";
import { atributosDeEstilo, atributosDeForma, ETIQUETA_FORMA, tamanoFuenteInicial } from "../lib/svgFormas";
import { tieneMascara } from "../lib/svgMascaras";
import type { EstiloNuevo, FormaDibujable, OpcionesForma } from "../lib/svgFormas";
import { escalarTransform, girarTransform, MANIJAS, puntoDeManija } from "../lib/svgManipulacion";
import type { Manija } from "../lib/svgManipulacion";
import { aplicar, IDENTIDAD, invertir, multiplicar, traslacion } from "../lib/svgMatriz";
import type { Matriz, Punto } from "../lib/svgMatriz";
import { alternarEnSeleccion, normalizarSeleccion, rutaAlEntrar, rutaAlPulsar, rutaPadre, RUTA_RAIZ } from "../lib/svgRutas";
import { cajaEnSistema, giroDeMatriz, matrizEnPadre } from "../lib/svgTransformacion";
import type { Medidas } from "../lib/svgTransformacion";
import { formatearTrazado, moverNodo, nodosDeTrazado, trazadoDePluma } from "../lib/svgTrazado";
import { PASO_LAPIZ_PX, TOLERANCIA_LAPIZ_PX, trazadoDeLapiz } from "../lib/svgLapiz";
import { leerMesas } from "../lib/svgMesas";
import type { Mesa } from "../lib/svgMesas";
import type { Comando, NodoPluma, NodoVisible, RefNodo } from "../lib/svgTrazado";
import type { EstiloCopiado, EstiloSeleccion, Herramienta } from "./tipos";
import { HERRAMIENTAS } from "./BarraHerramientas";
import { cursorDeHerramienta } from "./cursores";

/** Margen entre el dibujo y el borde del lienzo al ajustar (px). */
const MARGEN_LIENZO: number = 48;
const ZOOM_MINIMO: number = 0.1;
const ZOOM_MAXIMO: number = 16;
const PASO_ZOOM: number = 1.25;
/** Zoom por cada píxel de rueda con Ctrl pulsado. */
const SENSIBILIDAD_RUEDA: number = 0.002;
/** Píxeles que hay que mover el puntero para que un clic cuente como arrastre. */
const DISTANCIA_ARRASTRE: number = 3;
/** Distancia (px) al primer nodo para cerrar el trazado de la pluma. */
const RADIO_CIERRE_PLUMA: number = 8;
const SEPARACION_GIRO: number = 24;
const LADO_MANIJA: number = 8;
const COLOR_GUIA: string = "#4f46e5";
/** Recuadro y nombre de las mesas de trabajo. */
const COLOR_MESA: string = "#71717a";
/** Guías inteligentes: un color distinto del de la selección. */
const COLOR_AJUSTE: string = "#ec4899";
/** Límite de objetos y nodos que se miran al ajustar (dibujos enormes no se atascan). */
const MAXIMO_DESTINOS: number = 3000;
/** Por debajo de este paso en pantalla no se dibuja la cuadrícula (sería una mancha). */
const PASO_MINIMO_REJILLA: number = 6;
/** Hasta dónde se alargan las guías fuera del dibujo (px). */
const ALCANCE_GUIA: number = 4000;
const DECIMALES_MEDIDAS: number = 100;

/** Estilos dentro del shadow DOM: aíslan el SVG de la página (y la página del SVG). */
const CSS_SOMBRA: string = ":host{all:initial;display:block;cursor:inherit}svg{display:block;user-select:none;-webkit-user-select:none}";

const FONDO_CUADROS: React.CSSProperties = {
  backgroundImage: "repeating-conic-gradient(#e4e4e7 0% 25%, #ffffff 0% 50%)",
  backgroundSize: "16px 16px",
};

/** Opciones de ajuste magnético que se eligen en la barra del lienzo. */
export interface OpcionesAjuste {
  /** Guías inteligentes: bordes, centros y nodos de los demás objetos. */
  guias: boolean;
  rejilla: boolean;
  /** Paso de la cuadrícula en unidades del dibujo. */
  pasoRejilla: number;
}

/** Posición de un elemento en pantalla, para alinear o transformar desde fuera del lienzo. */
export interface GeometriaElemento {
  ruta: string;
  caja: Rect;
  /** Matriz de las coordenadas del padre a la pantalla. */
  padre: Matriz;
}

/** Lo que el editor puede pedirle al lienzo (necesita el dibujo en pantalla). */
export interface LienzoApi {
  medir: (rutas: readonly string[]) => GeometriaElemento[];
  /** Matriz de las unidades del dibujo a la pantalla. */
  documento: () => Matriz | null;
  /** Caja del dibujo (la mesa de trabajo) en pantalla. */
  cajaDocumento: () => Rect | null;
}

interface MarcoSeleccion {
  esquinas: Punto[];
  manijas: { manija: Manija; punto: Punto }[];
  baseGiro: Punto;
  giro: Punto;
}

interface RejillaVisible {
  origen: Punto;
  paso: Punto;
}

/** Mesa de trabajo en pantalla: su contorno y dónde va el nombre. */
interface MesaVisible {
  nombre: string;
  esquinas: Punto[];
}

interface Geometria {
  marco: MarcoSeleccion | null;
  mesas: MesaVisible[];
  /** Contorno de cada elemento cuando hay varios seleccionados. */
  contornos: Punto[][];
  nodos: NodoVisible[];
  seleccionado: number | null;
  pluma: Punto[];
  rejilla: RejillaVisible | null;
}

const GEOMETRIA_VACIA: Geometria = { marco: null, mesas: [], contornos: [], nodos: [], seleccionado: null, pluma: [], rejilla: null };

/** Ayudas visuales del gesto en curso (en coordenadas del dibujo en pantalla). */
interface Ayudas {
  guias: Guias;
  recuadro: Rect | null;
}

const SIN_AYUDAS: Ayudas = { guias: SIN_GUIAS, recuadro: null };

interface Ajustador {
  destinos: DestinosAjuste;
  rejilla: Rejilla | null;
}

/** Escalar o girar un solo elemento sobre su propia caja (que puede estar girada). */
interface OperacionTransformar {
  tipo: "transformar";
  modo: "escalar" | "girar";
  ruta: string;
  elemento: Element;
  inicio: Punto;
  transform: Matriz;
  padre: Matriz;
  inversa: Matriz;
  caja: Rect;
  manija: Manija;
  resultado: Matriz | null;
}

interface Objetivo {
  ruta: string;
  elemento: Element;
  transform: Matriz;
  padre: Matriz;
}

/** Mover (uno o varios), o escalar y girar varios: una transformación en pantalla común. */
interface OperacionGrupo {
  tipo: "grupo";
  modo: "mover" | "escalar" | "girar";
  objetivos: Objetivo[];
  inicio: Punto;
  caja: Rect;
  manija: Manija;
  ajustador: Ajustador | null;
  resultado: Matriz | null;
}

interface OperacionRecuadro {
  tipo: "recuadro";
  inicio: Punto;
  aditivo: boolean;
  previa: readonly string[];
  arrastrado: boolean;
}

interface OperacionNodo {
  tipo: "nodo";
  ruta: string;
  elemento: Element;
  comandos: Comando[];
  ref: RefNodo;
  inversa: Matriz;
  ajustador: Ajustador | null;
  resultado: Comando[] | null;
}

interface OperacionForma {
  tipo: "forma";
  forma: FormaDibujable;
  elemento: Element;
  origen: Punto;
  inicio: Punto;
  inversa: Matriz;
  ajustador: Ajustador | null;
  atributos: Record<string, string> | null;
}

interface OperacionPluma {
  tipo: "pluma";
  inicio: Punto;
  inversa: Matriz;
}

/** Trazo a mano alzada: puntos en unidades del dibujo y el último en pantalla (para no guardar de más). */
interface OperacionLapiz {
  tipo: "lapiz";
  elemento: Element;
  puntos: Punto[];
  inicio: Punto;
  ultimo: Punto;
  inversa: Matriz;
  pantalla: Matriz;
}

type Operacion =
  | OperacionTransformar
  | OperacionGrupo
  | OperacionRecuadro
  | OperacionNodo
  | OperacionForma
  | OperacionPluma
  | OperacionLapiz;

interface EstadoPluma {
  nodos: NodoPluma[];
  cursor: Punto | null;
  temporal: Element | null;
}

export interface LienzoSvgProps {
  ref?: Ref<LienzoApi>;
  texto: string;
  tamano: Tamano;
  herramienta: Herramienta;
  seleccion: readonly string[];
  nodo: RefNodo | null;
  estiloNuevo: EstiloNuevo;
  opcionesForma: OpcionesForma;
  ajuste: OpcionesAjuste;
  onCambiar: (texto: string) => void;
  onSeleccionar: (rutas: string[]) => void;
  onNodo: (ref: RefNodo | null) => void;
  onHerramienta: (herramienta: Herramienta) => void;
  onEstilo: (estilo: EstiloSeleccion | null) => void;
  onMedidas: (medidas: Medidas | null) => void;
  onAjuste: (ajuste: OpcionesAjuste) => void;
  /** El cuentagotas tomó el estilo de un elemento (`esTexto`: el origen es un texto). */
  onCuentagotas: (estilo: EstiloCopiado, esTexto: boolean) => void;
  /** Clic derecho en el lienzo (coordenadas de la ventana); antes se elige lo que hay debajo. */
  onMenuContextual: (x: number, y: number) => void;
}

function distancia(a: Punto, b: Punto): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function matrizPantalla(elemento: Element | null): Matriz | null {
  const matriz: DOMMatrix | null = elemento instanceof SVGGraphicsElement ? elemento.getScreenCTM() : null;
  return matriz ? { a: matriz.a, b: matriz.b, c: matriz.c, d: matriz.d, e: matriz.e, f: matriz.f } : null;
}

function cajaDe(elemento: Element): Rect | null {
  if (!(elemento instanceof SVGGraphicsElement)) {
    return null;
  }
  try {
    const caja: DOMRect = elemento.getBBox();
    return { x: caja.x, y: caja.y, ancho: caja.width, alto: caja.height };
  } catch {
    // Elementos ocultos (display="none") no tienen caja.
    return null;
  }
}

/** Caja en pantalla (sin girar) del elemento; `null` si no se ve. */
function cajaPantalla(elemento: Element): Rect | null {
  const caja: DOMRect = elemento.getBoundingClientRect();
  return caja.width === 0 && caja.height === 0 ? null : { x: caja.left, y: caja.top, ancho: caja.width, alto: caja.height };
}

function esquinasDe(caja: Rect): Punto[] {
  return [
    { x: caja.x, y: caja.y },
    { x: caja.x + caja.ancho, y: caja.y },
    { x: caja.x + caja.ancho, y: caja.y + caja.alto },
    { x: caja.x, y: caja.y + caja.alto },
  ];
}

function elementoVivo(raiz: Element, ruta: string): Element | null {
  return ruta === "" ? raiz : raiz.querySelector(`[${ATRIBUTO_RUTA}="${ruta}"]`);
}

function estaBloqueado(elemento: Element): boolean {
  return elemento.closest(`[${ATRIBUTO_BLOQUEO}="true"]`) !== null;
}

/** Elementos que no se dibujan donde están (definiciones, máscaras...): no son destinos de ajuste. */
const SELECTOR_DEFINICIONES: string = "defs, clipPath, mask, pattern, marker, symbol";

const EXTREMOS: readonly ExtremoTrazo[] = ["butt", "round", "square"];
const UNIONES: readonly UnionTrazo[] = ["miter", "round", "bevel"];

function alineacionDe(valor: string): AlineacionTexto {
  return valor === "middle" || valor === "end" ? valor : "start";
}

function pesoDe(valor: string): number {
  if (valor === "bold" || valor === "bolder") {
    return 700;
  }
  const numero: number = parseInt(valor, 10);
  return Number.isFinite(numero) ? numero : 400;
}

/** Shadow root (o documento) donde vive el elemento, para buscar sus definiciones. */
function ambitoDe(elemento: Element): ParentNode {
  const raiz: Node = elemento.getRootNode();
  return raiz instanceof ShadowRoot || raiz instanceof Document ? raiz : elemento;
}

function estiloDe(elemento: Element): EstiloSeleccion {
  const calculado: CSSStyleDeclaration = getComputedStyle(elemento);
  const relleno: string = calculado.getPropertyValue("fill");
  const trazo: string = calculado.getPropertyValue("stroke");
  const opacidad: number = parseFloat(calculado.getPropertyValue("opacity"));
  const extremo: string = calculado.getPropertyValue("stroke-linecap");
  const union: string = calculado.getPropertyValue("stroke-linejoin");
  return {
    etiqueta: elemento.localName,
    relleno: hexDeColor(relleno),
    sinRelleno: relleno === "none",
    degradadoRelleno: leerDegradadoVivo(elemento, "fill"),
    trazo: hexDeColor(trazo),
    sinTrazo: trazo === "none",
    degradadoTrazo: leerDegradadoVivo(elemento, "stroke"),
    grosor: parseFloat(calculado.getPropertyValue("stroke-width")) || 0,
    opacidad: Number.isFinite(opacidad) ? opacidad : 1,
    fusion: calculado.getPropertyValue("mix-blend-mode") || "normal",
    efectos: leerEfectos(ambitoDe(elemento), elemento),
    discontinuo: normalizarPatron(calculado.getPropertyValue("stroke-dasharray")),
    extremo: EXTREMOS.find((valor: ExtremoTrazo) => valor === extremo) ?? "butt",
    union: UNIONES.find((valor: UnionTrazo) => valor === union) ?? "miter",
    flechaInicio: tieneMarcador(elemento, "marker-start"),
    flechaFin: tieneMarcador(elemento, "marker-end"),
    admiteFlechas: ADMITEN_FLECHAS.has(elemento.localName),
    fuente:
      elemento.localName === "text"
        ? {
            tamano: parseFloat(calculado.getPropertyValue("font-size")) || 16,
            familia: calculado.getPropertyValue("font-family"),
            peso: pesoDe(calculado.getPropertyValue("font-weight")),
            cursiva: calculado.getPropertyValue("font-style") !== "normal",
            alineacion: alineacionDe(calculado.getPropertyValue("text-anchor")),
          }
        : null,
    texto: leerLineas(elemento),
    editableEnNodos: editableEnNodos(elemento),
    convertible: convertibleEnTrazado(elemento),
    enmascarado: tieneMascara(elemento),
  };
}

function redondear(valor: number): number {
  return Math.round(valor * DECIMALES_MEDIDAS) / DECIMALES_MEDIDAS;
}

function cursorDeManija(manija: Manija): string {
  if (manija.x === 0) {
    return "ns-resize";
  }
  if (manija.y === 0) {
    return "ew-resize";
  }
  return manija.x === manija.y ? "nwse-resize" : "nesw-resize";
}

/** Nombre de la herramienta sin la ayuda entre paréntesis: «Pluma (clic: …)» → «Pluma». */
function nombreCorto(nombre: string): string {
  const parentesis: number = nombre.indexOf(" (");
  return parentesis >= 0 ? nombre.slice(0, parentesis) : nombre;
}

function BotonBarra({
  etiqueta,
  activo,
  onClick,
  children,
}: {
  etiqueta: string;
  activo?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  return (
    <button
      type="button"
      aria-label={etiqueta}
      title={etiqueta}
      aria-pressed={activo}
      onClick={onClick}
      className={`flex h-6 min-w-6 items-center justify-center gap-1 rounded px-1 ${
        activo
          ? "bg-indigo-600/10 text-indigo-700 dark:bg-indigo-400/15 dark:text-indigo-300"
          : "hover:bg-black/[.06] dark:hover:bg-white/[.08]"
      }`}
    >
      {children}
    </button>
  );
}

/**
 * Lienzo interactivo: dibuja el SVG saneado en línea (dentro de un shadow DOM) y
 * traduce los gestos del puntero en cambios del texto del documento.
 */
export function LienzoSvg({
  ref,
  texto,
  tamano,
  herramienta,
  seleccion,
  nodo,
  estiloNuevo,
  opcionesForma,
  ajuste,
  onCambiar,
  onSeleccionar,
  onNodo,
  onHerramienta,
  onEstilo,
  onMedidas,
  onAjuste,
  onCuentagotas,
  onMenuContextual,
}: LienzoSvgProps): React.JSX.Element {
  const marcoRef = useRef<HTMLDivElement>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  const anfitrionRef = useRef<HTMLDivElement>(null);
  const coordenadasRef = useRef<HTMLSpanElement>(null);
  const herramientaActiva: (typeof HERRAMIENTAS)[number] =
    HERRAMIENTAS.find((definicion: (typeof HERRAMIENTAS)[number]) => definicion.id === herramienta) ?? HERRAMIENTAS[0];
  const raizRef = useRef<Element | null>(null);
  const operacionRef = useRef<Operacion | null>(null);
  const plumaRef = useRef<EstadoPluma>({ nodos: [], cursor: null, temporal: null });
  const estiloEmitidoRef = useRef<string>("");
  const medidasEmitidasRef = useRef<string>("");
  const [espacio, setEspacio] = useState<Tamano>({ ancho: 0, alto: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [geometria, setGeometria] = useState<Geometria>(GEOMETRIA_VACIA);
  const [ayudas, setAyudas] = useState<Ayudas>(SIN_AYUDAS);

  /** Elemento principal (el último elegido): de él salen el estilo y los nodos. */
  const principal: string | null = seleccion.at(-1) ?? null;
  const unica: string | null = seleccion.length === 1 ? seleccion[0] : null;
  const claveSeleccion: string = seleccion.join("|");

  const escalaAjuste: number =
    espacio.ancho > 0
      ? Math.max(
          0.01,
          Math.min((espacio.ancho - 2 * MARGEN_LIENZO) / tamano.ancho, (espacio.alto - 2 * MARGEN_LIENZO) / tamano.alto),
        )
      : 0;
  const anchoVista: number = Math.max(1, Math.round(tamano.ancho * escalaAjuste * zoom));
  const altoVista: number = Math.max(1, Math.round(tamano.alto * escalaAjuste * zoom));

  useEffect(() => {
    const marco: HTMLDivElement | null = marcoRef.current;
    if (!marco) {
      return;
    }
    const observador: ResizeObserver = new ResizeObserver((): void => {
      setEspacio({ ancho: marco.clientWidth, alto: marco.clientHeight });
    });
    observador.observe(marco);
    // Ctrl + rueda (o el gesto de pellizcar del panel táctil) acerca y aleja.
    const alRodar = (evento: WheelEvent): void => {
      if (!evento.ctrlKey && !evento.metaKey) {
        return;
      }
      evento.preventDefault();
      const factor: number = Math.exp(-evento.deltaY * SENSIBILIDAD_RUEDA);
      setZoom((actual: number): number => Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, actual * factor)));
    };
    marco.addEventListener("wheel", alRodar, { passive: false });
    return (): void => {
      observador.disconnect();
      marco.removeEventListener("wheel", alRodar);
    };
  }, []);

  useImperativeHandle(
    ref,
    (): LienzoApi => ({
      medir: (rutas: readonly string[]): GeometriaElemento[] => {
        const raiz: Element | null = raizRef.current;
        if (!raiz) {
          return [];
        }
        return rutas.flatMap((ruta: string): GeometriaElemento[] => {
          const elemento: Element | null = elementoVivo(raiz, ruta);
          const padre: Matriz | null = matrizPantalla(elemento?.parentElement ?? null);
          const caja: Rect | null = elemento ? cajaPantalla(elemento) : null;
          return elemento && padre && caja ? [{ ruta, caja, padre }] : [];
        });
      },
      documento: (): Matriz | null => matrizPantalla(raizRef.current),
      cajaDocumento: (): Rect | null => (raizRef.current ? cajaPantalla(raizRef.current) : null),
    }),
    [],
  );

  /** Pasa de coordenadas de la ventana a las del dibujo en pantalla (el capa de ayudas). */
  const aLocal = useCallback((): ((punto: Punto) => Punto) => {
    const base: DOMRect | undefined = contenidoRef.current?.getBoundingClientRect();
    return (punto: Punto): Punto => ({ x: punto.x - (base?.left ?? 0), y: punto.y - (base?.top ?? 0) });
  }, []);

  /** Cuadrícula en pantalla (coordenadas de la ventana), o `null` si está apagada. */
  const rejillaPantalla = useCallback((): Rejilla | null => {
    const pantallaRaiz: Matriz | null = matrizPantalla(raizRef.current);
    if (!ajuste.rejilla || !pantallaRaiz || !(ajuste.pasoRejilla > 0)) {
      return null;
    }
    return {
      origen: aplicar(pantallaRaiz, { x: 0, y: 0 }),
      paso: { x: Math.abs(pantallaRaiz.a) * ajuste.pasoRejilla, y: Math.abs(pantallaRaiz.d) * ajuste.pasoRejilla },
    };
  }, [ajuste.rejilla, ajuste.pasoRejilla]);

  /** Recalcula manijas, contornos y nodos a partir de lo que hay dibujado ahora mismo. */
  const medir = useCallback((): void => {
    const raiz: Element | null = raizRef.current;
    const contenido: HTMLDivElement | null = contenidoRef.current;
    if (!raiz || !contenido) {
      setGeometria(GEOMETRIA_VACIA);
      return;
    }
    const local: (punto: Punto) => Punto = aLocal();
    const rutas: string[] = claveSeleccion === "" ? [] : claveSeleccion.split("|");
    let marco: MarcoSeleccion | null = null;
    let contornos: Punto[][] = [];
    let nodos: NodoVisible[] = [];
    const elementos: Element[] = rutas
      .map((ruta: string) => elementoVivo(raiz, ruta))
      .filter((elemento: Element | null): elemento is Element => elemento !== null);
    const marcoDe = (caja: Rect, enContenido: (punto: Punto) => Punto): MarcoSeleccion => {
      const arriba: Punto = enContenido(puntoDeManija(caja, { x: 0, y: -1 }));
      const abajo: Punto = enContenido(puntoDeManija(caja, { x: 0, y: 1 }));
      const largo: number = distancia(arriba, abajo);
      const direccion: Punto =
        largo > 0.001 ? { x: (arriba.x - abajo.x) / largo, y: (arriba.y - abajo.y) / largo } : { x: 0, y: -1 };
      return {
        esquinas: esquinasDe(caja).map(enContenido),
        manijas: MANIJAS.map((manija: Manija) => ({ manija, punto: enContenido(puntoDeManija(caja, manija)) })),
        baseGiro: arriba,
        giro: { x: arriba.x + direccion.x * SEPARACION_GIRO, y: arriba.y + direccion.y * SEPARACION_GIRO },
      };
    };
    if (elementos.length === 1) {
      const elemento: Element = elementos[0];
      const pantalla: Matriz | null = matrizPantalla(elemento);
      const caja: Rect | null = cajaDe(elemento);
      if (pantalla && caja) {
        const enContenido = (punto: Punto): Punto => local(aplicar(pantalla, punto));
        if (herramienta === "nodos" && editableEnNodos(elemento)) {
          nodos = nodosDeTrazado(leerGeometria(elemento) ?? [], nodo?.indice ?? null).map(
            (visible: NodoVisible): NodoVisible => ({
              ...visible,
              punto: enContenido(visible.punto),
              anclas: visible.anclas.map(enContenido),
            }),
          );
        } else if (herramienta === "seleccionar") {
          marco = marcoDe(caja, enContenido);
        }
      }
    } else if (elementos.length > 1 && herramienta === "seleccionar") {
      contornos = elementos.flatMap((elemento: Element): Punto[][] => {
        const pantalla: Matriz | null = matrizPantalla(elemento);
        const caja: Rect | null = cajaDe(elemento);
        return pantalla && caja ? [esquinasDe(caja).map((punto: Punto) => local(aplicar(pantalla, punto)))] : [];
      });
      const union: Rect | null = unirCajas(
        elementos.map(cajaPantalla).filter((caja: Rect | null): caja is Rect => caja !== null),
      );
      if (union) {
        marco = marcoDe(union, local);
      }
    }
    const pantallaRaiz: Matriz | null = matrizPantalla(raiz);
    const mesas: MesaVisible[] = pantallaRaiz
      ? leerMesas(raiz).map(
          (mesa: Mesa): MesaVisible => ({
            nombre: mesa.nombre,
            esquinas: esquinasDe(mesa).map((punto: Punto) => local(aplicar(pantallaRaiz, punto))),
          }),
        )
      : [];
    const pluma: Punto[] = pantallaRaiz
      ? plumaRef.current.nodos.map((nodoPluma: NodoPluma) => local(aplicar(pantallaRaiz, nodoPluma.punto)))
      : [];
    const enPantalla: Rejilla | null = rejillaPantalla();
    const rejilla: RejillaVisible | null =
      enPantalla && enPantalla.paso.x >= PASO_MINIMO_REJILLA && enPantalla.paso.y >= PASO_MINIMO_REJILLA
        ? { origen: local(enPantalla.origen), paso: enPantalla.paso }
        : null;
    setGeometria({ marco, mesas, contornos, nodos, seleccionado: nodo?.indice ?? null, pluma, rejilla });
  }, [claveSeleccion, nodo, herramienta, aLocal, rejillaPantalla]);

  /** Vuelve a dibujar el SVG cuando cambia el texto o el tamaño de la vista. */
  useLayoutEffect(() => {
    const anfitrion: HTMLDivElement | null = anfitrionRef.current;
    if (!anfitrion) {
      return;
    }
    const sombra: ShadowRoot = anfitrion.shadowRoot ?? anfitrion.attachShadow({ mode: "open" });
    try {
      const { raiz } = prepararVista(texto);
      raiz.setAttribute("width", String(anchoVista));
      raiz.setAttribute("height", String(altoVista));
      const estilo: HTMLStyleElement = document.createElement("style");
      estilo.textContent = CSS_SOMBRA;
      const viva: Element = document.importNode(raiz, true);
      // Un `style="width:1em;height:1em"` en la raíz (iconos de librerías) ganaría a los atributos.
      if (viva instanceof SVGSVGElement) {
        viva.style.setProperty("width", `${anchoVista}px`, "important");
        viva.style.setProperty("height", `${altoVista}px`, "important");
        viva.style.removeProperty("vertical-align");
      }
      sombra.replaceChildren(estilo, viva);
      registrarFuentesEnPagina(viva);
      raizRef.current = viva as Element;
    } catch {
      sombra.replaceChildren();
      raizRef.current = null;
    }
    const pluma: EstadoPluma = plumaRef.current;
    if (pluma.temporal && raizRef.current) {
      raizRef.current.appendChild(pluma.temporal);
    }
  }, [texto, anchoVista, altoVista]);

  useLayoutEffect(() => {
    medir();
  }, [medir, texto, anchoVista, altoVista]);

  /** Informa del estilo del principal y de las medidas de la selección (solo si cambian). */
  useLayoutEffect(() => {
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && principal !== null ? elementoVivo(raiz, principal) : null;
    const estilo: EstiloSeleccion | null = elemento ? estiloDe(elemento) : null;
    const claveEstilo: string = JSON.stringify(estilo);
    if (claveEstilo !== estiloEmitidoRef.current) {
      estiloEmitidoRef.current = claveEstilo;
      onEstilo(estilo);
    }
    let medidas: Medidas | null = null;
    const pantallaRaiz: Matriz | null = matrizPantalla(raiz);
    if (raiz && pantallaRaiz && claveSeleccion !== "") {
      const elementos: Element[] = claveSeleccion
        .split("|")
        .map((ruta: string) => elementoVivo(raiz, ruta))
        .filter((vivo: Element | null): vivo is Element => vivo !== null);
      const union: Rect | null = unirCajas(
        elementos.map(cajaPantalla).filter((caja: Rect | null): caja is Rect => caja !== null),
      );
      if (union) {
        const caja: Rect = cajaEnSistema(union, invertir(pantallaRaiz));
        const pantalla: Matriz | null = elementos.length === 1 ? matrizPantalla(elementos[0]) : null;
        medidas = {
          x: redondear(caja.x),
          y: redondear(caja.y),
          ancho: redondear(caja.ancho),
          alto: redondear(caja.alto),
          giro: pantalla ? redondear(giroDeMatriz(multiplicar(invertir(pantallaRaiz), pantalla))) : 0,
        };
      }
    }
    const claveMedidas: string = JSON.stringify(medidas);
    if (claveMedidas !== medidasEmitidasRef.current) {
      medidasEmitidasRef.current = claveMedidas;
      onMedidas(medidas);
    }
  }, [texto, principal, claveSeleccion, onEstilo, onMedidas, anchoVista]);

  const rutaBajoPuntero = (punto: Punto): string | null => {
    const raiz: Element | null = raizRef.current;
    const sombra: ShadowRoot | null | undefined = anfitrionRef.current?.shadowRoot;
    if (!raiz || !sombra) {
      return null;
    }
    for (const encontrado of sombra.elementsFromPoint(punto.x, punto.y)) {
      if (encontrado === raiz || !raiz.contains(encontrado)) {
        continue;
      }
      // Un clic en un <tspan> selecciona su <text>.
      const objetivo: Element = encontrado.closest("text") ?? encontrado;
      if (estaBloqueado(objetivo)) {
        continue;
      }
      const ruta: string | null = objetivo.getAttribute(ATRIBUTO_RUTA);
      if (ruta) {
        return ruta;
      }
    }
    return null;
  };

  /**
   * Bordes y centros de los objetos visibles (y del dibujo) más los nodos de los trazados,
   * sin contar `excluidos` ni lo que los contiene o está dentro de ellos.
   */
  const crearAjustador = (excluidos: readonly Element[], conNodos: boolean): Ajustador | null => {
    const raiz: Element | null = raizRef.current;
    const rejilla: Rejilla | null = rejillaPantalla();
    if (!raiz || (!ajuste.guias && !rejilla)) {
      return null;
    }
    const destinos: DestinosAjuste = { xs: [], ys: [] };
    const anadir = (lineas: DestinosAjuste): void => {
      destinos.xs.push(...lineas.xs);
      destinos.ys.push(...lineas.ys);
    };
    if (ajuste.guias) {
      const lienzo: Rect | null = cajaPantalla(raiz);
      if (lienzo) {
        anadir(lineasDeCaja(lienzo));
      }
      let restantes: number = MAXIMO_DESTINOS;
      for (const elemento of Array.from(raiz.querySelectorAll(`[${ATRIBUTO_RUTA}]`))) {
        if (restantes <= 0) {
          break;
        }
        const relacionado: boolean = excluidos.some(
          (excluido: Element) => excluido === elemento || excluido.contains(elemento) || elemento.contains(excluido),
        );
        if (relacionado || !esGrafico(elemento) || elemento.closest(SELECTOR_DEFINICIONES)) {
          continue;
        }
        const caja: Rect | null = cajaPantalla(elemento);
        if (!caja) {
          continue;
        }
        anadir(lineasDeCaja(caja));
        restantes -= 1;
        const pantalla: Matriz | null = conNodos && editableEnNodos(elemento) ? matrizPantalla(elemento) : null;
        if (pantalla) {
          for (const visible of nodosDeTrazado(leerGeometria(elemento) ?? [], null)) {
            const punto: Punto = aplicar(pantalla, visible.punto);
            destinos.xs.push(punto.x);
            destinos.ys.push(punto.y);
            restantes -= 1;
          }
        }
      }
    }
    return { destinos, rejilla };
  };

  /** Muestra las guías del ajuste (vienen en coordenadas de la ventana). */
  const mostrarGuias = (guias: Guias): void => {
    const local: (punto: Punto) => Punto = aLocal();
    const enLocal: Punto = local({ x: guias.x ?? 0, y: guias.y ?? 0 });
    setAyudas({ guias: { x: guias.x === null ? null : enLocal.x, y: guias.y === null ? null : enLocal.y }, recuadro: null });
  };

  /** Crea el elemento y lo selecciona; salvo `seguir`, vuelve a la herramienta de selección. */
  const crear = (etiqueta: string, atributos: Record<string, string>, contenido?: string, seguir: boolean = false): void => {
    const { texto: nuevo, resultado } = modificarSvg(texto, (raiz: Element): string =>
      crearElemento(raiz, etiqueta, atributos, contenido),
    );
    onCambiar(nuevo);
    onSeleccionar([resultado]);
    if (!seguir) {
      onHerramienta("seleccionar");
    }
  };

  /** Tamaño del dibujo en unidades de usuario (las del viewBox). */
  const tamanoUsuario = (): Tamano => {
    const raiz: Element | null = raizRef.current;
    const caja: DOMRect | undefined = raiz instanceof SVGSVGElement ? raiz.viewBox.baseVal : undefined;
    return caja && caja.width > 0 && caja.height > 0 ? { ancho: caja.width, alto: caja.height } : tamano;
  };

  const actualizarPluma = (): void => {
    const raiz: Element | null = raizRef.current;
    const pluma: EstadoPluma = plumaRef.current;
    if (!raiz) {
      return;
    }
    if (pluma.nodos.length === 0) {
      pluma.temporal?.remove();
      pluma.temporal = null;
    } else {
      if (!pluma.temporal) {
        const temporal: Element = document.createElementNS(ESPACIO_SVG, "path");
        Object.entries(atributosDeEstilo(estiloNuevo, "linea")).forEach(([nombre, valor]: [string, string]) =>
          temporal.setAttribute(nombre, valor),
        );
        pluma.temporal = temporal;
      }
      if (!pluma.temporal.isConnected) {
        raiz.appendChild(pluma.temporal);
      }
      const nodos: NodoPluma[] = pluma.cursor ? [...pluma.nodos, { punto: pluma.cursor, salida: null }] : pluma.nodos;
      pluma.temporal.setAttribute("d", formatearTrazado(trazadoDePluma(nodos, false)));
    }
    medir();
  };

  const cancelarPluma = (): void => {
    plumaRef.current.nodos = [];
    plumaRef.current.cursor = null;
    actualizarPluma();
  };

  const terminarPluma = (cerrado: boolean): void => {
    let nodos: NodoPluma[] = plumaRef.current.nodos;
    const pantallaRaiz: Matriz | null = matrizPantalla(raizRef.current);
    const ultimo: NodoPluma | undefined = nodos.at(-1);
    const penultimo: NodoPluma | undefined = nodos.at(-2);
    // El doble clic que termina el trazado repite el último nodo.
    if (ultimo && penultimo && pantallaRaiz) {
      const separacion: number = distancia(aplicar(pantallaRaiz, ultimo.punto), aplicar(pantallaRaiz, penultimo.punto));
      if (separacion < DISTANCIA_ARRASTRE + 1) {
        nodos = nodos.slice(0, -1);
      }
    }
    cancelarPluma();
    if (nodos.length < 2) {
      return;
    }
    crear("path", {
      d: formatearTrazado(trazadoDePluma(nodos, cerrado)),
      ...atributosDeEstilo(estiloNuevo, cerrado ? "cerrada" : "linea"),
    });
  };

  // Enter termina el trazado de la pluma y Escape lo descarta.
  const accionesPlumaRef = useRef<{ terminar: (cerrado: boolean) => void; cancelar: () => void } | null>(null);
  useEffect(() => {
    accionesPlumaRef.current = { terminar: terminarPluma, cancelar: cancelarPluma };
  });
  useEffect(() => {
    if (herramienta !== "pluma") {
      accionesPlumaRef.current?.cancelar();
      return;
    }
    const alTeclear = (evento: KeyboardEvent): void => {
      if (evento.key === "Enter") {
        accionesPlumaRef.current?.terminar(false);
      } else if (evento.key === "Escape") {
        accionesPlumaRef.current?.cancelar();
      }
    };
    window.addEventListener("keydown", alTeclear);
    return (): void => window.removeEventListener("keydown", alTeclear);
  }, [herramienta]);

  const capturar = (evento: EventoPuntero<Element>): void => {
    marcoRef.current?.setPointerCapture(evento.pointerId);
  };

  const iniciarTransformacion = (modo: OperacionTransformar["modo"], ruta: string, inicio: Punto, manija: Manija): void => {
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz ? elementoVivo(raiz, ruta) : null;
    const pantalla: Matriz | null = matrizPantalla(elemento);
    const padre: Matriz | null = matrizPantalla(elemento?.parentElement ?? null);
    const caja: Rect | null = elemento ? cajaDe(elemento) : null;
    if (!elemento || !pantalla || !padre || !caja) {
      return;
    }
    operacionRef.current = {
      tipo: "transformar",
      modo,
      ruta,
      elemento,
      inicio,
      transform: leerTransform(elemento),
      padre,
      inversa: invertir(pantalla),
      caja,
      manija,
      resultado: null,
    };
  };

  /** Empieza a mover (o a escalar o girar varios) con una transformación común en pantalla. */
  const iniciarGrupo = (modo: OperacionGrupo["modo"], rutas: readonly string[], inicio: Punto, manija: Manija): void => {
    const raiz: Element | null = raizRef.current;
    if (!raiz) {
      return;
    }
    const objetivos: Objetivo[] = rutas.flatMap((ruta: string): Objetivo[] => {
      const elemento: Element | null = elementoVivo(raiz, ruta);
      const padre: Matriz | null = matrizPantalla(elemento?.parentElement ?? null);
      return elemento && padre ? [{ ruta, elemento, transform: leerTransform(elemento), padre }] : [];
    });
    const caja: Rect | null = unirCajas(
      objetivos.map((objetivo: Objetivo) => cajaPantalla(objetivo.elemento)).filter((rect: Rect | null): rect is Rect => rect !== null),
    );
    if (objetivos.length === 0 || !caja) {
      return;
    }
    operacionRef.current = {
      tipo: "grupo",
      modo,
      objetivos,
      inicio,
      caja,
      manija,
      ajustador:
        modo === "mover"
          ? crearAjustador(
              objetivos.map((objetivo: Objetivo) => objetivo.elemento),
              true,
            )
          : null,
      resultado: null,
    };
  };

  const pulsarManija = (evento: EventoPuntero<SVGElement>, modo: "escalar" | "girar", manija: Manija): void => {
    if (seleccion.length === 0 || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    capturar(evento);
    const inicio: Punto = { x: evento.clientX, y: evento.clientY };
    if (unica !== null) {
      iniciarTransformacion(modo, unica, inicio, manija);
    } else {
      iniciarGrupo(modo, seleccion, inicio, manija);
    }
  };

  const pulsarNodo = (evento: EventoPuntero<SVGElement>, ref: RefNodo): void => {
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && unica !== null ? elementoVivo(raiz, unica) : null;
    const pantalla: Matriz | null = matrizPantalla(elemento);
    const comandos: Comando[] | null = elemento ? leerGeometria(elemento) : null;
    if (unica === null || !elemento || !pantalla || !comandos || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    capturar(evento);
    if (ref.parte === "punto") {
      onNodo(ref);
    }
    operacionRef.current = {
      tipo: "nodo",
      ruta: unica,
      elemento,
      comandos,
      ref,
      inversa: invertir(pantalla),
      ajustador: crearAjustador([elemento], true),
      resultado: null,
    };
  };

  const pulsarPluma = (punto: Punto, pantallaRaiz: Matriz): void => {
    const pluma: EstadoPluma = plumaRef.current;
    const primero: NodoPluma | undefined = pluma.nodos[0];
    if (primero && pluma.nodos.length >= 2 && distancia(aplicar(pantallaRaiz, primero.punto), punto) <= RADIO_CIERRE_PLUMA) {
      terminarPluma(true);
      return;
    }
    const inversa: Matriz = invertir(pantallaRaiz);
    pluma.nodos.push({ punto: aplicar(inversa, punto), salida: null });
    pluma.cursor = null;
    operacionRef.current = { tipo: "pluma", inicio: punto, inversa };
    actualizarPluma();
  };

  /** Ajusta el punto si hay ajustador y no se pulsa Alt (que lo desactiva al momento). */
  const ajustado = (punto: Punto, ajustador: Ajustador | null, sinAjuste: boolean): Punto => {
    if (!ajustador || sinAjuste) {
      setAyudas(SIN_AYUDAS);
      return punto;
    }
    const resultado = ajustarPunto(punto, ajustador.destinos, ajustador.rejilla);
    mostrarGuias(resultado.guias);
    return resultado.punto;
  };

  const pulsarSeleccionar = (evento: EventoPuntero<HTMLDivElement>, punto: Punto): void => {
    const profunda: string | null = rutaBajoPuntero(punto);
    if (profunda === null) {
      operacionRef.current = { tipo: "recuadro", inicio: punto, aditivo: evento.shiftKey, previa: seleccion, arrastrado: false };
      return;
    }
    const ruta: string = evento.ctrlKey || evento.metaKey ? profunda : rutaAlPulsar(profunda, principal);
    let nueva: readonly string[];
    if (evento.shiftKey) {
      nueva = alternarEnSeleccion(seleccion, ruta);
      onSeleccionar([...nueva]);
      if (!nueva.includes(ruta)) {
        return;
      }
    } else if (seleccion.includes(ruta)) {
      // Pulsar uno de los ya elegidos permite arrastrar todos juntos.
      nueva = seleccion;
    } else {
      nueva = [ruta];
      onSeleccionar([ruta]);
    }
    iniciarGrupo("mover", nueva, punto, MANIJAS[0]);
  };

  /** Clic derecho: si lo de debajo no está elegido, pasa a ser la selección; luego se abre el menú. */
  const alMenuContextual = (evento: EventoRaton<HTMLDivElement>): void => {
    evento.preventDefault();
    if (operacionRef.current) {
      return;
    }
    if (herramienta === "seleccionar" || herramienta === "nodos") {
      const profunda: string | null = rutaBajoPuntero({ x: evento.clientX, y: evento.clientY });
      if (profunda !== null) {
        const ruta: string = herramienta === "nodos" ? profunda : rutaAlPulsar(profunda, principal);
        if (!seleccion.includes(ruta)) {
          onSeleccionar([ruta]);
        }
      }
    }
    onMenuContextual(evento.clientX, evento.clientY);
  };

  const alPulsar = (evento: EventoPuntero<HTMLDivElement>): void => {
    const raiz: Element | null = raizRef.current;
    const pantallaRaiz: Matriz | null = matrizPantalla(raiz);
    if (evento.button !== 0 || !raiz || !pantallaRaiz) {
      return;
    }
    const punto: Punto = { x: evento.clientX, y: evento.clientY };
    capturar(evento);
    switch (herramienta) {
      case "seleccionar":
        pulsarSeleccionar(evento, punto);
        return;
      case "nodos": {
        const profunda: string | null = rutaBajoPuntero(punto);
        if (profunda === null && nodo === null) {
          onSeleccionar([]);
        } else if (profunda !== null && profunda !== unica) {
          onSeleccionar([profunda]);
        }
        onNodo(null);
        return;
      }
      case "texto": {
        const posicion: Punto = aplicar(invertir(pantallaRaiz), ajustado(punto, crearAjustador([], true), evento.altKey));
        setAyudas(SIN_AYUDAS);
        crear(
          "text",
          {
            x: posicion.x.toFixed(2).replace(/\.?0+$/, ""),
            y: posicion.y.toFixed(2).replace(/\.?0+$/, ""),
            "font-size": String(tamanoFuenteInicial(tamanoUsuario())),
            "font-family": "sans-serif",
            ...atributosDeEstilo(estiloNuevo, "texto"),
          },
          "Texto",
        );
        return;
      }
      case "pluma":
        pulsarPluma(punto, pantallaRaiz);
        return;
      case "lapiz": {
        const inversa: Matriz = invertir(pantallaRaiz);
        const elemento: Element = document.createElementNS(ESPACIO_SVG, "path");
        Object.entries(atributosDeEstilo(estiloNuevo, "linea")).forEach(([nombre, valor]: [string, string]) =>
          elemento.setAttribute(nombre, valor),
        );
        raiz.appendChild(elemento);
        operacionRef.current = {
          tipo: "lapiz",
          elemento,
          puntos: [aplicar(inversa, punto)],
          inicio: punto,
          ultimo: punto,
          inversa,
          pantalla: pantallaRaiz,
        };
        return;
      }
      case "cuentagotas": {
        const origen: string | null = rutaBajoPuntero(punto);
        const vivo: Element | null = origen === null ? null : elementoVivo(raiz, origen);
        if (vivo) {
          const calculado: CSSStyleDeclaration = getComputedStyle(vivo);
          const esTexto: boolean = vivo.localName === "text";
          onCuentagotas(
            estiloParaCopiar((propiedad: string): string => calculado.getPropertyValue(propiedad), esTexto),
            esTexto,
          );
        }
        return;
      }
      default: {
        const forma: FormaDibujable = herramienta;
        const ajustador: Ajustador | null = crearAjustador([], true);
        const origen: Punto = ajustado(punto, ajustador, evento.altKey);
        const elemento: Element = document.createElementNS(ESPACIO_SVG, ETIQUETA_FORMA[forma]);
        Object.entries(atributosDeEstilo(estiloNuevo, forma === "linea" ? "linea" : "cerrada")).forEach(
          ([nombre, valor]: [string, string]) => elemento.setAttribute(nombre, valor),
        );
        raiz.appendChild(elemento);
        const inversa: Matriz = invertir(pantallaRaiz);
        operacionRef.current = {
          tipo: "forma",
          forma,
          elemento,
          origen: aplicar(inversa, origen),
          inicio: punto,
          inversa,
          ajustador,
          atributos: null,
        };
      }
    }
  };

  /** Aplica la transformación en pantalla `matriz` a todos los objetivos (solo en el dibujo). */
  const aplicarGrupo = (operacion: OperacionGrupo, matriz: Matriz): void => {
    operacion.resultado = matriz;
    for (const objetivo of operacion.objetivos) {
      fijarTransform(objetivo.elemento, matrizEnPadre(objetivo.padre, matriz, objetivo.transform));
    }
    medir();
  };

  const moverGrupo = (operacion: OperacionGrupo, evento: EventoPuntero<HTMLDivElement>, punto: Punto): void => {
    if (operacion.modo === "escalar") {
      aplicarGrupo(operacion, escalarTransform(IDENTIDAD, operacion.caja, operacion.manija, punto, evento.shiftKey));
      return;
    }
    if (operacion.modo === "girar") {
      aplicarGrupo(operacion, girarTransform(IDENTIDAD, IDENTIDAD, operacion.caja, operacion.inicio, punto, evento.shiftKey));
      return;
    }
    let delta: Punto = { x: punto.x - operacion.inicio.x, y: punto.y - operacion.inicio.y };
    if (operacion.resultado === null && Math.hypot(delta.x, delta.y) < DISTANCIA_ARRASTRE) {
      return;
    }
    // Con Mayús solo en horizontal o en vertical.
    if (evento.shiftKey) {
      delta = Math.abs(delta.x) >= Math.abs(delta.y) ? { x: delta.x, y: 0 } : { x: 0, y: delta.y };
    }
    if (operacion.ajustador && !evento.altKey) {
      const resultado = ajustarCaja(operacion.caja, delta, operacion.ajustador.destinos, operacion.ajustador.rejilla);
      // Con Mayús, el eje bloqueado no se ajusta.
      delta = evento.shiftKey
        ? { x: delta.x === 0 ? 0 : resultado.delta.x, y: delta.y === 0 ? 0 : resultado.delta.y }
        : resultado.delta;
      mostrarGuias(resultado.guias);
    } else {
      setAyudas(SIN_AYUDAS);
    }
    aplicarGrupo(operacion, traslacion(delta.x, delta.y));
  };

  const moverRecuadro = (operacion: OperacionRecuadro, punto: Punto): void => {
    if (!operacion.arrastrado && distancia(punto, operacion.inicio) < DISTANCIA_ARRASTRE) {
      return;
    }
    operacion.arrastrado = true;
    const local: (punto: Punto) => Punto = aLocal();
    const a: Punto = local(operacion.inicio);
    const b: Punto = local(punto);
    setAyudas({
      guias: SIN_GUIAS,
      recuadro: { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), ancho: Math.abs(b.x - a.x), alto: Math.abs(b.y - a.y) },
    });
  };

  const alMover = (evento: EventoPuntero<HTMLDivElement>): void => {
    const punto: Punto = { x: evento.clientX, y: evento.clientY };
    const pantallaRaiz: Matriz | null = matrizPantalla(raizRef.current);
    if (pantallaRaiz && coordenadasRef.current) {
      const usuario: Punto = aplicar(invertir(pantallaRaiz), punto);
      coordenadasRef.current.textContent = `X ${Math.round(usuario.x)}  Y ${Math.round(usuario.y)}`;
    }
    const operacion: Operacion | null = operacionRef.current;
    if (!operacion) {
      if (herramienta === "pluma" && plumaRef.current.nodos.length > 0 && pantallaRaiz) {
        plumaRef.current.cursor = aplicar(invertir(pantallaRaiz), punto);
        actualizarPluma();
      }
      return;
    }
    switch (operacion.tipo) {
      case "transformar": {
        if (operacion.modo === "escalar") {
          operacion.resultado = escalarTransform(
            operacion.transform,
            operacion.caja,
            operacion.manija,
            aplicar(operacion.inversa, punto),
            evento.shiftKey,
          );
        } else {
          operacion.resultado = girarTransform(
            operacion.transform,
            operacion.padre,
            operacion.caja,
            operacion.inicio,
            punto,
            evento.shiftKey,
          );
        }
        fijarTransform(operacion.elemento, operacion.resultado);
        medir();
        return;
      }
      case "grupo":
        moverGrupo(operacion, evento, punto);
        return;
      case "recuadro":
        moverRecuadro(operacion, punto);
        return;
      case "nodo": {
        const destino: Punto = ajustado(punto, operacion.ajustador, evento.altKey);
        operacion.resultado = moverNodo(operacion.comandos, operacion.ref, aplicar(operacion.inversa, destino));
        escribirGeometria(operacion.elemento, operacion.resultado);
        medir();
        return;
      }
      case "forma": {
        const destino: Punto = ajustado(punto, operacion.ajustador, evento.altKey);
        const atributos: Record<string, string> = atributosDeForma(
          operacion.forma,
          operacion.origen,
          aplicar(operacion.inversa, destino),
          evento.shiftKey,
          opcionesForma,
        );
        operacion.atributos = atributos;
        Object.entries(atributos).forEach(([nombre, valor]: [string, string]) => operacion.elemento.setAttribute(nombre, valor));
        return;
      }
      case "lapiz": {
        if (distancia(punto, operacion.ultimo) < PASO_LAPIZ_PX) {
          return;
        }
        operacion.ultimo = punto;
        operacion.puntos.push(aplicar(operacion.inversa, punto));
        operacion.elemento.setAttribute(
          "d",
          operacion.puntos.map((p: Punto, indice: number) => `${indice === 0 ? "M" : "L"}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join(""),
        );
        return;
      }
      default: {
        const ultimo: NodoPluma | undefined = plumaRef.current.nodos.at(-1);
        if (ultimo && distancia(punto, operacion.inicio) >= DISTANCIA_ARRASTRE) {
          ultimo.salida = aplicar(operacion.inversa, punto);
          actualizarPluma();
        }
      }
    }
  };

  /** Elementos que toca el recuadro, al nivel de la selección actual (o de primer nivel). */
  const tocadosPorRecuadro = (recuadro: Rect): string[] => {
    const raiz: Element | null = raizRef.current;
    const contexto: string = principal === null ? RUTA_RAIZ : (rutaPadre(principal) ?? RUTA_RAIZ);
    const padre: Element | null = raiz ? elementoVivo(raiz, contexto) : null;
    if (!padre) {
      return [];
    }
    return Array.from(padre.children).flatMap((hijo: Element): string[] => {
      const ruta: string | null = hijo.getAttribute(ATRIBUTO_RUTA);
      const caja: Rect | null = esGrafico(hijo) && !estaBloqueado(hijo) ? cajaPantalla(hijo) : null;
      return ruta && caja && seCruzan(caja, recuadro) ? [ruta] : [];
    });
  };

  const alSoltar = (evento: EventoPuntero<HTMLDivElement>): void => {
    const operacion: Operacion | null = operacionRef.current;
    operacionRef.current = null;
    setAyudas(SIN_AYUDAS);
    if (marcoRef.current?.hasPointerCapture(evento.pointerId)) {
      marcoRef.current.releasePointerCapture(evento.pointerId);
    }
    if (!operacion) {
      return;
    }
    switch (operacion.tipo) {
      case "transformar": {
        const resultado: Matriz | null = operacion.resultado;
        if (resultado) {
          onCambiar(modificarElemento(texto, operacion.ruta, (elemento: Element): void => fijarTransform(elemento, resultado)));
        }
        return;
      }
      case "grupo": {
        const resultado: Matriz | null = operacion.resultado;
        if (resultado) {
          onCambiar(
            modificarSvg(texto, (raiz: Element): void => {
              for (const objetivo of operacion.objetivos) {
                const elemento: Element | null = elementoEnRuta(raiz, objetivo.ruta);
                if (elemento) {
                  fijarTransform(elemento, matrizEnPadre(objetivo.padre, resultado, objetivo.transform));
                }
              }
            }).texto,
          );
        }
        return;
      }
      case "recuadro": {
        if (operacion.arrastrado) {
          const fin: Punto = { x: evento.clientX, y: evento.clientY };
          const recuadro: Rect = {
            x: Math.min(operacion.inicio.x, fin.x),
            y: Math.min(operacion.inicio.y, fin.y),
            ancho: Math.abs(fin.x - operacion.inicio.x),
            alto: Math.abs(fin.y - operacion.inicio.y),
          };
          const tocados: string[] = tocadosPorRecuadro(recuadro);
          onSeleccionar(operacion.aditivo ? normalizarSeleccion([...operacion.previa, ...tocados]) : tocados);
        } else if (!operacion.aditivo) {
          onSeleccionar([]);
        }
        return;
      }
      case "nodo": {
        const resultado: Comando[] | null = operacion.resultado;
        if (resultado) {
          onCambiar(modificarElemento(texto, operacion.ruta, (elemento: Element): void => escribirGeometria(elemento, resultado)));
        }
        return;
      }
      case "forma": {
        operacion.elemento.remove();
        const arrastrado: boolean = distancia({ x: evento.clientX, y: evento.clientY }, operacion.inicio) >= DISTANCIA_ARRASTRE;
        if (operacion.atributos && arrastrado) {
          crear(ETIQUETA_FORMA[operacion.forma], {
            ...operacion.atributos,
            ...atributosDeEstilo(estiloNuevo, operacion.forma === "linea" ? "linea" : "cerrada"),
          });
        }
        return;
      }
      case "lapiz": {
        operacion.elemento.remove();
        const { puntos, pantalla, inversa } = operacion;
        const primero: Punto | undefined = puntos[0];
        const ultimo: Punto | undefined = puntos.at(-1);
        if (!primero || !ultimo || puntos.length < 2) {
          return;
        }
        // Vuelve cerca de donde empezó (en pantalla) y no es un simple garabato corto: se cierra.
        const cerrado: boolean =
          puntos.length > 3 && distancia(aplicar(pantalla, primero), aplicar(pantalla, ultimo)) <= RADIO_CIERRE_PLUMA;
        const tolerancia: number = TOLERANCIA_LAPIZ_PX * Math.hypot(inversa.a, inversa.b);
        crear(
          "path",
          {
            d: formatearTrazado(trazadoDeLapiz(puntos, tolerancia, cerrado)),
            ...atributosDeEstilo(estiloNuevo, cerrado ? "cerrada" : "linea"),
          },
          undefined,
          true,
        );
        return;
      }
      default:
        return;
    }
  };

  /** Si el sistema cancela el gesto se deshace lo que se había movido en pantalla. */
  const alCancelar = (): void => {
    const operacion: Operacion | null = operacionRef.current;
    operacionRef.current = null;
    setAyudas(SIN_AYUDAS);
    if (operacion?.tipo === "transformar") {
      fijarTransform(operacion.elemento, operacion.transform);
    } else if (operacion?.tipo === "grupo") {
      operacion.objetivos.forEach((objetivo: Objetivo) => fijarTransform(objetivo.elemento, objetivo.transform));
    } else if (operacion?.tipo === "nodo") {
      escribirGeometria(operacion.elemento, operacion.comandos);
    } else if (operacion?.tipo === "forma" || operacion?.tipo === "lapiz") {
      operacion.elemento.remove();
    }
    medir();
  };

  const alDobleClic = (evento: EventoRaton<HTMLDivElement>): void => {
    if (herramienta === "pluma") {
      terminarPluma(false);
      return;
    }
    if (herramienta !== "seleccionar") {
      return;
    }
    const profunda: string | null = rutaBajoPuntero({ x: evento.clientX, y: evento.clientY });
    if (profunda === null) {
      return;
    }
    const dentro: string | null = rutaAlEntrar(profunda, unica);
    if (dentro !== null) {
      onSeleccionar([dentro]);
      return;
    }
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && unica !== null ? elementoVivo(raiz, unica) : null;
    if (elemento && (editableEnNodos(elemento) || convertibleEnTrazado(elemento))) {
      onHerramienta("nodos");
    }
  };

  const cambiarZoom = (factor: number | null): void => {
    setZoom((actual: number): number =>
      factor === null ? 1 : Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, actual * factor)),
    );
  };

  const { marco, mesas, contornos, nodos, pluma, rejilla } = geometria;
  const { guias, recuadro } = ayudas;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div
        ref={marcoRef}
        onPointerDown={alPulsar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alCancelar}
        onPointerLeave={(): void => {
          if (coordenadasRef.current) {
            coordenadasRef.current.textContent = "";
          }
        }}
        onDoubleClick={alDobleClic}
        onContextMenu={alMenuContextual}
        className="lienzo-fondo min-h-0 flex-1 touch-none select-none overflow-auto"
        style={{ cursor: cursorDeHerramienta(herramienta) }}
      >
        <div
          className="flex items-center justify-center"
          style={{ minWidth: "100%", minHeight: "100%", width: "max-content", padding: MARGEN_LIENZO }}
        >
          <div
            ref={contenidoRef}
            className="relative shrink-0 shadow-[0_1px_3px_rgba(0,0,0,.12),0_8px_24px_rgba(0,0,0,.08)]"
            style={{ ...FONDO_CUADROS, width: anchoVista, height: altoVista }}
          >
            <div ref={anfitrionRef} className="absolute inset-0" />
            <svg
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={anchoVista}
              height={altoVista}
              aria-hidden="true"
            >
              {rejilla && (
                <>
                  <defs>
                    <pattern
                      id="rejilla-lienzo"
                      patternUnits="userSpaceOnUse"
                      x={rejilla.origen.x}
                      y={rejilla.origen.y}
                      width={rejilla.paso.x}
                      height={rejilla.paso.y}
                    >
                      <path
                        d={`M ${rejilla.paso.x} 0 L 0 0 0 ${rejilla.paso.y}`}
                        fill="none"
                        stroke="rgba(79,70,229,.18)"
                        strokeWidth={1}
                      />
                    </pattern>
                  </defs>
                  <rect width={anchoVista} height={altoVista} fill="url(#rejilla-lienzo)" />
                </>
              )}
              {mesas.map((mesa: MesaVisible, indice: number) => (
                <g key={`m${indice}`}>
                  <polygon
                    points={mesa.esquinas.map((punto: Punto) => `${punto.x},${punto.y}`).join(" ")}
                    fill="none"
                    stroke={COLOR_MESA}
                    strokeWidth={1}
                    strokeDasharray="6 4"
                  />
                  <text
                    x={mesa.esquinas[0].x}
                    y={mesa.esquinas[0].y - 5}
                    fill={COLOR_MESA}
                    fontSize={11}
                    fontWeight={600}
                    fontFamily="system-ui, sans-serif"
                  >
                    {mesa.nombre}
                  </text>
                </g>
              ))}
              {contornos.map((esquinas: Punto[], indice: number) => (
                <polygon
                  key={`c${indice}`}
                  points={esquinas.map((punto: Punto) => `${punto.x},${punto.y}`).join(" ")}
                  fill="none"
                  stroke={COLOR_GUIA}
                  strokeOpacity={0.6}
                  strokeWidth={1}
                />
              ))}
              {marco && (
                <g>
                  <polygon
                    points={marco.esquinas.map((punto: Punto) => `${punto.x},${punto.y}`).join(" ")}
                    fill="none"
                    stroke={COLOR_GUIA}
                    strokeWidth={1}
                    strokeDasharray={seleccion.length > 1 ? "4 3" : undefined}
                  />
                  <line x1={marco.baseGiro.x} y1={marco.baseGiro.y} x2={marco.giro.x} y2={marco.giro.y} stroke={COLOR_GUIA} />
                  <circle
                    cx={marco.giro.x}
                    cy={marco.giro.y}
                    r={5}
                    fill="#ffffff"
                    stroke={COLOR_GUIA}
                    className="pointer-events-auto"
                    style={{ cursor: "grab" }}
                    onPointerDown={(evento: EventoPuntero<SVGCircleElement>): void => pulsarManija(evento, "girar", MANIJAS[0])}
                  >
                    <title>Girar (Mayús: de 15 en 15°)</title>
                  </circle>
                  {marco.manijas.map(({ manija, punto }: { manija: Manija; punto: Punto }) => (
                    <rect
                      key={`${manija.x}${manija.y}`}
                      x={punto.x - LADO_MANIJA / 2}
                      y={punto.y - LADO_MANIJA / 2}
                      width={LADO_MANIJA}
                      height={LADO_MANIJA}
                      fill="#ffffff"
                      stroke={COLOR_GUIA}
                      className="pointer-events-auto"
                      style={{ cursor: cursorDeManija(manija) }}
                      onPointerDown={(evento: EventoPuntero<SVGRectElement>): void => pulsarManija(evento, "escalar", manija)}
                    />
                  ))}
                </g>
              )}
              {nodos.map((visible: NodoVisible) =>
                visible.anclas.map((ancla: Punto, indice: number) => (
                  <line
                    key={`l${visible.ref.indice}${visible.ref.parte}${indice}`}
                    x1={ancla.x}
                    y1={ancla.y}
                    x2={visible.punto.x}
                    y2={visible.punto.y}
                    stroke={COLOR_GUIA}
                    strokeDasharray="3 2"
                  />
                )),
              )}
              {nodos.map((visible: NodoVisible) => {
                const clave: string = `${visible.ref.indice}${visible.ref.parte}`;
                const alPulsarNodo = (evento: EventoPuntero<SVGElement>): void => pulsarNodo(evento, visible.ref);
                if (visible.ref.parte !== "punto") {
                  return (
                    <circle
                      key={clave}
                      cx={visible.punto.x}
                      cy={visible.punto.y}
                      r={4}
                      fill="#ffffff"
                      stroke={COLOR_GUIA}
                      className="pointer-events-auto cursor-move"
                      onPointerDown={alPulsarNodo}
                    />
                  );
                }
                const elegido: boolean = visible.ref.indice === geometria.seleccionado;
                return (
                  <rect
                    key={clave}
                    x={visible.punto.x - 4}
                    y={visible.punto.y - 4}
                    width={8}
                    height={8}
                    fill={elegido ? COLOR_GUIA : "#ffffff"}
                    stroke={COLOR_GUIA}
                    className="pointer-events-auto cursor-move"
                    onPointerDown={alPulsarNodo}
                  />
                );
              })}
              {pluma.map((punto: Punto, indice: number) => (
                <rect
                  key={`p${indice}`}
                  x={punto.x - 3.5}
                  y={punto.y - 3.5}
                  width={7}
                  height={7}
                  fill={indice === 0 ? COLOR_GUIA : "#ffffff"}
                  stroke={COLOR_GUIA}
                />
              ))}
              {guias.x !== null && (
                <line x1={guias.x} y1={-ALCANCE_GUIA} x2={guias.x} y2={altoVista + ALCANCE_GUIA} stroke={COLOR_AJUSTE} strokeWidth={1} />
              )}
              {guias.y !== null && (
                <line x1={-ALCANCE_GUIA} y1={guias.y} x2={anchoVista + ALCANCE_GUIA} y2={guias.y} stroke={COLOR_AJUSTE} strokeWidth={1} />
              )}
              {recuadro && (
                <rect
                  x={recuadro.x}
                  y={recuadro.y}
                  width={recuadro.ancho}
                  height={recuadro.alto}
                  fill="rgba(79,70,229,.08)"
                  stroke={COLOR_GUIA}
                  strokeDasharray="4 3"
                />
              )}
            </svg>
          </div>
        </div>
      </div>
      <div className="flex h-8 shrink-0 items-center gap-1 border-t border-black/[.08] bg-background px-2 text-[11px] text-zinc-600 dark:border-white/[.1] dark:text-zinc-400">
        <span className="flex items-center gap-1 pr-2 font-medium text-zinc-800 dark:text-zinc-200" title="Herramienta activa">
          <Icono nombre={herramientaActiva.icono} tamano={13} />
          {nombreCorto(herramientaActiva.nombre)}
          <kbd className="rounded border border-black/[.1] px-1 font-mono text-[10px] text-zinc-500 dark:border-white/[.15] dark:text-zinc-400">
            {herramientaActiva.tecla}
          </kbd>
        </span>
        <span ref={coordenadasRef} className="w-28 tabular-nums" />
        <span className="hidden sm:inline">
          {seleccion.length > 1 ? `${seleccion.length} seleccionados` : ""}
        </span>
        <div className="ml-auto flex items-center gap-0.5">
          <BotonBarra
            etiqueta="Guías inteligentes (Alt al arrastrar: sin ajuste)"
            activo={ajuste.guias}
            onClick={(): void => onAjuste({ ...ajuste, guias: !ajuste.guias })}
          >
            <Icono nombre="iman" tamano={14} />
          </BotonBarra>
          <BotonBarra
            etiqueta="Cuadrícula y ajuste a ella"
            activo={ajuste.rejilla}
            onClick={(): void => onAjuste({ ...ajuste, rejilla: !ajuste.rejilla })}
          >
            <Icono nombre="cuadricula" tamano={14} />
          </BotonBarra>
          {ajuste.rejilla && (
            <label className="flex items-center gap-1" title="Paso de la cuadrícula (unidades del dibujo)">
              <input
                type="number"
                min={0.1}
                step="any"
                aria-label="Paso de la cuadrícula"
                value={ajuste.pasoRejilla}
                onChange={(evento): void => {
                  const paso: number = Number(evento.target.value);
                  if (Number.isFinite(paso) && paso > 0) {
                    onAjuste({ ...ajuste, pasoRejilla: paso });
                  }
                }}
                className="h-6 w-14 rounded border border-black/[.1] bg-background px-1 tabular-nums dark:border-white/[.15]"
              />
            </label>
          )}
          <span className="mx-1 h-4 w-px bg-black/[.1] dark:bg-white/[.12]" />
          <BotonBarra etiqueta="Alejar" onClick={(): void => cambiarZoom(1 / PASO_ZOOM)}>
            <Icono nombre="menos" tamano={14} />
          </BotonBarra>
          <button
            type="button"
            title="Ajustar a la ventana"
            onClick={(): void => cambiarZoom(null)}
            className="h-6 w-12 rounded text-center tabular-nums hover:bg-black/[.06] dark:hover:bg-white/[.08]"
          >
            {Math.round(escalaAjuste * zoom * 100)} %
          </button>
          <BotonBarra etiqueta="Acercar (Ctrl + rueda)" onClick={(): void => cambiarZoom(PASO_ZOOM)}>
            <Icono nombre="mas" tamano={14} />
          </BotonBarra>
          <BotonBarra etiqueta="Ajustar a la ventana" onClick={(): void => cambiarZoom(null)}>
            <Icono nombre="ajustar" tamano={14} />
          </BotonBarra>
        </div>
      </div>
    </div>
  );
}
