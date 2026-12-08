import type { FutureInput, Consequence, ReportData } from '../types';
import type { ThumbnailSpec } from '../components/MapThumbnail';
import { GALLERY, findGalleryEntry } from '../data/gallery';
import { migrateConsequenceNodeTypes } from '../utils/normalizeNodeType';

const _raw = (import.meta.env.VITE_FUTURITY_API_URL as string | undefined) || '';
const BACKEND_API = _raw === 'same-origin' ? '' : _raw;

/** The map payload the backend stores as data.json. */
export interface FuturescapeDataPayload {
  version: 1;
  savedAt: string;
  input: FutureInput;
  consequences: Consequence[];
  report: ReportData | null;
  /** Map fingerprint at the time `report` was generated. Absent on older payloads. */
  reportFingerprint?: string | null;
  mapLayout: {
    nodes: Array<{ id: string; position: { x: number; y: number } }>;
    viewport: { x: number; y: number; zoom: number };
  };
}

export type FuturescapeVisibility = 'private' | 'unlisted' | 'public';

/** A saved futurescape's metadata, as the list and detail endpoints return it. */
export interface FuturescapeMetadata {
  uniqueID: string;
  slug: string;
  name: string;
  description: string;
  horizon: string;
  thumbnail_url_light: string;
  thumbnail_url_dark: string;
  node_count: number;
  category_distribution: Record<string, number>;
  /** Absent on legacy and bundled gallery rows. */
  owner_user_id?: string | null;
  visibility?: FuturescapeVisibility;
  /** Compact node-map preview the server builds at save time. */
  thumbnail_spec?: ThumbnailSpec | null;
  /** Optimistic-concurrency counter, bumped by every save in place. Absent means 0. */
  version?: number;
  metadata: {
    status: string;
    created_by: string;
    tags: string[];
    created_at: string;
    updated_at: string;
  };
}

export interface SaveFuturescapeArgs {
  name: string;
  description: string;
  data: FuturescapeDataPayload;
  thumbnailLight?: Blob;
  thumbnailDark?: Blob;
  tags?: string[];
  /** The server defaults to private when omitted. */
  visibility?: FuturescapeVisibility;
}

/** Thrown by the save and update calls with the HTTP status, such as 401 signed out, 404 deleted, or 409 saved elsewhere. */
export class PersistenceError extends Error {
  status: number;
  /** On a 409, the server's current version of the record. */
  currentVersion?: number;
  constructor(message: string, status: number, extra?: { currentVersion?: number }) {
    super(message);
    this.name = 'PersistenceError';
    this.status = status;
    this.currentVersion = extra?.currentVersion;
  }
}

async function throwForResponse(response: Response, fallback: string): Promise<never> {
  const errorData = await response.json().catch(() => ({ detail: 'Unknown error' }));
  const d = errorData?.detail;
  const message = (typeof d === 'object' && d ? d.message : d) || `${fallback}: ${response.status}`;
  const currentVersion = typeof d === 'object' && d && typeof d.current_version === 'number' ? d.current_version : undefined;
  throw new PersistenceError(message, response.status, { currentVersion });
}

/** Saves a new futurescape for the signed-in user. Throws `PersistenceError` on a non-2xx. */
export async function saveFuturescape(args: SaveFuturescapeArgs): Promise<FuturescapeMetadata> {
  const formData = new FormData();

  formData.append('name', args.name);
  formData.append('description', args.description);
  formData.append('data', JSON.stringify(args.data));
  formData.append('tags', (args.tags || []).join(','));
  if (args.visibility) formData.append('visibility', args.visibility);

  if (args.thumbnailLight) {
    formData.append('thumbnail_light', args.thumbnailLight, 'thumbnail-light.png');
  }

  if (args.thumbnailDark) {
    formData.append('thumbnail_dark', args.thumbnailDark, 'thumbnail-dark.png');
  }

  const response = await fetch(`${BACKEND_API}/api/futurescapes/`, {
    method: 'POST',
    body: formData,
    credentials: 'include',
  });

  if (!response.ok) await throwForResponse(response, 'Save failed');

  return response.json();
}

export interface UpdateFuturescapeDataArgs {
  data: FuturescapeDataPayload;
  name?: string;
  description?: string;
  thumbnailLight?: Blob;
  thumbnailDark?: Blob;
  /** The version last loaded or saved. The server answers 409 when it has moved on. Omit to skip the check. */
  expectedVersion?: number;
}

/** Overwrites a saved futurescape's payload and assets in place, keeping its slug and visibility. Throws `PersistenceError` on a non-2xx. */
export async function updateFuturescapeData(
  futurescapeId: string,
  args: UpdateFuturescapeDataArgs,
): Promise<FuturescapeMetadata> {
  const formData = new FormData();
  formData.append('data', JSON.stringify(args.data));
  if (args.name) formData.append('name', args.name);
  if (args.description !== undefined) formData.append('description', args.description);
  if (args.thumbnailLight) formData.append('thumbnail_light', args.thumbnailLight, 'thumbnail-light.png');
  if (args.thumbnailDark) formData.append('thumbnail_dark', args.thumbnailDark, 'thumbnail-dark.png');
  if (typeof args.expectedVersion === 'number') formData.append('expected_version', String(args.expectedVersion));

  const response = await fetch(
    `${BACKEND_API}/api/futurescapes/${encodeURIComponent(futurescapeId)}/data`,
    { method: 'PUT', body: formData, credentials: 'include' },
  );
  if (!response.ok) await throwForResponse(response, 'Save failed');
  return response.json();
}

/** The signed-in user's saved futurescapes, of any visibility. */
export async function listMyFuturescapes(): Promise<FuturescapeMetadata[]> {
  const response = await fetch(`${BACKEND_API}/api/futurescapes/`, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(`Failed to load your futurescapes (${response.status})`);
  }
  return response.json();
}

/** Downloads the signed-in user's account archive (profile, usage and saved futurescapes) as a JSON file. */
export async function downloadMyDataExport(): Promise<void> {
  const response = await fetch(`${BACKEND_API}/api/auth/me/export`, { credentials: 'include' });
  if (!response.ok) {
    throw new Error(`Export failed (${response.status})`);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'futurescaper-my-data.json';
  a.click();
  URL.revokeObjectURL(url);
}

/** Deletes one of the signed-in user's futurescapes. */
export async function deleteMyFuturescape(futurescapeId: string): Promise<void> {
  const response = await fetch(`${BACKEND_API}/api/futurescapes/${encodeURIComponent(futurescapeId)}`, {
    method: 'DELETE',
    credentials: 'include',
  });
  if (!response.ok) {
    throw new Error(`Delete failed (${response.status})`);
  }
}

/** Filters for `listFuturescapes`. */
export interface BrowseParams {
  tag?: string;
  /** Search on name/description. */
  q?: string;
  sort?: 'newest' | 'popular';
  /** Only items published within the recency window. */
  recent?: boolean;
}

/**
 * Published futurescapes: the bundled gallery first, then backend results with gallery slugs removed.
 * A search `q` also filters the gallery entries. Returns the gallery alone when the backend fails.
 */
export async function listFuturescapes(params: BrowseParams = {}): Promise<FuturescapeMetadata[]> {
  const staticItems = GALLERY.map((g) => g.meta);

  try {
    const qs = new URLSearchParams();
    if (params.tag) qs.set('tag', params.tag);
    if (params.q) qs.set('q', params.q);
    if (params.sort) qs.set('sort', params.sort);
    if (params.recent) qs.set('recent', 'true');
    const url = `${BACKEND_API}/api/public/futurescapes/${qs.toString() ? '?' + qs : ''}`;
    const response = await fetch(url);
    if (!response.ok) return staticItems;
    const backendItems = (await response.json()) as FuturescapeMetadata[];
    const staticSlugs = new Set(staticItems.map((s) => s.slug));
    const q = (params.q || '').trim().toLowerCase();
    const seeds = q
      ? staticItems.filter((s) => `${s.name} ${s.description}`.toLowerCase().includes(q))
      : staticItems;
    return [...seeds, ...backendItems.filter((b) => !staticSlugs.has(b.slug))];
  } catch {
    return staticItems;
  }
}

/** Records a view of a published futurescape for the popular sort. Never throws. */
export async function recordFuturescapeView(slug: string): Promise<void> {
  try {
    await fetch(`${BACKEND_API}/api/public/futurescapes/${encodeURIComponent(slug)}/view`, { method: 'POST' });
  } catch {
    /* ignored */
  }
}

/** Flags a published futurescape for review. Returns whether the server held it. */
export async function reportFuturescape(slug: string): Promise<{ held: boolean }> {
  const response = await fetch(`${BACKEND_API}/api/public/futurescapes/${encodeURIComponent(slug)}/report`, {
    method: 'POST',
  });
  if (!response.ok) throw new Error(`Report failed (${response.status})`);
  const data = (await response.json()) as { held?: boolean };
  return { held: !!data.held };
}

/** A published futurescape's metadata by slug. */
export async function getFuturescapeMetadata(slug: string): Promise<FuturescapeMetadata> {
  const response = await fetch(`${BACKEND_API}/api/public/futurescapes/${slug}`);

  if (!response.ok) {
    throw new Error(`Futurescape not found: ${response.status}`);
  }

  return response.json();
}

/** The payload of a futurescape by slug, as `loadFuturescapeDataWithVersion` loads it. */
export async function loadFuturescapeData(slug: string): Promise<FuturescapeDataPayload> {
  return (await loadFuturescapeDataWithVersion(slug)).payload;
}

/**
 * Loads a futurescape's payload by slug, with its current version from `X-Futurescape-Version` (null when absent).
 * Bundled gallery entries resolve without a request. Otherwise tries the owner endpoint, then the public one.
 */
export async function loadFuturescapeDataWithVersion(
  slug: string,
): Promise<{ payload: FuturescapeDataPayload; version: number | null }> {
  const galleryEntry = findGalleryEntry(slug);
  if (galleryEntry) return { payload: galleryEntry.payload, version: null };

  // The owner endpoint serves any visibility with sourceText; the public one serves published maps with sourceText redacted.
  let response: Response | null = null;
  try {
    const owned = await fetch(
      `${BACKEND_API}/api/futurescapes/by-slug/${encodeURIComponent(slug)}/data`,
      { credentials: 'include' },
    );
    if (owned.ok) response = owned;
  } catch {
    /* falls through to the public read */
  }

  if (!response) {
    response = await fetch(`${BACKEND_API}/api/public/futurescapes/${slug}/data`);
  }

  if (!response.ok) {
    throw new Error(`Futurescape data not found: ${response.status}`);
  }

  const payload = (await response.json()) as FuturescapeDataPayload;
  if (Array.isArray(payload.consequences)) {
    payload.consequences = migrateConsequenceNodeTypes(payload.consequences);
  }
  const raw = response.headers.get('X-Futurescape-Version');
  const version = raw !== null && raw !== '' && Number.isFinite(Number(raw)) ? Number(raw) : null;
  return { payload, version };
}

/** A futurescape's thumbnail URL on the backend, or the data URI for a bundled gallery entry. */
export function getThumbnailUrl(slug: string, mode: 'light' | 'dark' = 'light'): string {
  const galleryEntry = findGalleryEntry(slug);
  if (galleryEntry) return galleryEntry.meta.thumbnail_url_light;
  return `${BACKEND_API}/api/public/futurescapes/${slug}/thumbnail/${mode}`;
}

/** Updates a futurescape's metadata. Throws `PersistenceError` on a non-2xx. */
export async function updateFuturescape(
  futurescapeId: string,
  updates: { name?: string; description?: string; visibility?: FuturescapeVisibility; tags?: string[] },
): Promise<FuturescapeMetadata> {
  const response = await fetch(`${BACKEND_API}/api/futurescapes/${futurescapeId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(updates),
  });

  if (!response.ok) {
    await throwForResponse(response, 'Update failed');
  }

  return response.json();
}
