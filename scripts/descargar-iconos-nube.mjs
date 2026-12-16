#!/usr/bin/env node
// Genera la galería de iconos de /pizarra en public/iconos-nube/.
//
// Fuentes y licencias:
// - AWS: iconos oficiales de arquitectura vía el paquete npm `aws-icons`.
//   Términos de AWS: uso permitido en diagramas de arquitectura.
// - Azure: paquete oficial "Azure Public Service Icons" (Microsoft).
//   Términos de Microsoft: uso permitido en diagramas de arquitectura.
// - Google Cloud: paquete oficial "Google Cloud icons".
//   Términos de Google: uso permitido en diagramas de arquitectura.
// - Kubernetes: icons/svg del repo github.com/kubernetes/community (Apache-2.0).
// - Devicon: paquete npm `devicon` (MIT). Los logos son marcas de sus dueños.
// - Genéricos: paquete npm `lucide-static` (ISC).
// - Marcas: paquete npm `simple-icons` (CC0). Algunos iconos declaran su propia
//   licencia; solo se incluyen los de licencia permisiva o sin licencia
//   declarada, y los que la declaran se citan en LICENCIAS.txt.
//
// Uso:
//   node scripts/descargar-iconos-nube.mjs

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { unzipSync } from "fflate";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = join(ROOT, "public", "iconos-nube");
const NODE_MODULES = join(ROOT, "node_modules");

const AZURE_ZIP_URL = "https://arch-center.azureedge.net/icons/Azure_Public_Service_Icons_V21.zip";
const GCP_ZIP_URL = "https://cloud.google.com/static/icons/files/google-cloud-icons.zip";
const KUBERNETES_TREE_URL = "https://api.github.com/repos/kubernetes/community/git/trees/main?recursive=1";
const KUBERNETES_RAW_BASE = "https://raw.githubusercontent.com/kubernetes/community/main/";

/** Máximo de palabras clave por icono, para que el índice no crezca de más. */
const MAX_KEYWORDS = 10;

/** Carpetas de `aws-icons` que se publican y su nombre de categoría. */
const AWS_CATEGORIES = {
  "architecture-service": "Servicios",
  resource: "Recursos",
  "architecture-group": "Grupos",
  category: "Categorías",
};

/** Carpetas de Kubernetes (icons/svg/...) que se publican y su categoría. */
const KUBERNETES_CATEGORIES = {
  "control_plane_components/labeled": "Plano de control",
  "infrastructure_components/labeled": "Infraestructura",
  "resources/labeled": "Recursos",
  "resources/unlabeled": "Recursos (sin etiqueta)",
};

/** Abreviaturas oficiales de Kubernetes y su nombre completo (para mostrar y buscar). */
const KUBERNETES_NAMES = {
  api: "API Server",
  "c-c-m": "Cloud Controller Manager",
  "c-m": "Controller Manager",
  "k-proxy": "Kube Proxy",
  kubelet: "Kubelet",
  sched: "Scheduler",
  ca: "Certificate Authority",
  "control-plane": "Control Plane",
  etcd: "etcd",
  node: "Node",
  "c-role": "ClusterRole",
  cm: "ConfigMap",
  crb: "ClusterRoleBinding",
  crd: "CustomResourceDefinition",
  cronjob: "CronJob",
  deploy: "Deployment",
  ds: "DaemonSet",
  ep: "Endpoints",
  group: "Group",
  hpa: "HorizontalPodAutoscaler",
  ing: "Ingress",
  job: "Job",
  limits: "LimitRange",
  netpol: "NetworkPolicy",
  ns: "Namespace",
  pod: "Pod",
  psp: "PodSecurityPolicy",
  pv: "PersistentVolume",
  pvc: "PersistentVolumeClaim",
  quota: "ResourceQuota",
  rb: "RoleBinding",
  role: "Role",
  rs: "ReplicaSet",
  sa: "ServiceAccount",
  sc: "StorageClass",
  secret: "Secret",
  sts: "StatefulSet",
  svc: "Service",
  user: "User",
  vol: "Volume",
  vpa: "VerticalPodAutoscaler",
};

/** Variantes de Devicon por orden de preferencia (la "original" conserva los colores de marca). */
const DEVICON_VARIANTS = ["original", "plain", "line", "original-wordmark", "plain-wordmark", "line-wordmark"];

/** Licencias por icono de Simple Icons que se aceptan (sin copyleft, NC, ND ni "custom"). */
const SIMPLE_ICONS_ALLOWED_LICENSES = new Set(["CC0-1.0", "MIT", "Apache-2.0", "BSD-3-Clause", "Unlicense"]);

/** Iconos de Simple Icons con licencia propia, para citarlos en LICENCIAS.txt. */
const simpleIconsAttributions = [];

function slugify(value) {
  return value
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function titleCase(value) {
  return value.replace(/\b\w/g, (char) => char.toUpperCase());
}

/** "AmazonAPIGateway" -> "Amazon API Gateway". */
function splitPascalCase(value) {
  return value.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2");
}

function requirePackageDir(...segments) {
  const path = join(NODE_MODULES, ...segments);
  if (!existsSync(path)) {
    throw new Error(`Falta ${path}. Ejecuta \`npm install\` primero.`);
  }
  return path;
}

async function fetchOk(url) {
  const response = await fetch(url, { headers: { "User-Agent": "pizarra-icon-builder" } });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} al descargar ${url}`);
  }
  return response;
}

async function downloadZip(url) {
  console.log(`Descargando ${url} ...`);
  const response = await fetchOk(url);
  return unzipSync(new Uint8Array(await response.arrayBuffer()));
}

const usedFileNames = new Set();

/**
 * Contenido activo que un SVG servido desde nuestro dominio podría ejecutar si
 * se abre directamente. Los paquetes vienen de terceros: si alguno lo trae, se
 * aborta la generación en lugar de publicarlo.
 */
const ACTIVE_SVG_CONTENT = /<script|<foreignObject|javascript:|\son[a-z]+\s*=|<iframe|<embed|<object/i;

function assertSafeSvg(provider, name, svg) {
  if (ACTIVE_SVG_CONTENT.test(svg)) {
    throw new Error(`SVG con contenido activo rechazado: ${provider} / ${name}`);
  }
}

function writeIcon(provider, category, name, svg, keywords = []) {
  assertSafeSvg(provider, name, svg);
  const baseName = `${slugify(category)}--${slugify(name)}`;
  let fileName = `${baseName}.svg`;
  for (let suffix = 2; usedFileNames.has(`${provider}/${fileName}`); suffix += 1) {
    fileName = `${baseName}-${suffix}.svg`;
  }
  usedFileNames.add(`${provider}/${fileName}`);
  const providerDir = join(OUTPUT_DIR, provider);
  mkdirSync(providerDir, { recursive: true });
  writeFileSync(join(providerDir, fileName), svg);
  const icon = { name, file: `${provider}/${fileName}` };
  const cleanKeywords = [...new Set(keywords.map((keyword) => keyword.toLowerCase()))].slice(0, MAX_KEYWORDS);
  if (cleanKeywords.length > 0) {
    icon.keywords = cleanKeywords;
  }
  return icon;
}

function groupByCategory(entries) {
  const categories = new Map();
  for (const { category, icon } of entries) {
    if (!categories.has(category)) categories.set(category, []);
    categories.get(category).push(icon);
  }
  return [...categories.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "es"))
    .map(([name, icons]) => ({ name, icons: icons.sort((a, b) => a.name.localeCompare(b.name, "es")) }));
}

function buildAws() {
  const iconsDir = requirePackageDir("aws-icons", "icons");
  const entries = [];
  for (const [folder, category] of Object.entries(AWS_CATEGORIES)) {
    const folderPath = join(iconsDir, folder);
    for (const fileName of readdirSync(folderPath).filter((file) => file.endsWith(".svg"))) {
      const name = splitPascalCase(fileName.replace(/\.svg$/, ""));
      const svg = readFileSync(join(folderPath, fileName));
      entries.push({ category, icon: writeIcon("aws", category, name, svg) });
    }
  }
  return { id: "aws", label: "AWS", categories: groupByCategory(entries) };
}

async function buildAzure() {
  const files = await downloadZip(AZURE_ZIP_URL);
  const entries = [];
  for (const [path, data] of Object.entries(files)) {
    // Azure_Public_Service_Icons/Icons/<categoría>/00028-icon-service-Batch-AI.svg
    const match = path.match(/\/Icons\/([^/]+)\/(?:\d+-icon-service-)?([^/]+)\.svg$/i);
    if (!match) continue;
    const category = titleCase(match[1]);
    const name = match[2].replace(/-/g, " ");
    entries.push({ category, icon: writeIcon("azure", category, name, data) });
  }
  return { id: "azure", label: "Azure", categories: groupByCategory(entries) };
}

async function buildGoogleCloud() {
  const files = await downloadZip(GCP_ZIP_URL);
  const entries = [];
  for (const [path, data] of Object.entries(files)) {
    // <producto>/<producto>.svg (el paquete trae además los PNG equivalentes).
    const match = path.match(/([^/]+)\.svg$/i);
    if (!match || path.startsWith("__MACOSX")) continue;
    const name = titleCase(match[1].replace(/[_-]+/g, " "));
    entries.push({ category: "Productos", icon: writeIcon("gcp", "Productos", name, data) });
  }
  return { id: "gcp", label: "Google Cloud", categories: groupByCategory(entries) };
}

async function buildKubernetes() {
  console.log(`Descargando índice de ${KUBERNETES_TREE_URL} ...`);
  const tree = await (await fetchOk(KUBERNETES_TREE_URL)).json();
  const entries = [];
  for (const [folder, category] of Object.entries(KUBERNETES_CATEGORIES)) {
    const prefix = `icons/svg/${folder}/`;
    const paths = tree.tree
      .map((node) => node.path)
      .filter((path) => path.startsWith(prefix) && path.endsWith(".svg") && !path.slice(prefix.length).includes("/"));
    for (const path of paths) {
      const abbreviation = path.slice(prefix.length).replace(/\.svg$/, "");
      const name = KUBERNETES_NAMES[abbreviation] ?? titleCase(abbreviation.replace(/-/g, " "));
      const svg = Buffer.from(await (await fetchOk(`${KUBERNETES_RAW_BASE}${path}`)).arrayBuffer());
      entries.push({ category, icon: writeIcon("kubernetes", category, name, svg, [abbreviation, "k8s"]) });
    }
  }
  return { id: "kubernetes", label: "Kubernetes", categories: groupByCategory(entries) };
}

function buildDevicon() {
  const deviconDir = requirePackageDir("devicon");
  const catalog = JSON.parse(readFileSync(join(deviconDir, "devicon.json"), "utf8"));
  const entries = [];
  for (const technology of catalog) {
    const variant = DEVICON_VARIANTS.find((candidate) =>
      existsSync(join(deviconDir, "icons", technology.name, `${technology.name}-${candidate}.svg`)),
    );
    if (!variant) continue;
    const svg = readFileSync(join(deviconDir, "icons", technology.name, `${technology.name}-${variant}.svg`));
    const keywords = [...(technology.altnames ?? []), ...(technology.tags ?? [])];
    entries.push({
      category: "Tecnologías",
      icon: writeIcon("devicon", "Tecnologías", technology.name, svg, keywords),
    });
  }
  return { id: "devicon", label: "Tecnologías", categories: groupByCategory(entries) };
}

function buildLucide() {
  const lucideDir = requirePackageDir("lucide-static");
  const tags = JSON.parse(readFileSync(join(lucideDir, "tags.json"), "utf8"));
  const entries = [];
  for (const [iconName, iconTags] of Object.entries(tags)) {
    const svgPath = join(lucideDir, "icons", `${iconName}.svg`);
    if (!existsSync(svgPath)) continue;
    // Se quita el comentario de licencia de cada archivo: la licencia ISC
    // se cita en este script y en la cabecera del paquete.
    const svg = readFileSync(svgPath, "utf8").replace(/<!--[\s\S]*?-->\s*/g, "");
    const name = titleCase(iconName.replace(/-/g, " "));
    entries.push({ category: "Genéricos", icon: writeIcon("lucide", "Genéricos", name, svg, iconTags) });
  }
  // `recolorable`: el SVG usa currentColor y toma el color de trazo activo al insertarse.
  return { id: "lucide", label: "Genéricos", recolorable: true, categories: groupByCategory(entries) };
}

function buildSimpleIcons() {
  const simpleIconsDir = requirePackageDir("simple-icons");
  const catalog = JSON.parse(readFileSync(join(simpleIconsDir, "data", "simple-icons.json"), "utf8"));
  const entries = [];
  for (const brand of catalog) {
    const licenseType = brand.license?.type;
    if (licenseType && !SIMPLE_ICONS_ALLOWED_LICENSES.has(licenseType)) continue;
    const svgPath = join(simpleIconsDir, "icons", `${brand.slug}.svg`);
    if (!existsSync(svgPath)) continue;
    // Los SVG vienen sin color: se pinta con el color oficial de la marca.
    const svg = readFileSync(svgPath, "utf8").replace("<svg ", `<svg fill="#${brand.hex}" `);
    const keywords = [brand.slug, ...(brand.aliases?.aka ?? [])];
    entries.push({ category: "Marcas", icon: writeIcon("simpleicons", "Marcas", brand.title, svg, keywords) });
    if (licenseType) {
      simpleIconsAttributions.push(`${brand.title}: ${licenseType} (${brand.source})`);
    }
  }
  return { id: "simpleicons", label: "Marcas", categories: groupByCategory(entries) };
}

rmSync(OUTPUT_DIR, { recursive: true, force: true });
mkdirSync(OUTPUT_DIR, { recursive: true });

const providers = [
  buildAws(),
  await buildAzure(),
  await buildGoogleCloud(),
  await buildKubernetes(),
  buildDevicon(),
  buildLucide(),
  buildSimpleIcons(),
];
writeFileSync(join(OUTPUT_DIR, "manifest.json"), JSON.stringify({ providers }));

// MIT, ISC y Apache-2.0 exigen conservar el aviso de licencia al redistribuir.
const kubernetesLicense = await (await fetchOk(`${KUBERNETES_RAW_BASE}LICENSE`)).text();
writeFileSync(
  join(OUTPUT_DIR, "LICENCIAS.txt"),
  [
    "Iconos de la galería de /pizarra. Cada marca pertenece a su dueño.",
    "",
    "AWS: AWS Architecture Icons. Uso permitido en diagramas de arquitectura (https://aws.amazon.com/architecture/icons/).",
    "Azure: Azure Public Service Icons. Uso permitido en diagramas de arquitectura (https://learn.microsoft.com/azure/architecture/icons/).",
    "Google Cloud: Google Cloud icons. Uso permitido en diagramas de arquitectura (https://cloud.google.com/icons).",
    "",
    "=== Kubernetes icons (https://github.com/kubernetes/community/tree/main/icons) ===",
    kubernetesLicense.trim(),
    "",
    "=== Devicon (https://github.com/devicons/devicon) ===",
    readFileSync(join(requirePackageDir("devicon"), "LICENSE"), "utf8").trim(),
    "",
    "=== Lucide (https://github.com/lucide-icons/lucide) ===",
    readFileSync(join(requirePackageDir("lucide-static"), "LICENSE"), "utf8").trim(),
    "",
    "=== Simple Icons (https://github.com/simple-icons/simple-icons) ===",
    "Paquete publicado bajo CC0-1.0. Los logos son marcas de sus dueños.",
    "Iconos con licencia propia:",
    ...simpleIconsAttributions,
    "",
  ].join("\n"),
);

for (const provider of providers) {
  const total = provider.categories.reduce((sum, category) => sum + category.icons.length, 0);
  console.log(`${provider.label}: ${total} iconos en ${provider.categories.length} categorías.`);
}
