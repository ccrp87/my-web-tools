import type { ReactNode } from "react";

/** Iconos de trazo (24×24) usados por las herramientas de imagen. */

export type NombreIcono =
  | "comprimir"
  | "redimensionar"
  | "recortar"
  | "girar"
  | "girarIzquierda"
  | "convertir"
  | "quitarFondo"
  | "marcaAgua"
  | "meme"
  | "pixelar"
  | "ampliar"
  | "candado"
  | "subir"
  | "descargar"
  | "cerrar"
  | "mas"
  | "voltearH"
  | "voltearV"
  | "imagen"
  | "editarSvg"
  | "deshacer"
  | "rehacer"
  | "puntero"
  | "nodos"
  | "rectangulo"
  | "elipse"
  | "linea"
  | "texto"
  | "pluma"
  | "ojo"
  | "ojoTachado"
  | "candadoAbierto"
  | "flechaArriba"
  | "flechaAbajo"
  | "papelera"
  | "duplicar"
  | "menos"
  | "ajustar"
  | "volver"
  | "nube"
  | "carpeta"
  | "archivo"
  | "lapiz"
  | "iman"
  | "cuadricula"
  | "alinearIzquierda"
  | "alinearCentroH"
  | "alinearDerecha"
  | "alinearArriba"
  | "alinearCentroV"
  | "alinearAbajo"
  | "distribuirH"
  | "distribuirV"
  | "agrupar"
  | "desagrupar"
  | "capas"
  | "codigo"
  | "flechaDerecha"
  | "ajustes"
  | "poligono"
  | "estrella"
  | "cuentagotas"
  | "textoIzquierda"
  | "textoCentro"
  | "textoDerecha"
  | "unirFormas"
  | "restarFormas"
  | "intersecarFormas"
  | "excluirFormas"
  | "mascara";

const TRAZOS: Readonly<Record<NombreIcono, ReactNode>> = {
  editarSvg: (
    <>
      <path d="M15.7 21.3a1 1 0 0 1-1.4 0l-1.6-1.6a1 1 0 0 1 0-1.4l5.6-5.6a1 1 0 0 1 1.4 0l1.6 1.6a1 1 0 0 1 0 1.4z" />
      <path d="m18 13-1.4-6.9a1 1 0 0 0-.7-.8L3.2 2a1 1 0 0 0-1.2 1.2l3.3 12.7a1 1 0 0 0 .8.7L13 18" />
      <path d="m2.3 2.3 7.3 7.3" />
      <circle cx="11" cy="11" r="2" />
    </>
  ),
  poligono: <path d="M12 2.5 20.7 7.5v9L12 21.5 3.3 16.5v-9z" />,
  estrella: <path d="m12 2.5 2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z" />,
  cuentagotas: (
    <>
      <path d="m2 22 1-1h3l9-9" />
      <path d="M3 21v-3l9-9" />
      <path d="m15 6 3.4-3.4a2.1 2.1 0 1 1 3 3L18 9l.4.4a2.1 2.1 0 1 1-3 3l-3.8-3.8a2.1 2.1 0 1 1 3-3z" />
    </>
  ),
  textoIzquierda: <path d="M4 6h16M4 10h10M4 14h16M4 18h10" />,
  textoCentro: <path d="M4 6h16M7 10h10M4 14h16M7 18h10" />,
  textoDerecha: <path d="M4 6h16M10 10h10M4 14h16M10 18h10" />,
  lapiz: <path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5zM15 5l4 4" />,
  volver: <path d="M19 12H5M12 19l-7-7 7-7" />,
  nube: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9z" />,
  carpeta: <path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2z" />,
  archivo: <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6" />,
  deshacer: <path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />,
  rehacer: <path d="m15 14 5-5-5-5M20 9H9.5a5.5 5.5 0 0 0 0 11H13" />,
  puntero: <path d="M4 4l7.07 17 2.51-7.39L21 11.07z" />,
  nodos: (
    <>
      <path d="M5 19C5 10 14 5 19 5" />
      <rect x="2.5" y="16.5" width="5" height="5" rx="1" />
      <rect x="16.5" y="2.5" width="5" height="5" rx="1" />
    </>
  ),
  rectangulo: <rect x="3" y="5" width="18" height="14" rx="2" />,
  elipse: <ellipse cx="12" cy="12" rx="9" ry="7" />,
  linea: <path d="M5 19 19 5" />,
  texto: <path d="M4 7V4h16v3M9 20h6M12 4v16" />,
  pluma: (
    <>
      <path d="m12 19 7-7 3 3-7 7z" />
      <path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18z" />
      <path d="m2 2 7.59 7.59" />
      <circle cx="11" cy="11" r="2" />
    </>
  ),
  ojo: (
    <>
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  ojoTachado: (
    <>
      <path d="M9.9 4.24A9 9 0 0 1 12 4c6.5 0 10 8 10 8a18 18 0 0 1-2.16 3.19M6.6 6.6A18 18 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 5.4-1.6" />
      <path d="M2 2l20 20M14.12 14.12a3 3 0 1 1-4.24-4.24" />
    </>
  ),
  candadoAbierto: (
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 9.9-1" />
    </>
  ),
  flechaArriba: <path d="m18 15-6-6-6 6" />,
  flechaAbajo: <path d="m6 9 6 6 6-6" />,
  papelera: <path d="M3 6h18M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6M10 11v6M14 11v6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />,
  duplicar: (
    <>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </>
  ),
  menos: <path d="M5 12h14" />,
  ajustar: <path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3" />,
  comprimir: <path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7" />,
  redimensionar: <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />,
  recortar: <path d="M6 2v14a2 2 0 0 0 2 2h14M18 22V8a2 2 0 0 0-2-2H2" />,
  girar: (
    <>
      <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
    </>
  ),
  girarIzquierda: (
    <>
      <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
    </>
  ),
  convertir: <path d="M8 3 4 7l4 4M4 7h16M16 21l4-4-4-4M20 17H4" />,
  quitarFondo: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M20 4 8.12 15.88M14.47 14.48 20 20M8.12 8.12 12 12" />
    </>
  ),
  marcaAgua: (
    <path d="M12 22a7 7 0 0 0 7-7c0-2-1-3.9-3-5.5s-3.5-4-4-6.5c-.5 2.5-2 4.9-4 6.5C6 11.1 5 13 5 15a7 7 0 0 0 7 7z" />
  ),
  meme: (
    <>
      <circle cx="12" cy="12" r="10" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </>
  ),
  pixelar: (
    <>
      <path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2" />
      <path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01" />
    </>
  ),
  ampliar: (
    <>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3M11 8v6M8 11h6" />
    </>
  ),
  candado: (
    <>
      <rect x="3" y="11" width="18" height="11" rx="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </>
  ),
  subir: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />,
  descargar: <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3" />,
  cerrar: <path d="M18 6 6 18M6 6l12 12" />,
  mas: <path d="M12 5v14M5 12h14" />,
  voltearH: <path d="M12 3v18M8 7 3 12l5 5V7zM16 7l5 5-5 5V7z" />,
  voltearV: <path d="M3 12h18M7 8l5-5 5 5H7zM7 16l5 5 5-5H7z" />,
  iman: <path d="M6 15V7a6 6 0 0 1 12 0v8M6 15a6 6 0 0 0 12 0M6 11h4M14 11h4" />,
  cuadricula: <path d="M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18" />,
  alinearIzquierda: <path d="M4 2v20M8 6h12v4H8zM8 14h7v4H8z" />,
  alinearCentroH: <path d="M12 2v20M6 6h12v4H6zM8.5 14h7v4h-7z" />,
  alinearDerecha: <path d="M20 2v20M4 6h12v4H4zM9 14h7v4H9z" />,
  alinearArriba: <path d="M2 4h20M6 8h4v12H6zM14 8h4v7h-4z" />,
  alinearCentroV: <path d="M2 12h20M6 6h4v12H6zM14 8.5h4v7h-4z" />,
  alinearAbajo: <path d="M2 20h20M6 4h4v12H6zM14 9h4v7h-4z" />,
  distribuirH: <path d="M3 3v18M21 3v18M9 7h6v10H9z" />,
  distribuirV: <path d="M3 3h18M3 21h18M7 9h10v6H7z" />,
  agrupar: <path d="M3 7V3h4M17 3h4v4M21 17v4h-4M7 21H3v-4M7 7h6v6H7zM11 11h6v6h-6z" />,
  desagrupar: <path d="M4 4h7v7H4zM13 13h7v7h-7z" />,
  unirFormas: <path d="M3 3h12v6h6v12H9v-6H3z" />,
  restarFormas: <path d="M3 3h12v6H9v6H3zM15 15h6v6h-6z" />,
  intersecarFormas: <path d="M9 9h6v6H9zM3 9V3h6M15 21h6v-6" />,
  excluirFormas: <path d="M3 3h12v6H9v6H3zM15 9h6v12H9v-6h6z" />,
  mascara: <path d="M3 3h18v18H3zM12 7a5 5 0 1 0 0 10a5 5 0 1 0 0-10z" />,
  capas: <path d="m12 2 10 5-10 5L2 7zM2 12l10 5 10-5M2 17l10 5 10-5" />,
  codigo: <path d="m16 18 6-6-6-6M8 6l-6 6 6 6" />,
  flechaDerecha: <path d="m9 18 6-6-6-6" />,
  ajustes: <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />,
  imagen: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21" />
    </>
  ),
};

interface IconoProps {
  nombre: NombreIcono;
  tamano?: number;
  className?: string;
}

export function Icono({ nombre, tamano = 20, className }: IconoProps): React.JSX.Element {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      {TRAZOS[nombre]}
    </svg>
  );
}
