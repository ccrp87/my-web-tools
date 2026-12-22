import type { Degradado } from "../lib/svgDegradados";
import type { EfectosElemento } from "../lib/svgFiltros";
import type { AlineacionTexto } from "../lib/svgTexto";
import type { ExtremoTrazo, UnionTrazo } from "../lib/svgTrazoAvanzado";

/** Tipos compartidos por el lienzo y los paneles del editor. */

export type Herramienta =
  | "seleccionar"
  | "nodos"
  | "rectangulo"
  | "elipse"
  | "poligono"
  | "estrella"
  | "linea"
  | "texto"
  | "pluma"
  | "lapiz"
  | "cuentagotas";

export interface FuenteSeleccion {
  tamano: number;
  familia: string;
  /** Peso numérico (400 normal, 700 negrita). */
  peso: number;
  cursiva: boolean;
  alineacion: AlineacionTexto;
}

/** Estilo calculado del elemento seleccionado tal como lo dibuja el navegador. */
export interface EstiloSeleccion {
  etiqueta: string;
  /** Color de relleno en `#rrggbb`, o `null` si no hay o no es un color plano (degradado...). */
  relleno: string | null;
  sinRelleno: boolean;
  /** Degradado del relleno, si lo tiene. */
  degradadoRelleno: Degradado | null;
  trazo: string | null;
  sinTrazo: boolean;
  degradadoTrazo: Degradado | null;
  grosor: number;
  opacidad: number;
  /** `mix-blend-mode` calculado («normal» si no tiene). */
  fusion: string;
  efectos: EfectosElemento;
  /** `stroke-dasharray` normalizado; `null` es continuo. */
  discontinuo: string | null;
  extremo: ExtremoTrazo;
  union: UnionTrazo;
  flechaInicio: boolean;
  flechaFin: boolean;
  /** ¿Tiene principio y final (línea, trazado abierto...)? */
  admiteFlechas: boolean;
  /** Solo en `<text>`. */
  fuente: FuenteSeleccion | null;
  /** Contenido de un `<text>` (líneas separadas por saltos); `null` si no se puede editar como texto. */
  texto: string | null;
  editableEnNodos: boolean;
  convertible: boolean;
  /** Tiene recorte (`clip-path`) o máscara (`mask`). */
  enmascarado: boolean;
}

/** Estilo que copia el cuentagotas del elemento de origen (valores calculados, listos para escribir). */
export type EstiloCopiado = Readonly<Record<string, string | null>>;
