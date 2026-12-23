import type { NombreIcono } from "./components/Iconos";

export type Categoria = "optimizar" | "editar" | "convertir" | "crear" | "seguridad";

export interface HerramientaImagen {
  id: string;
  nombre: string;
  descripcion: string;
  icono: NombreIcono;
  categorias: readonly Categoria[];
  /** Ruta de la herramienta, o `null` si aún no está disponible. */
  ruta: string | null;
  usaIa: boolean;
}

export const CATEGORIAS: readonly { id: Categoria | "todas"; etiqueta: string }[] = [
  { id: "todas", etiqueta: "Todas" },
  { id: "optimizar", etiqueta: "Optimizar" },
  { id: "editar", etiqueta: "Editar" },
  { id: "convertir", etiqueta: "Convertir" },
  { id: "crear", etiqueta: "Crear" },
  { id: "seguridad", etiqueta: "Seguridad" },
];

export const HERRAMIENTAS_IMAGEN: readonly HerramientaImagen[] = [
  {
    id: "comprimir",
    nombre: "Comprimir",
    descripcion: "Reduce el peso de JPG, PNG y WEBP ajustando la calidad, en lote.",
    icono: "comprimir",
    categorias: ["optimizar"],
    ruta: "/imagen/comprimir",
    usaIa: false,
  },
  {
    id: "recortar",
    nombre: "Recortar",
    descripcion: "Recorta con proporciones fijas (1:1, 4:3, 16:9) o libre, y gira o voltea.",
    icono: "recortar",
    categorias: ["editar"],
    ruta: "/imagen/recortar",
    usaIa: false,
  },
  {
    id: "editar",
    nombre: "Editar imagen",
    descripcion:
      "Editor completo de imágenes y vectores: fotos y SVG, pluma, lápiz, formas, texto, capas, efectos y máscaras; exporta a SVG, PNG, WEBP o JPG.",
    icono: "editarSvg",
    categorias: ["editar", "crear", "convertir"],
    ruta: "/imagen/editar",
    usaIa: false,
  },
  {
    id: "quitar-fondo",
    nombre: "Quitar fondo",
    descripcion: "Detecta el sujeto y descarga un PNG con fondo transparente.",
    icono: "quitarFondo",
    categorias: ["editar"],
    ruta: "/imagen/quitar-fondo",
    usaIa: true,
  },
  {
    id: "redimensionar",
    nombre: "Redimensionar",
    descripcion: "Cambia el tamaño por porcentaje o por píxeles, manteniendo la proporción.",
    icono: "redimensionar",
    categorias: ["optimizar"],
    ruta: "/imagen/redimensionar",
    usaIa: false,
  },
  {
    id: "convertir",
    nombre: "Convertir formato",
    descripcion: "Pasa entre JPG, PNG y WEBP, y desde HEIC del iPhone.",
    icono: "convertir",
    categorias: ["convertir"],
    ruta: "/imagen/convertir",
    usaIa: false,
  },
  {
    id: "marca-agua",
    nombre: "Marca de agua",
    descripcion: "Añade texto o tu logo con opacidad, posición y fuente a elegir.",
    icono: "marcaAgua",
    categorias: ["editar"],
    ruta: "/imagen/marca-agua",
    usaIa: false,
  },
  {
    id: "meme",
    nombre: "Crear meme",
    descripcion: "Texto arriba y abajo con borde clásico sobre tu propia imagen.",
    icono: "meme",
    categorias: ["crear"],
    ruta: "/imagen/meme",
    usaIa: false,
  },
  {
    id: "pixelar",
    nombre: "Pixelar caras",
    descripcion: "Detecta rostros y los pixela o difumina. También zonas a mano, como placas.",
    icono: "pixelar",
    categorias: ["seguridad"],
    ruta: "/imagen/pixelar",
    usaIa: true,
  },
  {
    id: "ampliar",
    nombre: "Ampliar imagen",
    descripcion: "Escala ×2 o ×4 con un modelo de super-resolución, sin pixelar.",
    icono: "ampliar",
    categorias: ["optimizar"],
    ruta: "/imagen/ampliar",
    usaIa: true,
  },
];

export function filtrarPorCategoria(
  herramientas: readonly HerramientaImagen[],
  categoria: Categoria | "todas",
): HerramientaImagen[] {
  return herramientas.filter(
    (herramienta: HerramientaImagen) => categoria === "todas" || herramienta.categorias.includes(categoria),
  );
}
