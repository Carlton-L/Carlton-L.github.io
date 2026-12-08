import type { FutureInput, Consequence, ReportData } from '../types';
import {
  saveFuturescape,
  updateFuturescape,
  updateFuturescapeData,
  PersistenceError,
  type FuturescapeDataPayload,
} from '../api/persistence';
import { dropEmptyConsequences } from './consequenceHygiene';
import { loadDraft, updateDraftCloudSave, getDraftOwner, type CloudSaveState } from './draftStore';
import { reportForExport } from './futurescapeFileExport';
import { fingerprintContent } from './fingerprintContent';

/** 'publish' saves the map as public. */
export type SaveAction = 'save' | 'publish';

/** The content of one save. */
export interface PersistSnapshot {
  input: FutureInput;
  /** Consequences with empty ones already dropped. */
  consequences: Consequence[];
  report: ReportData | null;
  reportFingerprint: string | null;
  layoutNodes: Array<{ id: string; position: { x: number; y: number } }>;
  viewport: { x: number; y: number; zoom: number };
  /** Content fingerprint stored with the cloud identity. */
  fingerprint: string;
}

/**
 * Result of `persistSnapshot`. `conflict`: the server has a newer version (HTTP 409).
 * `unauthenticated`: HTTP 401. `failed.droppedIdentity`: the saved copy was gone and re-creating it failed.
 */
export type PersistOutcome =
  | { kind: 'saved'; cloud: CloudSaveState }
  | { kind: 'conflict'; currentVersion: number }
  | { kind: 'unauthenticated' }
  | { kind: 'failed'; message: string; droppedIdentity: boolean };

/**
 * Saves a snapshot to the dashboard: updates `cloud` in place with a version check,
 * or creates a new entry when there is no `cloud` or the saved copy returns 404.
 * Never throws. `overwriteVersion` is sent in place of `cloud.version` to overwrite a newer copy.
 */
export async function persistSnapshot(args: {
  action: SaveAction;
  cloud: CloudSaveState | null;
  snapshot: PersistSnapshot;
  overwriteVersion?: number;
}): Promise<PersistOutcome> {
  const { action, cloud, snapshot, overwriteVersion } = args;
  const { input, fingerprint } = snapshot;

  const data: FuturescapeDataPayload = {
    version: 1,
    savedAt: new Date().toISOString(),
    input,
    consequences: snapshot.consequences,
    report: reportForExport(snapshot.report),
    reportFingerprint: snapshot.report ? snapshot.reportFingerprint : null,
    mapLayout: { nodes: snapshot.layoutNodes, viewport: snapshot.viewport },
  };
  const common = {
    name: input.title,
    description: input.description.slice(0, 500),
  };
  const createVisibility = action === 'publish' ? 'public' : 'private';

  const createFresh = async (): Promise<CloudSaveState> => {
    const meta = await saveFuturescape({ ...common, data, visibility: createVisibility });
    return {
      id: meta.uniqueID, slug: meta.slug, visibility: createVisibility,
      fingerprint, version: meta.version ?? 1,
    };
  };

  let droppedIdentity = false;
  try {
    if (cloud) {
      try {
        const expectedVersion = overwriteVersion ?? cloud.version;
        const meta = await updateFuturescapeData(cloud.id, { ...common, data, expectedVersion });
        let visibility = cloud.visibility;
        if (action === 'publish' && cloud.visibility !== 'public') {
          await updateFuturescape(cloud.id, { visibility: 'public' });
          visibility = 'public';
        }
        return {
          kind: 'saved',
          cloud: { ...cloud, visibility, fingerprint, version: meta.version ?? (expectedVersion ?? 0) + 1 },
        };
      } catch (err) {
        if (err instanceof PersistenceError && err.status === 409) {
          return { kind: 'conflict', currentVersion: err.currentVersion ?? (cloud.version ?? 0) + 1 };
        }
        const gone = err instanceof PersistenceError
          ? err.status === 404
          : err instanceof Error && /not found|404/i.test(err.message);
        if (!gone) throw err;
        droppedIdentity = true;
        return { kind: 'saved', cloud: await createFresh() };
      }
    }
    return { kind: 'saved', cloud: await createFresh() };
  } catch (err) {
    console.error(`${action} failed:`, err);
    if (err instanceof PersistenceError && err.status === 401) return { kind: 'unauthenticated' };
    return { kind: 'failed', message: err instanceof Error ? err.message : 'Unknown error', droppedIdentity };
  }
}

/** Result of `saveWorkingDraft`. */
export type SaveWorkingDraftResult =
  | { ok: true; cloud: CloudSaveState | null }
  | {
      ok: false;
      /** `disabled`: cloud save is off in this build. `not-ready`: no nodes or no saved layout. `foreign`: the draft belongs to another account. */
      reason: 'disabled' | 'not-ready' | 'foreign' | 'unauthenticated' | 'conflict' | 'failed';
      message: string;
    };

/** True when `VITE_ENABLE_CLOUD_SAVE` is 'true'. */
export const cloudSaveEnabled = () => import.meta.env.VITE_ENABLE_CLOUD_SAVE === 'true';

/** Saves the stored working draft to the dashboard as private and records its cloud identity on the draft. Never throws. */
export async function saveWorkingDraft(): Promise<SaveWorkingDraftResult> {
  if (!cloudSaveEnabled()) {
    return { ok: false, reason: 'disabled', message: 'Saving is not available right now.' };
  }
  const draft = loadDraft();
  if (!draft || draft.consequences.length === 0) {
    return { ok: false, reason: 'not-ready', message: 'There is no map to save.' };
  }
  const owner = getDraftOwner();
  if (draft.ownerId && owner && draft.ownerId !== owner) {
    return { ok: false, reason: 'foreign', message: 'This map belongs to another account.' };
  }

  const consequences = dropEmptyConsequences(draft.consequences);
  const report = draft.report ?? null;
  const fingerprint = fingerprintContent(draft.input, consequences, report);

  if (draft.cloudSave && draft.cloudSave.fingerprint === fingerprint) {
    return { ok: true, cloud: draft.cloudSave };
  }

  const layoutNodes = draft.mapLayout?.nodes ?? [];
  if (layoutNodes.length === 0) {
    return {
      ok: false, reason: 'not-ready',
      message: 'This map is not ready to save from here. Cancel, open it, and press Save.',
    };
  }

  const outcome = await persistSnapshot({
    action: 'save',
    cloud: draft.cloudSave ?? null,
    snapshot: {
      input: draft.input,
      consequences,
      report,
      reportFingerprint: report ? (draft.reportFingerprint ?? null) : null,
      layoutNodes,
      viewport: { x: 0, y: 0, zoom: 1 },
      fingerprint,
    },
  });

  switch (outcome.kind) {
    case 'saved':
      updateDraftCloudSave(outcome.cloud, draft.mapId);
      return { ok: true, cloud: outcome.cloud };
    case 'conflict':
      return {
        ok: false, reason: 'conflict',
        message: 'This map was saved from another device or tab since you opened it. Cancel and press Save on the map to choose which version to keep.',
      };
    case 'unauthenticated':
      return { ok: false, reason: 'unauthenticated', message: 'Sign in to save this map.' };
    case 'failed':
      if (outcome.droppedIdentity) updateDraftCloudSave(null, draft.mapId);
      return { ok: false, reason: 'failed', message: outcome.message };
  }
}
