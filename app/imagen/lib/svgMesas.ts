import type { Rect, Tamano } from "./recorte";
import { leerViewBox } from "./svg";
import { leerSvg } from "./svgDocumento";
import type { SvgLeido } from "./svgDocumento";
import { esGrafico, ESPACIO_SVG, serializar } from "./svgEdicion";
import { leerPropiedadEstilo } from "./svgEstilo";
import { contiene } from "./svgRutas";

/**
 * Mesas de trabajo: zonas con nombre del dibujo que se exportan por separado.
 * Se guardan dentro del propio SVG, en un `<metadata>` con elementos de un
 * espacio de nombres propio, en las unidades del dibujo (las del viewBox).
 */

export const ESPACIO_MESAS: string = "urn:my-web-tools:mesas-de-trabajo";
const PREFIJO_MESAS: string = "mt";
const ETIQUETA_MESA: string = "mesa";
/** Lado mínimo de una mesa en unidades del dibujo. */
export const LADO_MINIMO_MESA: number = 1;
export const LONGITUD_MAXIMA_NOMBRE_MESA: number = 60;

export interface Mesa {
  nombre: string;
  x: number;
  y: number;
  ancho: number;
  alto: number;
}

function redondear(valor: number): number {
  return Math.round(valor * 1000) / 1000;
}

function numeroValido(valor: number, porDefecto: number): number {
  return Number.isFinite(valor) ? valor : porDefecto;
}

/** Nombre libre "Mesa N" (el primer N que no está usado). */
export function nombreNuevaMesa(mesas: readonly Mesa[]): string {
  const usados: Set<string> = new Set<string>(mesas.map((mesa: Mesa) => mesa.nombre.toLowerCase()));
  let numero: number = mesas.length + 1;
  while (usados.has(`mesa ${numero}`)) {
    numero += 1;
  }
  return `Mesa ${numero}`;
}

/** Corrige una mesa: números finitos y redondeados, lados positivos y nombre no vacío. */
export function normalizarMesa(mesa: Mesa, nombrePorDefecto: string): Mesa {
  const nombre: string = mesa.nombre.replace(/\s+/g, " ").trim().slice(0, LONGITUD_MAXIMA_NOMBRE_MESA);
  return {
    nombre: nombre === "" ? nombrePorDefecto : nombre,
    x: redondear(numeroValido(mesa.x, 0)),
    y: redondear(numeroValido(mesa.y, 0)),
    ancho: redondear(Math.max(LADO_MINIMO_MESA, numeroValido(mesa.ancho, LADO_MINIMO_MESA))),
    alto: redondear(Math.max(LADO_MINIMO_MESA, numeroValido(mesa.alto, LADO_MINIMO_MESA))),
  };
}

/** Mesa que ocupa la caja dada (en unidades del dibujo). */
export function mesaDeCaja(caja: Rect, mesas: readonly Mesa[]): Mesa {
  const nombre: string = nombreNuevaMesa(mesas);
  return normalizarMesa({ nombre, x: caja.x, y: caja.y, ancho: caja.ancho, alto: caja.alto }, nombre);
}

/**
 * Tamaño en píxeles de la mesa: sus unidades se convierten con la misma
 * proporción que hay entre el tamaño del dibujo y su viewBox.
 */
export function tamanoMesa(mesa: Mesa, tamanoDibujo: Tamano, vista: Rect): Tamano {
  return {
    ancho: Math.max(1, Math.round((mesa.ancho * tamanoDibujo.ancho) / vista.ancho)),
    alto: Math.max(1, Math.round((mesa.alto * tamanoDibujo.alto) / vista.alto)),
  };
}

/** Parte del nombre de archivo para una mesa: sin caracteres que den problemas. */
export function sufijoArchivoMesa(mesa: Mesa): string {
  const limpio: string = mesa.nombre
    .replace(/[\\/:*?"<>|]+/g, "")
    .replace(/\s+/g, "-")
    .replace(/^-+|-+$/g, "");
  return limpio === "" ? "mesa" : limpio;
}

// ── Sobre el DOM del SVG ─────────────────────────────────────────

/** El `<metadata>` que guarda las mesas (si existe). */
function metadatosDe(raiz: Element): Element | null {
  return Array.from(raiz.children).find(esMetadatosMesas) ?? null;
}

/** Si el elemento es el `<metadata>` de las mesas (la limpieza lo conserva). */
export function esMetadatosMesas(elemento: Element): boolean {
  return (
    elemento.localName === "metadata" &&
    Array.from(elemento.children).some((hijo: Element) => hijo.namespaceURI === ESPACIO_MESAS)
  );
}

function numero(elemento: Element, atributo: string): number {
  return parseFloat(elemento.getAttribute(atributo) ?? "");
}

export function leerMesas(raiz: Element): Mesa[] {
  const metadatos: Element | null = metadatosDe(raiz);
  if (!metadatos) {
    return [];
  }
  const mesas: Mesa[] = [];
  for (const hijo of Array.from(metadatos.children)) {
    if (hijo.namespaceURI !== ESPACIO_MESAS || hijo.localName !== ETIQUETA_MESA) {
      continue;
    }
    const nombre: string = nombreNuevaMesa(mesas);
    const leida: Mesa = {
      nombre: hijo.getAttribute("nombre") ?? "",
      x: numero(hijo, "x"),
      y: numero(hijo, "y"),
      ancho: numero(hijo, "width"),
      alto: numero(hijo, "height"),
    };
    if (Number.isFinite(leida.ancho) && Number.isFinite(leida.alto)) {
      mesas.push(normalizarMesa(leida, nombre));
    }
  }
  return mesas;
}

/** Lo que hace falta para mostrar y exportar las mesas de un SVG. */
export interface MesasDelDibujo {
  mesas: Mesa[];
  /** Caja del dibujo en sus unidades. */
  vista: Rect;
  /** Tamaño en píxeles de cada mesa (mismo orden que `mesas`). */
  tamanos: Tamano[];
}

export function leerMesasDeTexto(texto: string): MesasDelDibujo {
  try {
    const leido: SvgLeido = leerSvg(texto);
    const vista: Rect = vistaDeSvg(leido);
    const mesas: Mesa[] = leerMesas(leido.raiz);
    return { mesas, vista, tamanos: mesas.map((mesa: Mesa) => tamanoMesa(mesa, leido.intrinseco, vista)) };
  } catch {
    return { mesas: [], vista: { x: 0, y: 0, ancho: 1, alto: 1 }, tamanos: [] };
  }
}

/**
 * Sustituye las mesas guardadas. El `<metadata>` va al final del SVG para no
 * mover las rutas de los elementos que ya existen; sin mesas se quita.
 */
export function escribirMesas(raiz: Element, mesas: readonly Mesa[]): void {
  let metadatos: Element | null = metadatosDe(raiz);
  if (mesas.length === 0) {
    metadatos?.remove();
    return;
  }
  const documento: Document = raiz.ownerDocument;
  if (!metadatos) {
    metadatos = documento.createElementNS(ESPACIO_SVG, "metadata");
    raiz.appendChild(metadatos);
  }
  for (const hijo of Array.from(metadatos.children)) {
    if (hijo.namespaceURI === ESPACIO_MESAS) {
      hijo.remove();
    }
  }
  for (const mesa of mesas) {
    const elemento: Element = documento.createElementNS(ESPACIO_MESAS, `${PREFIJO_MESAS}:${ETIQUETA_MESA}`);
    elemento.setAttribute("nombre", mesa.nombre);
    elemento.setAttribute("x", String(mesa.x));
    elemento.setAttribute("y", String(mesa.y));
    elemento.setAttribute("width", String(mesa.ancho));
    elemento.setAttribute("height", String(mesa.alto));
    metadatos.appendChild(elemento);
  }
}

/** Caja del dibujo en sus unidades: el viewBox, o `0 0 ancho alto` si no tiene. */
export function vistaDeSvg(leido: SvgLeido): Rect {
  return (
    leerViewBox(leido.raiz.getAttribute("viewBox")) ?? {
      x: 0,
      y: 0,
      ancho: leido.intrinseco.ancho,
      alto: leido.intrinseco.alto,
    }
  );
}

/** Valor de una propiedad de presentación (el `style` manda sobre el atributo). */
function propiedad(elemento: Element, nombre: string): string | null {
  return leerPropiedadEstilo(elemento.getAttribute("style"), nombre) ?? elemento.getAttribute(nombre);
}

/** Medio grosor del trazo más grueso dentro de los elementos (lo que sobresale de su caja). */
export function sobresaleTrazo(elementos: readonly Element[]): number {
  let mayor: number = 0;
  for (const elemento of elementos) {
    for (const interno of [elemento, ...Array.from(elemento.getElementsByTagName("*"))]) {
      const trazo: string | null = propiedad(interno, "stroke");
      const grosor: number = parseFloat(propiedad(interno, "stroke-width") ?? "1");
      if (trazo !== null && trazo !== "none" && Number.isFinite(grosor)) {
        mayor = Math.max(mayor, grosor);
      }
    }
  }
  return mayor / 2;
}

/** Quita los elementos gráficos que no están en `rutas` ni las contienen (defs y estilos se quedan). */
function dejarSolo(elemento: Element, ruta: string, rutas: readonly string[]): void {
  Array.from(elemento.children).forEach((hijo: Element, indice: number): void => {
    const rutaHijo: string = ruta === "" ? String(indice) : `${ruta}/${indice}`;
    if (rutas.includes(rutaHijo)) {
      return;
    }
    if (rutas.some((elegida: string) => contiene(rutaHijo, elegida))) {
      dejarSolo(hijo, rutaHijo, rutas);
    } else if (esGrafico(hijo)) {
      hijo.remove();
    }
  });
}

/**
 * SVG recortado a `caja` (unidades del dibujo) con el tamaño en píxeles que le
 * toca por la escala del dibujo y sin el `<metadata>` de las mesas. Con
 * `rutas`, solo quedan esos elementos.
 */
export function recortarSvg(texto: string, caja: Rect, rutas?: readonly string[]): { texto: string; tamano: Tamano } {
  const leido: SvgLeido = leerSvg(texto);
  const tamano: Tamano = tamanoMesa({ nombre: "", ...caja }, leido.intrinseco, vistaDeSvg(leido));
  const { raiz } = leido;
  metadatosDe(raiz)?.remove();
  if (rutas) {
    dejarSolo(raiz, "", rutas);
  }
  raiz.setAttribute("viewBox", `${caja.x} ${caja.y} ${caja.ancho} ${caja.alto}`);
  raiz.setAttribute("width", String(tamano.ancho));
  raiz.setAttribute("height", String(tamano.alto));
  return { texto: serializar(raiz), tamano };
}

/** SVG con solo lo que cae dentro de la mesa. */
export function svgDeMesa(texto: string, mesa: Mesa): { texto: string; tamano: Tamano } {
  return recortarSvg(texto, mesa);
}
