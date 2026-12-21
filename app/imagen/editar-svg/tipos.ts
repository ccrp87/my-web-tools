/** Tipos compartidos por el lienzo y los paneles del editor. */

export type Herramienta = "seleccionar" | "nodos" | "rectangulo" | "elipse" | "linea" | "texto" | "pluma";

/** Estilo calculado del elemento seleccionado tal como lo dibuja el navegador. */
export interface EstiloSeleccion {
  etiqueta: string;
  /** Color de relleno en `#rrggbb`, o `null` si no hay o no es un color plano (degradado...). */
  relleno: string | null;
  sinRelleno: boolean;
  trazo: string | null;
  sinTrazo: boolean;
  grosor: number;
  opacidad: number;
  /** Solo en `<text>`. */
  fuente: { tamano: number; familia: string } | null;
  /** Contenido de un `<text>` sin `<tspan>`; `null` si no se puede editar como una cadena. */
  texto: string | null;
  editableEnNodos: boolean;
  convertible: boolean;
}
