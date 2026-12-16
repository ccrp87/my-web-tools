"use client";

import { useEffect, useRef } from "react";

export interface ContextMenuItem {
  key: string;
  label: string;
  onSelect: () => void;
  disabled?: boolean;
  danger?: boolean;
}

export type ContextMenuSection = readonly ContextMenuItem[];

interface ContextMenuProps {
  x: number;
  y: number;
  sections: readonly ContextMenuSection[];
  onClose: () => void;
}

export function ContextMenu({ x, y, sections, onClose }: ContextMenuProps): React.JSX.Element {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent): void => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("pointerdown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("pointerdown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  return (
    <div
      ref={menuRef}
      style={{ left: x, top: y }}
      className="pointer-events-auto absolute z-20 flex w-48 flex-col gap-1 rounded-xl border border-black/[.08] bg-white p-1.5 text-sm shadow-lg dark:border-white/[.145] dark:bg-zinc-900"
    >
      {sections.map((section, sectionIndex) => (
        <div key={sectionIndex} className="flex flex-col gap-0.5">
          {sectionIndex > 0 && <div className="my-1 h-px bg-black/[.08] dark:bg-white/[.145]" />}
          {section.map((item) => (
            <button
              key={item.key}
              type="button"
              disabled={item.disabled}
              onClick={() => {
                item.onSelect();
                onClose();
              }}
              className={`rounded-lg px-2.5 py-1.5 text-left transition-colors disabled:opacity-30 ${
                item.danger
                  ? "text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
                  : "text-zinc-700 hover:bg-black/[.04] dark:text-zinc-200 dark:hover:bg-white/[.08]"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
