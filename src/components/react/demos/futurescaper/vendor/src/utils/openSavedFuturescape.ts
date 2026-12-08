import { loadFuturescapeDataWithVersion, type FuturescapeMetadata } from '../api/persistence';
import { DEFAULT_GENERATION_CONFIG } from '../types';
import { saveDraft, newMapId, type WorkingDraft } from './draftStore';
import { migrateConsequenceNodeTypes } from './normalizeNodeType';
import { dropEmptyConsequences } from './consequenceHygiene';
import { fingerprintContent } from './fingerprintContent';
import { mapFingerprint } from './mapFingerprint';

// design: DR-20261130-own-map-continues
/**
 * Loads a saved futurescape and installs it as the working draft, with `cloudSave`
 * set to the saved record so the next save updates it in place.
 */
export async function openSavedFuturescapeForEditing(meta: FuturescapeMetadata): Promise<void> {
  const { payload, version: liveVersion } = await loadFuturescapeDataWithVersion(meta.slug);

  const consequences = migrateConsequenceNodeTypes(payload.consequences ?? []);
  const report = payload.report ?? null;

  const draft: WorkingDraft = {
    version: 1,
    savedAt: new Date().toISOString(),
    input: payload.input,
    generationConfig: DEFAULT_GENERATION_CONFIG,
    manualMode: false,
    consequences,
    ...(payload.mapLayout?.nodes?.length
      ? { mapLayout: { nodes: payload.mapLayout.nodes } }
      : {}),
    report,
    reportFingerprint: payload.reportFingerprint
      ?? (report ? mapFingerprint(consequences) : null),
    simplifiedView: false,
    mapId: newMapId(),
    baselineNodeCount: consequences.length,
    cloudSave: {
      id: meta.uniqueID,
      slug: meta.slug,
      visibility: meta.visibility ?? 'private',
      fingerprint: fingerprintContent(
        payload.input, dropEmptyConsequences(consequences), report,
      ),
      version: liveVersion ?? meta.version ?? 0,
    },
  };
  saveDraft(draft);
}
