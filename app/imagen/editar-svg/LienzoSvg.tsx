"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { MouseEvent as EventoRaton, PointerEvent as EventoPuntero } from "react";
import { Icono } from "../components/Iconos";
import type { Rect, Tamano } from "../lib/recorte";
import {
  ATRIBUTO_BLOQUEO,
  ATRIBUTO_RUTA,
  convertibleEnTrazado,
  crearElemento,
  editableEnNodos,
  ESPACIO_SVG,
  escribirGeometria,
  fijarTransform,
  leerGeometria,
  leerTransform,
  modificarElemento,
  modificarSvg,
  prepararVista,
  tieneTextoSimple,
} from "../lib/svgEdicion";
import { hexDeColor } from "../lib/svgEstilo";
import { atributosDeEstilo, atributosDeForma, ETIQUETA_FORMA, tamanoFuenteInicial } from "../lib/svgFormas";
import type { EstiloNuevo, FormaDibujable } from "../lib/svgFormas";
import { escalarTransform, girarTransform, MANIJAS, moverTransform, puntoDeManija } from "../lib/svgManipulacion";
import type { Manija } from "../lib/svgManipulacion";
import { aplicar, invertir } from "../lib/svgMatriz";
import type { Matriz, Punto } from "../lib/svgMatriz";
import { rutaAlEntrar, rutaAlPulsar } from "../lib/svgRutas";
import { formatearTrazado, moverNodo, nodosDeTrazado, trazadoDePluma } from "../lib/svgTrazado";
import type { Comando, NodoPluma, NodoVisible, RefNodo } from "../lib/svgTrazado";
import type { EstiloSeleccion, Herramienta } from "./tipos";

/** Margen entre el dibujo y el borde del lienzo al ajustar (px). */
const MARGEN_LIENZO: number = 24;
const ZOOM_MINIMO: number = 0.1;
const ZOOM_MAXIMO: number = 16;
const PASO_ZOOM: number = 1.25;
/** Píxeles que hay que mover el puntero para que un clic cuente como arrastre. */
const DISTANCIA_ARRASTRE: number = 3;
/** Distancia (px) al primer nodo para cerrar el trazado de la pluma. */
const RADIO_CIERRE_PLUMA: number = 8;
const SEPARACION_GIRO: number = 24;
const LADO_MANIJA: number = 8;
const COLOR_GUIA: string = "#4f46e5";

/** Estilos dentro del shadow DOM: aíslan el SVG de la página (y la página del SVG). */
const CSS_SOMBRA: string = ":host{all:initial;display:block}svg{display:block;user-select:none;-webkit-user-select:none}";

const FONDO_CUADROS: React.CSSProperties = {
  backgroundImage: "repeating-conic-gradient(#d4d4d8 0% 25%, #ffffff 0% 50%)",
  backgroundSize: "20px 20px",
};

interface MarcoSeleccion {
  esquinas: Punto[];
  manijas: { manija: Manija; punto: Punto }[];
  baseGiro: Punto;
  giro: Punto;
}

interface Geometria {
  marco: MarcoSeleccion | null;
  nodos: NodoVisible[];
  seleccionado: number | null;
  pluma: Punto[];
}

const GEOMETRIA_VACIA: Geometria = { marco: null, nodos: [], seleccionado: null, pluma: [] };

interface OperacionTransformar {
  tipo: "transformar";
  modo: "mover" | "escalar" | "girar";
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

interface OperacionNodo {
  tipo: "nodo";
  ruta: string;
  elemento: Element;
  comandos: Comando[];
  ref: RefNodo;
  inversa: Matriz;
  resultado: Comando[] | null;
}

interface OperacionForma {
  tipo: "forma";
  forma: FormaDibujable;
  elemento: Element;
  origen: Punto;
  inicio: Punto;
  inversa: Matriz;
  atributos: Record<string, string> | null;
}

interface OperacionPluma {
  tipo: "pluma";
  inicio: Punto;
  inversa: Matriz;
}

type Operacion = OperacionTransformar | OperacionNodo | OperacionForma | OperacionPluma;

interface EstadoPluma {
  nodos: NodoPluma[];
  cursor: Punto | null;
  temporal: Element | null;
}

export interface LienzoSvgProps {
  texto: string;
  tamano: Tamano;
  herramienta: Herramienta;
  seleccion: string | null;
  nodo: RefNodo | null;
  estiloNuevo: EstiloNuevo;
  onCambiar: (texto: string) => void;
  onSeleccionar: (ruta: string | null) => void;
  onNodo: (ref: RefNodo | null) => void;
  onHerramienta: (herramienta: Herramienta) => void;
  onEstilo: (estilo: EstiloSeleccion | null) => void;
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

function elementoVivo(raiz: Element, ruta: string): Element | null {
  return ruta === "" ? raiz : raiz.querySelector(`[${ATRIBUTO_RUTA}="${ruta}"]`);
}

function estiloDe(elemento: Element): EstiloSeleccion {
  const calculado: CSSStyleDeclaration = getComputedStyle(elemento);
  const relleno: string = calculado.getPropertyValue("fill");
  const trazo: string = calculado.getPropertyValue("stroke");
  const opacidad: number = parseFloat(calculado.getPropertyValue("opacity"));
  return {
    etiqueta: elemento.localName,
    relleno: hexDeColor(relleno),
    sinRelleno: relleno === "none",
    trazo: hexDeColor(trazo),
    sinTrazo: trazo === "none",
    grosor: parseFloat(calculado.getPropertyValue("stroke-width")) || 0,
    opacidad: Number.isFinite(opacidad) ? opacidad : 1,
    fuente:
      elemento.localName === "text"
        ? {
            tamano: parseFloat(calculado.getPropertyValue("font-size")) || 16,
            familia: calculado.getPropertyValue("font-family"),
          }
        : null,
    texto: tieneTextoSimple(elemento) ? (elemento.textContent ?? "") : null,
    editableEnNodos: editableEnNodos(elemento),
    convertible: convertibleEnTrazado(elemento),
  };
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

const CURSOR_HERRAMIENTA: Readonly<Record<Herramienta, string>> = {
  seleccionar: "default",
  nodos: "default",
  rectangulo: "crosshair",
  elipse: "crosshair",
  linea: "crosshair",
  texto: "text",
  pluma: "crosshair",
};

/**
 * Lienzo interactivo: dibuja el SVG saneado en línea (dentro de un shadow DOM) y
 * traduce los gestos del puntero en cambios del texto del documento.
 */
export function LienzoSvg({
  texto,
  tamano,
  herramienta,
  seleccion,
  nodo,
  estiloNuevo,
  onCambiar,
  onSeleccionar,
  onNodo,
  onHerramienta,
  onEstilo,
}: LienzoSvgProps): React.JSX.Element {
  const marcoRef = useRef<HTMLDivElement>(null);
  const contenidoRef = useRef<HTMLDivElement>(null);
  const anfitrionRef = useRef<HTMLDivElement>(null);
  const raizRef = useRef<Element | null>(null);
  const operacionRef = useRef<Operacion | null>(null);
  const plumaRef = useRef<EstadoPluma>({ nodos: [], cursor: null, temporal: null });
  const estiloEmitidoRef = useRef<string>("");
  const [espacio, setEspacio] = useState<Tamano>({ ancho: 0, alto: 0 });
  const [zoom, setZoom] = useState<number>(1);
  const [geometria, setGeometria] = useState<Geometria>(GEOMETRIA_VACIA);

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
    return (): void => observador.disconnect();
  }, []);

  /** Recalcula manijas y nodos a partir de lo que hay dibujado ahora mismo. */
  const medir = useCallback((): void => {
    const raiz: Element | null = raizRef.current;
    const contenido: HTMLDivElement | null = contenidoRef.current;
    if (!raiz || !contenido) {
      setGeometria(GEOMETRIA_VACIA);
      return;
    }
    const base: DOMRect = contenido.getBoundingClientRect();
    const local = (punto: Punto): Punto => ({ x: punto.x - base.left, y: punto.y - base.top });
    let marco: MarcoSeleccion | null = null;
    let nodos: NodoVisible[] = [];
    const elemento: Element | null = seleccion !== null ? elementoVivo(raiz, seleccion) : null;
    const pantalla: Matriz | null = matrizPantalla(elemento);
    const caja: Rect | null = elemento ? cajaDe(elemento) : null;
    if (elemento && pantalla && caja) {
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
        const arriba: Punto = enContenido(puntoDeManija(caja, { x: 0, y: -1 }));
        const abajo: Punto = enContenido(puntoDeManija(caja, { x: 0, y: 1 }));
        const largo: number = distancia(arriba, abajo);
        const direccion: Punto =
          largo > 0.001 ? { x: (arriba.x - abajo.x) / largo, y: (arriba.y - abajo.y) / largo } : { x: 0, y: -1 };
        marco = {
          esquinas: [
            { x: caja.x, y: caja.y },
            { x: caja.x + caja.ancho, y: caja.y },
            { x: caja.x + caja.ancho, y: caja.y + caja.alto },
            { x: caja.x, y: caja.y + caja.alto },
          ].map(enContenido),
          manijas: MANIJAS.map((manija: Manija) => ({ manija, punto: enContenido(puntoDeManija(caja, manija)) })),
          baseGiro: arriba,
          giro: { x: arriba.x + direccion.x * SEPARACION_GIRO, y: arriba.y + direccion.y * SEPARACION_GIRO },
        };
      }
    }
    const pantallaRaiz: Matriz | null = matrizPantalla(raiz);
    const pluma: Punto[] = pantallaRaiz
      ? plumaRef.current.nodos.map((nodoPluma: NodoPluma) => local(aplicar(pantallaRaiz, nodoPluma.punto)))
      : [];
    setGeometria({ marco, nodos, seleccionado: nodo?.indice ?? null, pluma });
  }, [seleccion, nodo, herramienta]);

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

  /** Informa del estilo calculado del elemento seleccionado (solo si cambia). */
  useLayoutEffect(() => {
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && seleccion !== null ? elementoVivo(raiz, seleccion) : null;
    const estilo: EstiloSeleccion | null = elemento ? estiloDe(elemento) : null;
    const clave: string = JSON.stringify(estilo);
    if (clave !== estiloEmitidoRef.current) {
      estiloEmitidoRef.current = clave;
      onEstilo(estilo);
    }
  }, [texto, seleccion, onEstilo]);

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
      if (objetivo.closest(`[${ATRIBUTO_BLOQUEO}="true"]`)) {
        continue;
      }
      const ruta: string | null = objetivo.getAttribute(ATRIBUTO_RUTA);
      if (ruta) {
        return ruta;
      }
    }
    return null;
  };

  const crear = (etiqueta: string, atributos: Record<string, string>, contenido?: string): void => {
    const { texto: nuevo, resultado } = modificarSvg(texto, (raiz: Element): string =>
      crearElemento(raiz, etiqueta, atributos, contenido),
    );
    onCambiar(nuevo);
    onSeleccionar(resultado);
    onHerramienta("seleccionar");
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

  const pulsarManija = (evento: EventoPuntero<SVGElement>, modo: "escalar" | "girar", manija: Manija): void => {
    if (seleccion === null || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    capturar(evento);
    iniciarTransformacion(modo, seleccion, { x: evento.clientX, y: evento.clientY }, manija);
  };

  const pulsarNodo = (evento: EventoPuntero<SVGElement>, ref: RefNodo): void => {
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && seleccion !== null ? elementoVivo(raiz, seleccion) : null;
    const pantalla: Matriz | null = matrizPantalla(elemento);
    const comandos: Comando[] | null = elemento ? leerGeometria(elemento) : null;
    if (seleccion === null || !elemento || !pantalla || !comandos || evento.button !== 0) {
      return;
    }
    evento.stopPropagation();
    capturar(evento);
    if (ref.parte === "punto") {
      onNodo(ref);
    }
    operacionRef.current = { tipo: "nodo", ruta: seleccion, elemento, comandos, ref, inversa: invertir(pantalla), resultado: null };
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

  const alPulsar = (evento: EventoPuntero<HTMLDivElement>): void => {
    const raiz: Element | null = raizRef.current;
    const pantallaRaiz: Matriz | null = matrizPantalla(raiz);
    if (evento.button !== 0 || !raiz || !pantallaRaiz) {
      return;
    }
    const punto: Punto = { x: evento.clientX, y: evento.clientY };
    capturar(evento);
    switch (herramienta) {
      case "seleccionar": {
        const profunda: string | null = rutaBajoPuntero(punto);
        if (profunda === null) {
          onSeleccionar(null);
          return;
        }
        const ruta: string = evento.ctrlKey || evento.metaKey ? profunda : rutaAlPulsar(profunda, seleccion);
        if (ruta !== seleccion) {
          onSeleccionar(ruta);
        }
        iniciarTransformacion("mover", ruta, punto, MANIJAS[0]);
        return;
      }
      case "nodos": {
        const profunda: string | null = rutaBajoPuntero(punto);
        if (profunda === null && nodo === null) {
          onSeleccionar(null);
        } else if (profunda !== null && profunda !== seleccion) {
          onSeleccionar(profunda);
        }
        onNodo(null);
        return;
      }
      case "texto": {
        const posicion: Punto = aplicar(invertir(pantallaRaiz), punto);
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
      default: {
        const forma: FormaDibujable = herramienta;
        const elemento: Element = document.createElementNS(ESPACIO_SVG, ETIQUETA_FORMA[forma]);
        Object.entries(atributosDeEstilo(estiloNuevo, forma === "linea" ? "linea" : "cerrada")).forEach(
          ([nombre, valor]: [string, string]) => elemento.setAttribute(nombre, valor),
        );
        raiz.appendChild(elemento);
        const inversa: Matriz = invertir(pantallaRaiz);
        operacionRef.current = { tipo: "forma", forma, elemento, origen: aplicar(inversa, punto), inicio: punto, inversa, atributos: null };
      }
    }
  };

  const alMover = (evento: EventoPuntero<HTMLDivElement>): void => {
    const punto: Punto = { x: evento.clientX, y: evento.clientY };
    const operacion: Operacion | null = operacionRef.current;
    if (!operacion) {
      const pantallaRaiz: Matriz | null = matrizPantalla(raizRef.current);
      if (herramienta === "pluma" && plumaRef.current.nodos.length > 0 && pantallaRaiz) {
        plumaRef.current.cursor = aplicar(invertir(pantallaRaiz), punto);
        actualizarPluma();
      }
      return;
    }
    switch (operacion.tipo) {
      case "transformar": {
        if (operacion.modo === "mover") {
          const delta: Punto = { x: punto.x - operacion.inicio.x, y: punto.y - operacion.inicio.y };
          if (operacion.resultado === null && Math.hypot(delta.x, delta.y) < DISTANCIA_ARRASTRE) {
            return;
          }
          operacion.resultado = moverTransform(operacion.transform, operacion.padre, delta);
        } else if (operacion.modo === "escalar") {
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
      case "nodo": {
        operacion.resultado = moverNodo(operacion.comandos, operacion.ref, aplicar(operacion.inversa, punto));
        escribirGeometria(operacion.elemento, operacion.resultado);
        medir();
        return;
      }
      case "forma": {
        const atributos: Record<string, string> = atributosDeForma(
          operacion.forma,
          operacion.origen,
          aplicar(operacion.inversa, punto),
          evento.shiftKey,
        );
        operacion.atributos = atributos;
        Object.entries(atributos).forEach(([nombre, valor]: [string, string]) => operacion.elemento.setAttribute(nombre, valor));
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

  const alSoltar = (evento: EventoPuntero<HTMLDivElement>): void => {
    const operacion: Operacion | null = operacionRef.current;
    operacionRef.current = null;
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
      default:
        return;
    }
  };

  /** Si el sistema cancela el gesto se deshace lo que se había movido en pantalla. */
  const alCancelar = (): void => {
    const operacion: Operacion | null = operacionRef.current;
    operacionRef.current = null;
    if (operacion?.tipo === "transformar") {
      fijarTransform(operacion.elemento, operacion.transform);
    } else if (operacion?.tipo === "nodo") {
      escribirGeometria(operacion.elemento, operacion.comandos);
    } else if (operacion?.tipo === "forma") {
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
    const dentro: string | null = rutaAlEntrar(profunda, seleccion);
    if (dentro !== null) {
      onSeleccionar(dentro);
      return;
    }
    const raiz: Element | null = raizRef.current;
    const elemento: Element | null = raiz && seleccion !== null ? elementoVivo(raiz, seleccion) : null;
    if (elemento && (editableEnNodos(elemento) || convertibleEnTrazado(elemento))) {
      onHerramienta("nodos");
    }
  };

  const cambiarZoom = (factor: number | null): void => {
    setZoom((actual: number): number =>
      factor === null ? 1 : Math.min(ZOOM_MAXIMO, Math.max(ZOOM_MINIMO, actual * factor)),
    );
  };

  const { marco, nodos, pluma } = geometria;

  return (
    <div className="relative">
      <div
        ref={marcoRef}
        onPointerDown={alPulsar}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alCancelar}
        onDoubleClick={alDobleClic}
        className="h-[calc(100dvh-13rem)] min-h-[420px] touch-none select-none overflow-auto rounded-2xl border border-black/[.08] bg-zinc-100 dark:border-white/[.145] dark:bg-zinc-900"
        style={{ cursor: CURSOR_HERRAMIENTA[herramienta] }}
      >
        <div
          className="flex items-center justify-center"
          style={{ minWidth: "100%", minHeight: "100%", width: "max-content", padding: MARGEN_LIENZO }}
        >
          <div ref={contenidoRef} className="relative shrink-0" style={{ ...FONDO_CUADROS, width: anchoVista, height: altoVista }}>
            <div ref={anfitrionRef} className="absolute inset-0" />
            <svg
              className="pointer-events-none absolute inset-0 overflow-visible"
              width={anchoVista}
              height={altoVista}
              aria-hidden="true"
            >
              {marco && (
                <g>
                  <polygon
                    points={marco.esquinas.map((punto: Punto) => `${punto.x},${punto.y}`).join(" ")}
                    fill="none"
                    stroke={COLOR_GUIA}
                    strokeWidth={1}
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
            </svg>
          </div>
        </div>
      </div>
      <div className="absolute bottom-3 right-3 flex items-center gap-1 rounded-lg border border-black/[.08] bg-background p-1 text-[13px] text-zinc-700 shadow-sm dark:border-white/[.145] dark:text-zinc-300">
        <button
          type="button"
          aria-label="Alejar"
          title="Alejar"
          onClick={(): void => cambiarZoom(1 / PASO_ZOOM)}
          className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/[.05] dark:hover:bg-white/[.08]"
        >
          <Icono nombre="menos" tamano={16} />
        </button>
        <span className="w-12 text-center tabular-nums">{Math.round(escalaAjuste * zoom * 100)} %</span>
        <button
          type="button"
          aria-label="Acercar"
          title="Acercar"
          onClick={(): void => cambiarZoom(PASO_ZOOM)}
          className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/[.05] dark:hover:bg-white/[.08]"
        >
          <Icono nombre="mas" tamano={16} />
        </button>
        <button
          type="button"
          aria-label="Ajustar a la ventana"
          title="Ajustar a la ventana"
          onClick={(): void => cambiarZoom(null)}
          className="flex h-8 w-8 items-center justify-center rounded-md hover:bg-black/[.05] dark:hover:bg-white/[.08]"
        >
          <Icono nombre="ajustar" tamano={16} />
        </button>
      </div>
    </div>
  );
}
