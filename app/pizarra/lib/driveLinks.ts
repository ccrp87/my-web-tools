/**
 * Vínculos pizarra ↔ archivo de Drive, con la cuenta de Google dueña del
 * archivo. Una pizarra sin vínculo es local y se muestra con cualquier cuenta;
 * una vinculada solo se muestra con su cuenta.
 */

export interface DriveLink {
  fileId: string;
  /** Email de la cuenta dueña; `null` en vínculos antiguos aún sin cuenta asignada. */
  account: string | null;
}

export type DriveLinks = Readonly<Record<string, DriveLink>>;

/** Acepta el formato antiguo (`boardId → fileId`) y el nuevo (`boardId → DriveLink`). */
export function parseDriveLinks(raw: unknown): Record<string, DriveLink> {
  if (typeof raw !== "object" || raw === null) {
    return {};
  }
  const links: Record<string, DriveLink> = {};
  for (const [boardId, value] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof value === "string") {
      links[boardId] = { fileId: value, account: null };
    } else if (typeof value === "object" && value !== null && typeof (value as DriveLink).fileId === "string") {
      const account: unknown = (value as DriveLink).account;
      links[boardId] = { fileId: (value as DriveLink).fileId, account: typeof account === "string" ? account : null };
    }
  }
  return links;
}

/** Asigna a `account` los vínculos que aún no tienen cuenta. Devuelve `null` si no cambia nada. */
export function claimUnownedLinks(links: DriveLinks, account: string): Record<string, DriveLink> | null {
  let changed: boolean = false;
  const claimed: Record<string, DriveLink> = {};
  for (const [boardId, link] of Object.entries(links)) {
    if (link.account === null) {
      changed = true;
      claimed[boardId] = { ...link, account };
    } else {
      claimed[boardId] = link;
    }
  }
  return changed ? claimed : null;
}

/** ¿El vínculo es de la cuenta conectada (o aún no tiene cuenta)? */
export function belongsToAccount(link: DriveLink, accountEmail: string | null): boolean {
  return link.account === null || link.account === accountEmail;
}

/** Una pizarra se muestra si es local o si su archivo de Drive es de la cuenta conectada. */
export function isBoardVisible(boardId: string, links: DriveLinks, accountEmail: string | null): boolean {
  const link: DriveLink | undefined = links[boardId];
  return link === undefined || belongsToAccount(link, accountEmail);
}

/** `boardId → fileId` solo de los vínculos de la cuenta conectada. */
export function fileIdsForAccount(links: DriveLinks, accountEmail: string | null): Record<string, string> {
  const fileIds: Record<string, string> = {};
  for (const [boardId, link] of Object.entries(links)) {
    if (belongsToAccount(link, accountEmail)) {
      fileIds[boardId] = link.fileId;
    }
  }
  return fileIds;
}
