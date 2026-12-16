"use client";

import { useEffect, useMemo, useState } from "react";
import { CloseIcon, SearchIcon } from "./Icons";
import { filterCloudIconCategories, getCloudIconUrl, loadCloudIconProviders } from "./lib/cloudIcons";
import type { CloudIcon, CloudIconCategory, CloudIconProvider } from "./lib/cloudIcons";

/** Tope de iconos pintados a la vez, para que la lista siga fluida con ~800 iconos por proveedor. */
const MAX_VISIBLE_ICONS: number = 240;

interface CloudIconsPanelProps {
  onInsertIcon: (icon: CloudIcon, provider: CloudIconProvider) => void;
  onClose: () => void;
}

function limitIcons(categories: readonly CloudIconCategory[], limit: number): CloudIconCategory[] {
  const limited: CloudIconCategory[] = [];
  let remaining: number = limit;
  for (const category of categories) {
    if (remaining <= 0) {
      break;
    }
    limited.push({ name: category.name, icons: category.icons.slice(0, remaining) });
    remaining -= category.icons.length;
  }
  return limited;
}

export function CloudIconsPanel({ onInsertIcon, onClose }: CloudIconsPanelProps): React.JSX.Element {
  const [providers, setProviders] = useState<CloudIconProvider[]>([]);
  const [providerId, setProviderId] = useState<string>("aws");
  const [query, setQuery] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    let isActive: boolean = true;
    loadCloudIconProviders()
      .then((loaded: CloudIconProvider[]) => {
        if (isActive) {
          setProviders(loaded);
        }
      })
      .catch((error: unknown) => {
        if (isActive) {
          setErrorMessage(error instanceof Error ? error.message : "No se pudo cargar la galería.");
        }
      });
    return () => {
      isActive = false;
    };
  }, []);

  const provider: CloudIconProvider | undefined = providers.find((candidate) => candidate.id === providerId);
  const filtered: CloudIconCategory[] = useMemo(
    () => filterCloudIconCategories(provider?.categories ?? [], query),
    [provider, query],
  );
  const totalMatches: number = filtered.reduce((sum, category) => sum + category.icons.length, 0);
  const visible: CloudIconCategory[] = useMemo(() => limitIcons(filtered, MAX_VISIBLE_ICONS), [filtered]);

  return (
    <div
      onClick={(event) => event.stopPropagation()}
      className="pointer-events-auto flex h-[min(36rem,calc(100vh-6rem))] w-80 flex-col gap-2 rounded-xl border border-black/[.08] bg-white p-3 text-sm shadow-lg dark:border-white/[.145] dark:bg-zinc-900"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">Galería de iconos</span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar"
          className="rounded-md p-1 text-zinc-500 hover:bg-black/[.04] dark:text-zinc-400 dark:hover:bg-white/[.08]"
        >
          <CloseIcon />
        </button>
      </div>

      <div role="tablist" className="grid grid-cols-3 gap-1 rounded-lg bg-black/[.04] p-1 dark:bg-white/[.06]">
        {providers.map((candidate) => (
          <button
            key={candidate.id}
            type="button"
            role="tab"
            aria-selected={candidate.id === providerId}
            onClick={() => setProviderId(candidate.id)}
            className={`truncate rounded-md px-1.5 py-1 text-xs font-medium transition-colors ${
              candidate.id === providerId
                ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-700 dark:text-zinc-100"
                : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100"
            }`}
          >
            {candidate.label}
          </button>
        ))}
      </div>

      <label className="flex items-center gap-2 rounded-lg border border-black/[.08] px-2 py-1.5 text-zinc-500 focus-within:border-violet-500 dark:border-white/[.145] dark:text-zinc-400">
        <SearchIcon />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Buscar icono..."
          className="min-w-0 flex-1 bg-transparent text-sm text-zinc-900 outline-none placeholder:text-zinc-400 dark:text-zinc-100"
        />
      </label>

      <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto pr-1">
        {errorMessage && <p className="py-2 text-center text-xs text-red-600 dark:text-red-400">{errorMessage}</p>}
        {!errorMessage && providers.length === 0 && (
          <p className="py-2 text-center text-xs text-zinc-500 dark:text-zinc-400">Cargando iconos...</p>
        )}
        {provider && totalMatches === 0 && (
          <p className="py-2 text-center text-xs text-zinc-500 dark:text-zinc-400">Sin resultados.</p>
        )}
        {visible.map((category) => (
          <section key={category.name} className="flex flex-col gap-1.5">
            <h3 className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
              {category.name}
            </h3>
            <div className="grid grid-cols-5 gap-1">
              {category.icons.map((icon) => (
                <button
                  key={icon.file}
                  type="button"
                  title={icon.name}
                  aria-label={`Insertar ${icon.name}`}
                  onClick={() => provider && onInsertIcon(icon, provider)}
                  className="flex aspect-square items-center justify-center rounded-md p-1.5 transition-colors hover:bg-black/[.06] dark:hover:bg-white/[.1]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- SVG estático pequeño; next/image no aporta aquí. */}
                  <img
                    src={getCloudIconUrl(icon)}
                    alt=""
                    loading="lazy"
                    className={`h-full w-full object-contain ${provider?.recolorable ? "dark:invert" : ""}`}
                  />
                </button>
              ))}
            </div>
          </section>
        ))}
        {totalMatches > MAX_VISIBLE_ICONS && (
          <p className="pb-1 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Mostrando {MAX_VISIBLE_ICONS} de {totalMatches}. Escribe para filtrar.
          </p>
        )}
      </div>
    </div>
  );
}
