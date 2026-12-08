import type {
  FutureInput,
  Consequence,
  ReportData,
  GenerationConfig,
} from '../types';
import { migrateConsequenceNodeTypes } from './normalizeNodeType';
import { dropEmptyConsequences } from './consequenceHygiene';
import type { CitationSource } from './citations';

const KEY = 'futurescaper:draft:v1';

export interface WorkingDraft {
  version: 1;
  savedAt: string;
  input: FutureInput;
  generationConfig: GenerationConfig;
  manualMode: boolean;
  /** Generated or imported consequences, action nodes included. Empty before generation. */
  consequences: Consequence[];
  /** Node positions to restore on load. */
  mapLayout?: { nodes: Array<{ id: string; position: { x: number; y: number } }> };
  report?: ReportData | null;
  /** Map fingerprint when `report` was generated. */
  reportFingerprint?: string | null;
  /** Simplified node view with metrics hidden. Absent means derive it from `manualMode`. */
  simplifiedView?: boolean;
  /** Client map id sent with generate, expand and ideas requests. */
  mapId?: string;
  /** Node cap this map was upgraded to. Null or absent when never upgraded. */
  mapUpgradedCap?: number | null;
  /** False when the automatic build was interrupted. Absent counts as complete. Local only. */
  generationComplete?: boolean;
  /** Maps the [R#] and [D#] tags in `input.sourceText` to titles and urls. Local only. */
  citationSources?: CitationSource[];
  /** When true, the initial generation is capped at the limited node size. */
  capAtLimited?: boolean;
  /** Number of nodes adopted from a branched map, share link or import. The node cap counts nodes above it. */
  baselineNodeCount?: number;
  /** First-order consequences accepted on the pre-flight card, used once by the initial build. */
  seedFirstOrder?: Consequence[];
  /** Cloud record this draft saves to. Absent until the first save. */
  cloudSave?: CloudSaveState | null;
  /** Tab id of the last writer. Local only. */
  ownerTab?: string;
  /** Account that last saved this draft while signed in. Absent for anonymous work. Local only. */
  ownerId?: string;
}

let currentOwnerId: string | null = null;
/** Sets the account id stamped onto later draft writes. Null stamps nothing. */
export function setDraftOwner(userId: string | null): void {
  currentOwnerId = userId;
}
export function getDraftOwner(): string | null {
  return currentOwnerId;
}

/** True when the stored draft has an `ownerId` other than `userId`. */
export function isDraftForeignTo(userId: string): boolean {
  const d = loadDraft();
  return !!d?.ownerId && d.ownerId !== userId;
}

const TAB_KEY = 'futurescaper:tab:v1';
let tabIdCache: string | null = null;
/** Returns this tab's id, kept in sessionStorage. */
export function getTabId(): string {
  if (tabIdCache) return tabIdCache;
  try {
    const existing = sessionStorage.getItem(TAB_KEY);
    if (existing) { tabIdCache = existing; return existing; }
    const fresh = `t-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    sessionStorage.setItem(TAB_KEY, fresh);
    tabIdCache = fresh;
    return fresh;
  } catch {
    tabIdCache = tabIdCache ?? `t-mem-${Math.random().toString(36).slice(2, 8)}`;
    return tabIdCache;
  }
}

/** localStorage key of the working draft. */
export const DRAFT_STORAGE_KEY = 'futurescaper:draft:v1';
/** Window event fired when this tab re-installs its map as the working draft. */
export const DRAFT_TAKEOVER_EVENT = 'fs:draft-takeover';

/**
 * True when the stored draft is a different map than `expectMapId`, or is gone.
 * A stored draft without a `mapId` is compared by its writer's tab id.
 * @param expectMapId The mapId this tab loaded. Undefined always returns false.
 */
export function isDraftSuperseded(expectMapId: string | undefined): boolean {
  if (!expectMapId) return false;
  const d = loadDraft();
  if (!d) return true;
  if (d.mapId) return d.mapId !== expectMapId;
  return !!d.ownerTab && d.ownerTab !== getTabId();
}

/** Applies `patch` to the stored draft when it is still `expectMapId`. Returns false and writes nothing otherwise. */
export function patchDraftIfCurrent(
  expectMapId: string | undefined,
  patch: (d: WorkingDraft) => WorkingDraft,
): boolean {
  const d = loadDraft();
  if (!d) return false;
  if (expectMapId && d.mapId && d.mapId !== expectMapId) return false;
  saveDraft({ ...patch(d), savedAt: new Date().toISOString() });
  return true;
}

/** Identity of the cloud record a draft saves to. */
export interface CloudSaveState {
  id: string;
  slug: string;
  visibility: 'private' | 'unlisted' | 'public';
  /** Fingerprint of input, consequences and report at the last save. */
  fingerprint: string;
  /** Server version at the last load or save. When absent the next save skips the version check. */
  version?: number;
}

/** Sets the stored draft's `cloudSave`. With `expectMapId`, skips the write and returns false when the stored draft is another map. */
export function updateDraftCloudSave(cloudSave: CloudSaveState | null, expectMapId?: string): boolean {
  const d = loadDraft();
  if (!d) return false;
  if (expectMapId && d.mapId && d.mapId !== expectMapId) return false;
  saveDraft({ ...d, cloudSave });
  return true;
}

/** Returns a new client-side map id. */
export function newMapId(): string {
  return `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Overwrites the stored draft, dropping empty consequences. Never throws. */
export function saveDraft(draft: WorkingDraft): void {
  try {
    const clean: WorkingDraft = {
      ...draft,
      consequences: dropEmptyConsequences(draft.consequences),
      ownerTab: getTabId(),
      ...(currentOwnerId ? { ownerId: currentOwnerId } : {}),
    };
    localStorage.setItem(KEY, JSON.stringify(clean));
  } catch (err) {
    console.warn('[draftStore] failed to save draft:', err);
  }
}

/** Returns the stored draft with node types migrated, or null when missing or unreadable. */
export function loadDraft(): WorkingDraft | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as WorkingDraft;
    if (!parsed || parsed.version !== 1 || !parsed.input) return null;
    if (Array.isArray(parsed.consequences)) {
      parsed.consequences = migrateConsequenceNodeTypes(parsed.consequences);
    }
    return parsed;
  } catch {
    return null;
  }
}

/** Returns the stored draft's title and node count, or null when it has no consequences. */
export function loadResumableMap(): { title: string; nodeCount: number } | null {
  const d = loadDraft();
  if (!d || !Array.isArray(d.consequences) || d.consequences.length === 0) return null;
  return {
    title: d.input?.title?.trim() || 'Untitled map',
    nodeCount: d.consequences.length,
  };
}

/** Removes the stored draft. */
export function clearDraft(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Browsers can block storage access.
  }
}

const SEED_KEY = 'futurescaper:seed:v1';

/** A prefilled idea handed to the create form through sessionStorage. */
export interface ScenarioSeed {
  title: string;
  description: string;
}

export function saveSeed(seed: ScenarioSeed): void {
  try {
    sessionStorage.setItem(SEED_KEY, JSON.stringify(seed));
  } catch {
    // Browsers can block storage access.
  }
}

export function loadSeed(): ScenarioSeed | null {
  try {
    const raw = sessionStorage.getItem(SEED_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ScenarioSeed;
    return parsed && parsed.title ? parsed : null;
  } catch {
    return null;
  }
}

export function clearSeed(): void {
  try {
    sessionStorage.removeItem(SEED_KEY);
  } catch {
    // Browsers can block storage access.
  }
}
