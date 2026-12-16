"use client";

import {
  ArrowIcon,
  DiamondIcon,
  EllipseIcon,
  EraserIcon,
  FrameToolIcon,
  CloudIconsIcon,
  ImageIcon,
  LineIcon,
  PencilIcon,
  RectangleIcon,
  RedoIcon,
  SelectionIcon,
  TextToolIcon,
  UndoIcon,
} from "./Icons";
import type { ToolType } from "./lib/types";

interface ToolDefinition {
  tool: ToolType;
  label: string;
  icon: React.JSX.Element;
}

const TOOLS: readonly ToolDefinition[] = [
  { tool: "selection", label: "Seleccionar (V)", icon: <SelectionIcon /> },
  { tool: "rectangle", label: "Rectángulo (R)", icon: <RectangleIcon /> },
  { tool: "diamond", label: "Rombo (D)", icon: <DiamondIcon /> },
  { tool: "ellipse", label: "Elipse (O)", icon: <EllipseIcon /> },
  { tool: "line", label: "Línea (L)", icon: <LineIcon /> },
  { tool: "arrow", label: "Flecha (A)", icon: <ArrowIcon /> },
  { tool: "freehand", label: "Lápiz (P)", icon: <PencilIcon /> },
  { tool: "text", label: "Texto (T)", icon: <TextToolIcon /> },
  { tool: "frame", label: "Marco (F)", icon: <FrameToolIcon /> },
  { tool: "eraser", label: "Borrador (E)", icon: <EraserIcon /> },
];

interface ToolbarProps {
  tool: ToolType;
  onToolChange: (tool: ToolType) => void;
  onInsertImage: () => void;
  isCloudIconsOpen: boolean;
  onToggleCloudIcons: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
}

export function Toolbar({
  tool,
  onToolChange,
  onInsertImage,
  isCloudIconsOpen,
  onToggleCloudIcons,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
}: ToolbarProps): React.JSX.Element {
  return (
    <div className="pointer-events-auto flex items-center gap-1 rounded-xl border border-black/[.08] bg-white p-1.5 shadow-lg dark:border-white/[.145] dark:bg-zinc-900">
      {TOOLS.map(({ tool: toolOption, label, icon }) => (
        <button
          key={toolOption}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={tool === toolOption}
          onClick={() => onToolChange(toolOption)}
          className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
            tool === toolOption
              ? "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"
              : "text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
          }`}
        >
          {icon}
        </button>
      ))}

      <button
        type="button"
        title="Insertar imagen"
        aria-label="Insertar imagen"
        onClick={onInsertImage}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <ImageIcon />
      </button>

      <button
        type="button"
        title="Galería de iconos (nube, Kubernetes, tecnologías, genéricos)"
        aria-label="Galería de iconos"
        aria-pressed={isCloudIconsOpen}
        onClick={onToggleCloudIcons}
        className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors ${
          isCloudIconsOpen
            ? "bg-violet-100 text-violet-700 dark:bg-violet-500/20 dark:text-violet-300"
            : "text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
        }`}
      >
        <CloudIconsIcon />
      </button>

      <div className="mx-1 h-6 w-px bg-black/[.08] dark:bg-white/[.145]" />

      <button
        type="button"
        title="Deshacer (Ctrl+Z)"
        aria-label="Deshacer"
        disabled={!canUndo}
        onClick={onUndo}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-black/[.04] disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <UndoIcon />
      </button>
      <button
        type="button"
        title="Rehacer (Ctrl+Shift+Z)"
        aria-label="Rehacer"
        disabled={!canRedo}
        onClick={onRedo}
        className="flex h-9 w-9 items-center justify-center rounded-lg text-zinc-600 transition-colors hover:bg-black/[.04] disabled:opacity-30 disabled:hover:bg-transparent dark:text-zinc-300 dark:hover:bg-white/[.08]"
      >
        <RedoIcon />
      </button>
    </div>
  );
}
