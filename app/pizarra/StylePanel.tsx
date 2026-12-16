"use client";

import {
  AlignBottomIcon,
  AlignCenterHorizontalIcon,
  AlignLeftIcon,
  AlignMiddleVerticalIcon,
  AlignRightIcon,
  AlignTopIcon,
  BringForwardIcon,
  DistributeHorizontalIcon,
  DistributeVerticalIcon,
  DuplicateIcon,
  GroupIcon,
  LockIcon,
  SendBackwardIcon,
  TrashIcon,
  UngroupIcon,
  UnlockIcon,
} from "./Icons";
import type { AlignEdge } from "./lib/elements";
import type { ElementStyle, FillStyle, Sloppiness, StrokeStyle, StrokeWidth } from "./lib/types";

const STROKE_COLORS: readonly string[] = ["#1e1e1e", "#e03131", "#2f9e44", "#1971c2", "#f08c00", "#f1f3f5"];
const BACKGROUND_COLORS: readonly string[] = [
  "transparent",
  "#ffc9c9",
  "#b2f2bb",
  "#a5d8ff",
  "#ffec99",
];
const FILL_STYLES: readonly { value: FillStyle; label: string }[] = [
  { value: "hachure", label: "Rayado" },
  { value: "solid", label: "Sólido" },
  { value: "none", label: "Ninguno" },
];
const STROKE_WIDTHS: readonly { value: StrokeWidth; label: string }[] = [
  { value: 1, label: "Fino" },
  { value: 2, label: "Medio" },
  { value: 4, label: "Grueso" },
];
const STROKE_STYLES: readonly { value: StrokeStyle; label: string }[] = [
  { value: "solid", label: "Sólido" },
  { value: "dashed", label: "Trazos" },
  { value: "dotted", label: "Puntos" },
];
const SLOPPINESS_OPTIONS: readonly { value: Sloppiness; label: string }[] = [
  { value: 0, label: "Preciso" },
  { value: 1, label: "Artístico" },
  { value: 2, label: "Caricatura" },
];
const FONT_SIZES: readonly number[] = [16, 20, 28, 36];

interface StylePanelProps {
  style: ElementStyle;
  onStyleChange: (style: ElementStyle) => void;
  showFillControls: boolean;
  showFontSize: boolean;
  showRoundness: boolean;
  hasSelection: boolean;
  selectionCount: number;
  canGroup: boolean;
  canUngroup: boolean;
  canAlign: boolean;
  canDistribute: boolean;
  isLocked: boolean;
  onDuplicate: () => void;
  onDelete: () => void;
  onGroup: () => void;
  onUngroup: () => void;
  onBringForward: () => void;
  onSendBackward: () => void;
  onToggleLock: () => void;
  onAlign: (edge: AlignEdge) => void;
  onDistribute: (axis: "horizontal" | "vertical") => void;
}

function ColorSwatchRow({
  colors,
  selected,
  onSelect,
}: {
  colors: readonly string[];
  selected: string;
  onSelect: (color: string) => void;
}): React.JSX.Element {
  return (
    <div className="flex flex-wrap gap-1.5">
      {colors.map((color) => (
        <button
          key={color}
          type="button"
          aria-label={color}
          onClick={() => onSelect(color)}
          className={`h-6 w-6 rounded-md border transition-transform ${
            selected === color ? "scale-110 border-violet-500 ring-1 ring-violet-500" : "border-black/[.12] dark:border-white/[.2]"
          }`}
          style={{
            backgroundColor: color === "transparent" ? "#fff" : color,
            backgroundImage:
              color === "transparent"
                ? "linear-gradient(45deg, #d4d4d8 25%, transparent 25%), linear-gradient(-45deg, #d4d4d8 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #d4d4d8 75%), linear-gradient(-45deg, transparent 75%, #d4d4d8 75%)"
                : undefined,
            backgroundSize: "6px 6px",
            backgroundPosition: "0 0, 0 3px, 3px -3px, -3px 0",
          }}
        />
      ))}
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">{title}</span>
      {children}
    </div>
  );
}

function SegmentedButtons<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}): React.JSX.Element {
  return (
    <div className="flex gap-1">
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          title={option.label}
          onClick={() => onChange(option.value)}
          className={`min-w-0 flex-1 truncate rounded-md border px-1 py-1 text-xs transition-colors ${
            value === option.value
              ? "border-violet-500 bg-violet-50 text-violet-700 dark:bg-violet-500/10 dark:text-violet-300"
              : "border-black/[.1] text-zinc-600 hover:bg-black/[.04] dark:border-white/[.15] dark:text-zinc-300 dark:hover:bg-white/[.06]"
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function StylePanel({
  style,
  onStyleChange,
  showFillControls,
  showFontSize,
  showRoundness,
  hasSelection,
  selectionCount,
  canGroup,
  canUngroup,
  canAlign,
  canDistribute,
  isLocked,
  onDuplicate,
  onDelete,
  onGroup,
  onUngroup,
  onBringForward,
  onSendBackward,
  onToggleLock,
  onAlign,
  onDistribute,
}: StylePanelProps): React.JSX.Element {
  return (
    <div className="pointer-events-auto flex max-h-[calc(100vh-5rem)] w-52 flex-col gap-4 overflow-y-auto overflow-x-hidden rounded-xl border border-black/[.08] bg-white p-3 shadow-lg dark:border-white/[.145] dark:bg-zinc-900">
      <Section title="Trazo">
        <ColorSwatchRow
          colors={STROKE_COLORS}
          selected={style.strokeColor}
          onSelect={(color) => onStyleChange({ ...style, strokeColor: color })}
        />
      </Section>

      {showFillControls && (
        <>
          <Section title="Relleno">
            <ColorSwatchRow
              colors={BACKGROUND_COLORS}
              selected={style.backgroundColor}
              onSelect={(color) => onStyleChange({ ...style, backgroundColor: color })}
            />
          </Section>

          <Section title="Estilo de relleno">
            <SegmentedButtons
              options={FILL_STYLES}
              value={style.fillStyle}
              onChange={(value) => onStyleChange({ ...style, fillStyle: value })}
            />
          </Section>
        </>
      )}

      <Section title="Grosor">
        <SegmentedButtons
          options={STROKE_WIDTHS}
          value={style.strokeWidth}
          onChange={(value) => onStyleChange({ ...style, strokeWidth: value })}
        />
      </Section>

      <Section title="Estilo de línea">
        <SegmentedButtons
          options={STROKE_STYLES}
          value={style.strokeStyle}
          onChange={(value) => onStyleChange({ ...style, strokeStyle: value })}
        />
      </Section>

      <Section title="Boceto">
        <SegmentedButtons
          options={SLOPPINESS_OPTIONS}
          value={style.sloppiness}
          onChange={(value) => onStyleChange({ ...style, sloppiness: value })}
        />
      </Section>

      {showRoundness && (
        <Section title="Esquinas">
          <SegmentedButtons
            options={[
              { value: "sharp" as const, label: "Agudas" },
              { value: "round" as const, label: "Redondas" },
            ]}
            value={style.roundness}
            onChange={(value) => onStyleChange({ ...style, roundness: value })}
          />
        </Section>
      )}

      <Section title={`Opacidad (${style.opacity}%)`}>
        <input
          type="range"
          min={0}
          max={100}
          step={10}
          value={style.opacity}
          onChange={(event) => onStyleChange({ ...style, opacity: Number(event.target.value) })}
          className="w-full accent-violet-600"
        />
      </Section>

      {showFontSize && (
        <Section title="Tamaño de texto">
          <SegmentedButtons
            options={FONT_SIZES.map((size) => ({ value: size, label: String(size) }))}
            value={style.fontSize}
            onChange={(value) => onStyleChange({ ...style, fontSize: value })}
          />
        </Section>
      )}

      {canAlign && (
        <Section title="Alinear">
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                ["left", AlignLeftIcon, "Izquierda"],
                ["centerH", AlignCenterHorizontalIcon, "Centro horizontal"],
                ["right", AlignRightIcon, "Derecha"],
                ["top", AlignTopIcon, "Arriba"],
                ["middleV", AlignMiddleVerticalIcon, "Centro vertical"],
                ["bottom", AlignBottomIcon, "Abajo"],
              ] as const
            ).map(([edge, Icon, label]) => (
              <button
                key={edge}
                type="button"
                title={label}
                onClick={() => onAlign(edge)}
                className="flex h-8 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              >
                <Icon />
              </button>
            ))}
          </div>
        </Section>
      )}

      {canDistribute && (
        <Section title="Distribuir">
          <div className="flex gap-1">
            <button
              type="button"
              title="Distribuir horizontalmente"
              onClick={() => onDistribute("horizontal")}
              className="flex h-8 flex-1 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              <DistributeHorizontalIcon />
            </button>
            <button
              type="button"
              title="Distribuir verticalmente"
              onClick={() => onDistribute("vertical")}
              className="flex h-8 flex-1 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              <DistributeVerticalIcon />
            </button>
          </div>
        </Section>
      )}

      {hasSelection && (
        <Section title={selectionCount > 1 ? `${selectionCount} elementos` : "Elemento"}>
          <div className="grid grid-cols-4 gap-1">
            <button
              type="button"
              title={isLocked ? "Desbloquear" : "Bloquear"}
              onClick={onToggleLock}
              className="flex h-8 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              {isLocked ? <UnlockIcon /> : <LockIcon />}
            </button>
            <button
              type="button"
              title="Duplicar (Ctrl+D)"
              onClick={onDuplicate}
              disabled={isLocked}
              className="flex h-8 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              <DuplicateIcon />
            </button>
            <button
              type="button"
              title="Traer al frente"
              onClick={onBringForward}
              disabled={isLocked}
              className="flex h-8 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              <BringForwardIcon />
            </button>
            <button
              type="button"
              title="Enviar atrás"
              onClick={onSendBackward}
              disabled={isLocked}
              className="flex h-8 items-center justify-center rounded-md text-zinc-600 hover:bg-black/[.04] disabled:opacity-30 dark:text-zinc-300 dark:hover:bg-white/[.08]"
            >
              <SendBackwardIcon />
            </button>
            <button
              type="button"
              title="Eliminar (Supr)"
              onClick={onDelete}
              disabled={isLocked}
              className="col-span-4 flex h-8 items-center justify-center gap-1 rounded-md text-xs text-red-600 hover:bg-red-50 disabled:opacity-30 dark:text-red-400 dark:hover:bg-red-950/40"
            >
              <TrashIcon /> Eliminar
            </button>
            {canGroup && (
              <button
                type="button"
                title="Agrupar (Ctrl+G)"
                onClick={onGroup}
                className="col-span-2 flex h-8 items-center justify-center gap-1 rounded-md text-xs text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              >
                <GroupIcon /> Agrupar
              </button>
            )}
            {canUngroup && (
              <button
                type="button"
                title="Desagrupar (Ctrl+Shift+G)"
                onClick={onUngroup}
                className="col-span-2 flex h-8 items-center justify-center gap-1 rounded-md text-xs text-zinc-600 hover:bg-black/[.04] dark:text-zinc-300 dark:hover:bg-white/[.08]"
              >
                <UngroupIcon /> Desagrupar
              </button>
            )}
          </div>
        </Section>
      )}
    </div>
  );
}
