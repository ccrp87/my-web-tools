import type { ReactNode } from "react";
import { Icono } from "../../imagen/components/Iconos";
import type { NombreIcono } from "../../imagen/components/Iconos";

/** Iconos propios de video (24×24, trazo); el resto se toma de los de imagen. */
const TRAZOS_VIDEO = {
  tijera: (
    <>
      <circle cx="6" cy="6" r="3" />
      <circle cx="6" cy="18" r="3" />
      <path d="M8.12 8.12 12 12M20 4 8.12 15.88M14.8 14.8 20 20" />
    </>
  ),
  gif: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M7 3v18M17 3v18M3 7.5h4M3 12h18M3 16.5h4M17 7.5h4M17 16.5h4" />
    </>
  ),
  fotograma: (
    <>
      <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3z" />
      <circle cx="12" cy="13" r="3" />
    </>
  ),
  audio: (
    <>
      <path d="M9 18V5l12-2v13" />
      <circle cx="6" cy="18" r="3" />
      <circle cx="18" cy="16" r="3" />
    </>
  ),
  musica: (
    <>
      <path d="M3 12h2l2-5 3 10 3-8 2 3h2" />
      <path d="M19 4v10" />
      <circle cx="17" cy="15" r="2" />
    </>
  ),
  video: (
    <>
      <path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11" />
      <rect x="2" y="6" width="14" height="12" rx="2" />
    </>
  ),
  unir: (
    <>
      <rect x="2" y="6" width="8" height="12" rx="1" />
      <rect x="14" y="6" width="8" height="12" rx="1" />
      <path d="M10 12h4" />
    </>
  ),
  velocidad: <path d="m12 14 4-4M3.34 19a10 10 0 1 1 17.32 0" />,
  tramos: <path d="M3 12h4l3-7 4 14 3-7h4" />,
  capas: <path d="m12 3 9 5-9 5-9-5zM3 13l9 5 9-5" />,
  subtitulos: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M7 15h4M15 15h2M7 11h2M13 11h4" />
    </>
  ),
  grabar: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="3.5" />
    </>
  ),
  reproducir: <path d="M6 4v16l14-8z" />,
  anterior: <path d="M19 20 9 12l10-8zM5 19V5" />,
  siguiente: <path d="m5 4 10 8-10 8zM19 5v14" />,
  nube: <path d="M17.5 19H9a7 7 0 1 1 6.71-9h1.79a4.5 4.5 0 1 1 0 9Z" />,
  guardar: <path d="M15.2 3a2 2 0 0 1 1.4.6l3.8 3.8a2 2 0 0 1 .6 1.4V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM17 21v-7a1 1 0 0 0-1-1H8a1 1 0 0 0-1 1v7M7 3v4a1 1 0 0 0 1 1h7" />,
  carpeta: (
    <path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2" />
  ),
} satisfies Record<string, ReactNode>;

export type NombreIconoVideo = keyof typeof TRAZOS_VIDEO | NombreIcono;

interface IconoVideoProps {
  nombre: NombreIconoVideo;
  tamano?: number;
  className?: string;
}

function esPropio(nombre: NombreIconoVideo): nombre is keyof typeof TRAZOS_VIDEO {
  return Object.hasOwn(TRAZOS_VIDEO, nombre);
}

export function IconoVideo({ nombre, tamano = 20, className }: IconoVideoProps): React.JSX.Element {
  if (!esPropio(nombre)) {
    return <Icono nombre={nombre} tamano={tamano} className={className} />;
  }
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
      {TRAZOS_VIDEO[nombre]}
    </svg>
  );
}
