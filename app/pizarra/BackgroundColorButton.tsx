"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useDismissOnOutsideClick } from "./lib/useDismissOnOutsideClick";

const CANVAS_BACKGROUND_COLORS: readonly string[] = ["#ffffff", "#f8f9fa", "#f5f3ff", "#fff9db", "#1e1e1e"];

interface BackgroundColorButtonProps {
  effectiveColor: string;
  customColor: string;
  isAuto: boolean;
  onSelectAuto: () => void;
  onSelectColor: (color: string) => void;
  /** Avisa al padre cuando el selector se abre o se cierra. */
  onOpenChange?: (open: boolean) => void;
}

export function BackgroundColorButton({
  effectiveColor,
  customColor,
  isAuto,
  onSelectAuto,
  onSelectColor,
  onOpenChange,
}: BackgroundColorButtonProps): React.JSX.Element {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const close = useCallback((): void => setIsOpen(false), []);
  useDismissOnOutsideClick(containerRef, isOpen, close);

  useEffect(() => {
    onOpenChange?.(isOpen);
  }, [isOpen, onOpenChange]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        title="Color de fondo del lienzo"
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-black/[.08] bg-white shadow-lg transition-colors hover:bg-black/[.04] dark:border-white/[.145] dark:bg-zinc-900 dark:hover:bg-white/[.08]"
      >
        <span
          className="h-5 w-5 rounded-full border border-black/[.15] dark:border-white/[.2]"
          style={{ backgroundColor: effectiveColor }}
        />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 flex flex-col gap-2 rounded-xl border border-black/[.08] bg-white p-3 shadow-lg dark:border-white/[.145] dark:bg-zinc-900">
          <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">Fondo del lienzo</span>
          <div className="flex gap-1.5">
            <button
              type="button"
              title="Automático (sigue el tema del sitio)"
              aria-label="Automático"
              onClick={() => {
                onSelectAuto();
                setIsOpen(false);
              }}
              className={`h-7 w-7 overflow-hidden rounded-md border transition-transform ${
                isAuto ? "scale-110 border-violet-500 ring-1 ring-violet-500" : "border-black/[.12] dark:border-white/[.2]"
              }`}
              style={{ background: "linear-gradient(135deg, #ffffff 50%, #1e1e1e 50%)" }}
            />
            {CANVAS_BACKGROUND_COLORS.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={swatch}
                onClick={() => {
                  onSelectColor(swatch);
                  setIsOpen(false);
                }}
                className={`h-7 w-7 rounded-md border transition-transform ${
                  !isAuto && effectiveColor === swatch
                    ? "scale-110 border-violet-500 ring-1 ring-violet-500"
                    : "border-black/[.12] dark:border-white/[.2]"
                }`}
                style={{ backgroundColor: swatch }}
              />
            ))}
            <input
              type="color"
              value={customColor}
              onChange={(event) => onSelectColor(event.target.value)}
              aria-label="Color personalizado"
              className="h-7 w-7 cursor-pointer rounded-md border border-black/[.12] bg-transparent p-0 dark:border-white/[.2]"
            />
          </div>
        </div>
      )}
    </div>
  );
}
