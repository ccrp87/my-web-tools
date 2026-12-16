/**
 * Galería de iconos (AWS, Azure, Google Cloud, Kubernetes, Devicon, Lucide y Simple Icons).
 * Los SVG y el índice se generan con `node scripts/descargar-iconos-nube.mjs` en public/iconos-nube/.
 */

const ICONS_BASE_PATH: string = "/iconos-nube";

export interface CloudIcon {
  name: string;
  file: string;
  /** Sinónimos y etiquetas que también se usan en la búsqueda. */
  keywords?: string[];
}

export interface CloudIconCategory {
  name: string;
  icons: CloudIcon[];
}

export interface CloudIconProvider {
  id: string;
  label: string;
  /** Sus SVG usan `currentColor` y toman el color de trazo activo al insertarse. */
  recolorable?: boolean;
  categories: CloudIconCategory[];
}

interface CloudIconManifest {
  providers: CloudIconProvider[];
}

export function getCloudIconUrl(icon: CloudIcon): string {
  return `${ICONS_BASE_PATH}/${icon.file}`;
}

let manifestPromise: Promise<CloudIconProvider[]> | null = null;

/** Carga el índice una sola vez por sesión. */
export function loadCloudIconProviders(): Promise<CloudIconProvider[]> {
  if (!manifestPromise) {
    manifestPromise = fetch(`${ICONS_BASE_PATH}/manifest.json`)
      .then((response: Response) => {
        if (!response.ok) {
          throw new Error("No se encontró la galería de iconos. Ejecuta scripts/descargar-iconos-nube.mjs.");
        }
        return response.json() as Promise<CloudIconManifest>;
      })
      .then((manifest: CloudIconManifest) => manifest.providers)
      .catch((error: unknown) => {
        manifestPromise = null;
        throw error;
      });
  }
  return manifestPromise;
}

/** Filtra por texto (sin distinguir mayúsculas ni tildes) y descarta categorías vacías. */
export function filterCloudIconCategories(
  categories: readonly CloudIconCategory[],
  query: string,
): CloudIconCategory[] {
  const normalize = (value: string): string =>
    value.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
  const needle: string = normalize(query.trim());
  if (!needle) {
    return [...categories];
  }
  return categories
    .map((category) => ({
      name: category.name,
      icons: category.icons.filter((icon) =>
        normalize(`${icon.name} ${category.name} ${(icon.keywords ?? []).join(" ")}`).includes(needle),
      ),
    }))
    .filter((category) => category.icons.length > 0);
}

/** Sustituye `currentColor` por un color concreto (una imagen no hereda el color del documento). */
export function applySvgColor(svg: string, color: string): string {
  return svg.replace(/currentColor/g, color);
}

/**
 * Descarga el SVG y lo devuelve como data URL, para que la pizarra quede
 * autocontenida (exportación SVG/JSON y subida a Google Drive incluidas).
 * Si se indica `color`, se aplica a los iconos que usan `currentColor`.
 */
export async function fetchCloudIconAsDataUrl(icon: CloudIcon, color?: string): Promise<string> {
  const response: Response = await fetch(getCloudIconUrl(icon));
  if (!response.ok) {
    throw new Error(`No se pudo cargar el icono ${icon.name}.`);
  }
  const rawSvg: string = await response.text();
  const svg: string = color ? applySvgColor(rawSvg, color) : rawSvg;
  const bytes: Uint8Array = new TextEncoder().encode(svg);
  let binary: string = "";
  bytes.forEach((byte: number) => {
    binary += String.fromCharCode(byte);
  });
  return `data:image/svg+xml;base64,${btoa(binary)}`;
}
