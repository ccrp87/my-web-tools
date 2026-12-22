import { textoVersion } from "./versiones";
import type { AppConVersion } from "./versiones";

interface EtiquetaVersionProps {
  app: AppConVersion;
}

/** Versión de la app, pequeña y fija en la parte inferior; no tapa clics. */
export function EtiquetaVersion({ app }: EtiquetaVersionProps): React.JSX.Element {
  return (
    <div
      aria-label={`Versión ${textoVersion(app)}`}
      className="pointer-events-none fixed bottom-1 left-1/2 z-40 -translate-x-1/2 select-none rounded-full bg-background/80 px-2 py-0.5 font-mono text-[10px] text-zinc-500 backdrop-blur-sm dark:text-zinc-400"
    >
      {app} {textoVersion(app)}
    </div>
  );
}
