"use client";

import { FitIcon, ZoomInIcon, ZoomOutIcon } from "./Icons";

interface ZoomControlProps {
  zoom: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToContent: () => void;
}

export function ZoomControl({
  zoom,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToContent,
}: ZoomControlProps): React.JSX.Element {
  return (
    <div className="pointer-events-auto flex items-center gap-0.5 rounded-xl border border-black/[.08] bg-white p-1 shadow-lg dark:border-white/[.145] dark:bg-zinc-900">
      <button
        type="button"
        title="Ajustar al contenido (Shift+1)"
        onClick={onFitToContent}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <FitIcon />
      </button>
      <button
        type="button"
        title="Alejar"
        onClick={onZoomOut}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <ZoomOutIcon />
      </button>
      <button
        type="button"
        title="Restablecer zoom"
        onClick={onResetZoom}
        className="w-14 rounded-lg px-1 py-1 text-center text-xs font-medium text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        {Math.round(zoom * 100)}%
      </button>
      <button
        type="button"
        title="Acercar"
        onClick={onZoomIn}
        className="flex h-8 w-8 items-center justify-center rounded-lg text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <ZoomInIcon />
      </button>
    </div>
  );
}
