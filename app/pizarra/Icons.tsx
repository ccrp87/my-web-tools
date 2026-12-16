const ICON_PROPS = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none" as const,
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function SelectionIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M5 3l6.5 16 2-6.5L20 10.5 5 3Z" />
    </svg>
  );
}

export function RectangleIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="4" y="5" width="16" height="14" rx="1.5" />
    </svg>
  );
}

export function EllipseIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <ellipse cx="12" cy="12" rx="8" ry="7" />
    </svg>
  );
}

export function LineIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="4" y1="20" x2="20" y2="4" />
    </svg>
  );
}

export function ArrowIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="4" y1="20" x2="19" y2="5" />
      <path d="M11 5h8v8" />
    </svg>
  );
}

export function PencilIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 20l1-4.5L15.5 5 19 8.5 8.5 19 4 20Z" />
      <path d="M13 7l4 4" />
    </svg>
  );
}

export function TextToolIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M5 5h14" />
      <path d="M12 5v14" />
      <path d="M9 19h6" />
    </svg>
  );
}

export function EraserIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M17 3l4 4-9.5 9.5H7L3 12.5 13 3Z" />
      <path d="M7 16.5 11.5 21H18" />
    </svg>
  );
}

export function UndoIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M8 7 4 11l4 4" />
      <path d="M4 11h11a5 5 0 0 1 0 10h-2" />
    </svg>
  );
}

export function RedoIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M16 7l4 4-4 4" />
      <path d="M20 11H9a5 5 0 0 0 0 10h2" />
    </svg>
  );
}

export function ZoomInIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <line x1="15.5" y1="15.5" x2="20" y2="20" />
      <line x1="10.5" y1="7.5" x2="10.5" y2="13.5" />
      <line x1="7.5" y1="10.5" x2="13.5" y2="10.5" />
    </svg>
  );
}

export function ZoomOutIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="10.5" cy="10.5" r="6.5" />
      <line x1="15.5" y1="15.5" x2="20" y2="20" />
      <line x1="7.5" y1="10.5" x2="13.5" y2="10.5" />
    </svg>
  );
}

export function DownloadIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M12 3v12" />
      <path d="M7 10l5 5 5-5" />
      <path d="M5 19h14" />
    </svg>
  );
}

export function LibraryIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="4" y="3" width="12" height="18" rx="1.5" />
      <path d="M16 7h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2" />
      <line x1="8" y1="8" x2="12" y2="8" />
      <line x1="8" y1="12" x2="12" y2="12" />
    </svg>
  );
}

export function TrashIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M4 7h16" />
      <path d="M10 11v6" />
      <path d="M14 11v6" />
      <path d="M6 7l1 13a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-13" />
      <path d="M9 7V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v3" />
    </svg>
  );
}

export function CloseIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

export function GroupIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="8" height="8" rx="1" strokeDasharray="2.5 2" />
      <rect x="13" y="13" width="8" height="8" rx="1" strokeDasharray="2.5 2" />
      <rect x="7" y="7" width="10" height="10" rx="1" />
    </svg>
  );
}

export function UngroupIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="8" height="8" rx="1" />
      <rect x="13" y="13" width="8" height="8" rx="1" />
    </svg>
  );
}

export function BringForwardIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="11" height="11" rx="1.5" />
      <rect x="10" y="10" width="11" height="11" rx="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function SendBackwardIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="10" y="10" width="11" height="11" rx="1.5" />
      <rect x="3" y="3" width="11" height="11" rx="1.5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function DuplicateIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="12" height="12" rx="1.5" />
      <path d="M9 15v4a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-4" />
    </svg>
  );
}

export function DiamondIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M12 3l9 9-9 9-9-9 9-9Z" />
    </svg>
  );
}

export function ImageIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="4" width="18" height="16" rx="1.5" />
      <circle cx="9" cy="10" r="1.75" />
      <path d="M4 17l5.5-5.5a1.5 1.5 0 0 1 2.1 0L17 17" />
      <path d="M14.5 14.5 16 13a1.5 1.5 0 0 1 2.1 0L21 16" />
    </svg>
  );
}

export function FrameToolIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M7 2v18" />
      <path d="M17 4v18" />
      <path d="M2 7h18" />
      <path d="M4 17h18" />
    </svg>
  );
}

export function LockIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="5" y="11" width="14" height="10" rx="1.5" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

export function UnlockIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="5" y="11" width="14" height="10" rx="1.5" />
      <path d="M8 11V7a4 4 0 0 1 7.5-2" />
    </svg>
  );
}

export function AlignLeftIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="4" y1="3" x2="4" y2="21" />
      <rect x="4" y="6" width="10" height="5" />
      <rect x="4" y="14" width="15" height="5" />
    </svg>
  );
}

export function AlignCenterHorizontalIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="12" y1="3" x2="12" y2="21" />
      <rect x="7" y="6" width="10" height="5" />
      <rect x="4.5" y="14" width="15" height="5" />
    </svg>
  );
}

export function AlignRightIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="20" y1="3" x2="20" y2="21" />
      <rect x="10" y="6" width="10" height="5" />
      <rect x="5" y="14" width="15" height="5" />
    </svg>
  );
}

export function AlignTopIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="3" y1="4" x2="21" y2="4" />
      <rect x="6" y="4" width="5" height="10" />
      <rect x="14" y="4" width="5" height="15" />
    </svg>
  );
}

export function AlignMiddleVerticalIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="3" y1="12" x2="21" y2="12" />
      <rect x="6" y="7" width="5" height="10" />
      <rect x="14" y="4.5" width="5" height="15" />
    </svg>
  );
}

export function AlignBottomIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="3" y1="20" x2="21" y2="20" />
      <rect x="6" y="10" width="5" height="10" />
      <rect x="14" y="5" width="5" height="15" />
    </svg>
  );
}

export function DistributeHorizontalIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="4" y1="3" x2="4" y2="21" />
      <line x1="20" y1="3" x2="20" y2="21" />
      <rect x="8" y="8" width="3" height="8" />
      <rect x="13" y="8" width="3" height="8" />
    </svg>
  );
}

export function DistributeVerticalIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <line x1="3" y1="4" x2="21" y2="4" />
      <line x1="3" y1="20" x2="21" y2="20" />
      <rect x="8" y="8" width="8" height="3" />
      <rect x="8" y="13" width="8" height="3" />
    </svg>
  );
}

export function GridIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <rect x="3" y="3" width="18" height="18" rx="1.5" />
      <line x1="3" y1="9" x2="21" y2="9" />
      <line x1="3" y1="15" x2="21" y2="15" />
      <line x1="9" y1="3" x2="9" y2="21" />
      <line x1="15" y1="3" x2="15" y2="21" />
    </svg>
  );
}

export function FitIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M8 3H5a2 2 0 0 0-2 2v3" />
      <path d="M16 3h3a2 2 0 0 1 2 2v3" />
      <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
      <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
      <rect x="8" y="8" width="8" height="8" rx="1" />
    </svg>
  );
}

export function FolderOpenIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v1H5" />
      <path d="M3 8l1.5 11A1.5 1.5 0 0 0 6 20.5h12a1.5 1.5 0 0 0 1.5-1.5L21 11H5a2 2 0 0 0-2 2v-5Z" />
    </svg>
  );
}

export function CloudUploadIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 9a4 4 0 0 1 0 8h-1" />
      <path d="M12 12v8" />
      <path d="M9 15l3-3 3 3" />
    </svg>
  );
}

export function FileIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
      <path d="M14 3v5h5" />
    </svg>
  );
}

export function PlusIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS} width={16} height={16}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </svg>
  );
}

export function ChevronDownIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS} width={14} height={14}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function CloudDownloadIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 9a4 4 0 0 1 0 8h-1" />
      <path d="M12 12v8" />
      <path d="M9 17l3 3 3-3" />
    </svg>
  );
}

export function CloudIconsIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <path d="M7 18a4.5 4.5 0 0 1-.5-8.97A6 6 0 0 1 18 9a4 4 0 0 1 0 8H7Z" />
      <rect x="9" y="11.5" width="2.5" height="2.5" rx="0.5" />
      <rect x="13" y="11.5" width="2.5" height="2.5" rx="0.5" />
    </svg>
  );
}

export function SearchIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M20 20l-4.2-4.2" />
    </svg>
  );
}

/** Logo de Google Drive a color (marca de pizarras guardadas en la nube). */
export function GoogleDriveLogoIcon(): React.JSX.Element {
  return (
    <svg width={14} height={14} viewBox="0 0 87.3 78" aria-hidden="true">
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0 -1.2 4.5h27.5z" fill="#00ac47" />
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
    </svg>
  );
}

/** Disco duro (marca de pizarras guardadas solo en este navegador). */
export function HardDriveIcon(): React.JSX.Element {
  return (
    <svg {...ICON_PROPS} width={14} height={14}>
      <path d="M22 12H2" />
      <path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11Z" />
      <path d="M6 16h.01" />
      <path d="M10 16h.01" />
    </svg>
  );
}
