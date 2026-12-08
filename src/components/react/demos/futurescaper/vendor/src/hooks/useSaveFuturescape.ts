import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactFlowInstance } from '@xyflow/react';
import type { FutureInput, Consequence, ReportData } from '../types';
import { listMyFuturescapes } from '../api/persistence';
import { useAuth } from '../context/AuthContext';
import { openSignIn } from '../components/SignInModal';
import { dropEmptyConsequences } from '../utils/consequenceHygiene';
import { loadDraft, updateDraftCloudSave, DRAFT_TAKEOVER_EVENT, type CloudSaveState } from '../utils/draftStore';
import { openSavedFuturescapeForEditing } from '../utils/openSavedFuturescape';
import { fingerprintContent } from '../utils/fingerprintContent';
import { persistSnapshot, type PersistSnapshot, type SaveAction } from '../utils/saveWorkingDraft';

export type SavePhase = 'idle' | 'saving' | 'done' | 'error';

export type { SaveAction };

/** A save refused with 409 because the cloud copy has a newer version. */
export interface SaveConflict {
  currentVersion: number;
  action: SaveAction;
}

export interface SaveController {
  phase: SavePhase;
  /** The action of the current or most recent run. */
  lastAction: SaveAction | null;
  errorMessage: string;
  /** Cloud id once the map has been saved. Stored on the working draft. */
  savedId: string | null;
  savedSlug: string | null;
  /** True when the map is unsaved or its content changed since the last save. */
  isDirty: boolean;
  /** True once the map is publicly visible. */
  isPublished: boolean;
  /** True when `VITE_ENABLE_CLOUD_SAVE` is on for this build. */
  publishEnabled: boolean;
  save: () => Promise<boolean>;
  publish: () => Promise<boolean>;
  /** The pending version conflict, or null. */
  conflict: SaveConflict | null;
  /** Resend the last save against the server's current version. */
  overwriteConflict: () => Promise<boolean>;
  /** Opens the cloud copy as the working draft and reloads /map. Local edits are lost. */
  reloadFromCloud: () => Promise<void>;
  dismissConflict: () => void;
}

interface UseSaveFuturescapeArgs {
  input: FutureInput;
  consequences: Consequence[];
  reportData: ReportData | null;
  reactFlowInstanceRef?: React.RefObject<ReactFlowInstance | null>;
  mapId?: string;
}

export { fingerprintContent };

/** Save and publish for the map and report screens. */
export function useSaveFuturescape({
  input,
  consequences,
  reportData,
  reactFlowInstanceRef,
  mapId,
}: UseSaveFuturescapeArgs): SaveController {
  const [phase, setPhase] = useState<SavePhase>('idle');
  const [lastAction, setLastAction] = useState<SaveAction | null>(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [conflict, setConflict] = useState<SaveConflict | null>(null);
  const { refresh: refreshAuth } = useAuth();
  const [cloud, setCloud] = useState<CloudSaveState | null>(() => {
    const d = loadDraft();
    if (!d) return null;
    if (mapId && d.mapId && d.mapId !== mapId) return null;
    return d.cloudSave ?? null;
  });
  const runningRef = useRef(false);
  const doneTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const publishEnabled = import.meta.env.VITE_ENABLE_CLOUD_SAVE === 'true';

  const cleanedConsequences = useMemo(
    () => dropEmptyConsequences(consequences), [consequences],
  );
  const currentFingerprint = useMemo(
    () => fingerprintContent(input, cleanedConsequences, reportData),
    [input, cleanedConsequences, reportData],
  );
  const isDirty = !cloud || cloud.fingerprint !== currentFingerprint;

  const setAndPersistCloud = useCallback((next: typeof cloud) => {
    setCloud(next);
    updateDraftCloudSave(next, mapId);
  }, [mapId]);

  useEffect(() => {
    const onTakeover = () => { if (cloud) updateDraftCloudSave(cloud, mapId); };
    window.addEventListener(DRAFT_TAKEOVER_EVENT, onTakeover);
    return () => window.removeEventListener(DRAFT_TAKEOVER_EVENT, onTakeover);
  }, [cloud, mapId]);

  useEffect(() => {
    const id = cloud?.id;
    if (!id || !publishEnabled) return;
    let alive = true;
    listMyFuturescapes()
      .then((rows) => {
        if (alive && !rows.some((r) => r.uniqueID === id)) setAndPersistCloud(null);
      })
      .catch(() => {});
    return () => { alive = false; };
    // Mount-only: a copy deleted later is caught by the 404 recovery in persistSnapshot.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const buildSnapshot = useCallback(async (): Promise<PersistSnapshot> => {
    const instance = reactFlowInstanceRef?.current ?? null;
    let layoutNodes: Array<{ id: string; position: { x: number; y: number } }>;
    let viewport = { x: 0, y: 0, zoom: 1 };
    if (instance) {
      layoutNodes = instance.getNodes().map((n) => ({ id: n.id, position: n.position }));
      const v = instance.getViewport();
      viewport = { x: v.x, y: v.y, zoom: v.zoom };
    } else {
      layoutNodes = loadDraft()?.mapLayout?.nodes ?? [];
      if (layoutNodes.length === 0) throw new Error('Map not ready');
    }

    return {
      input,
      consequences: cleanedConsequences,
      report: reportData,
      reportFingerprint: loadDraft()?.reportFingerprint ?? null,
      layoutNodes,
      viewport,
      fingerprint: currentFingerprint,
    };
  }, [reactFlowInstanceRef, input, cleanedConsequences, reportData, currentFingerprint]);

  const run = useCallback(
    async (action: SaveAction, opts: { overwriteVersion?: number } = {}): Promise<boolean> => {
      if (!publishEnabled || runningRef.current) return false;
      if (action === 'save' && cloud && !isDirty && opts.overwriteVersion === undefined) return true;
      runningRef.current = true;
      if (doneTimerRef.current) clearTimeout(doneTimerRef.current);
      setLastAction(action);
      setErrorMessage('');
      setConflict(null);
      setPhase('saving');
      try {
        const snapshot = await buildSnapshot();
        const outcome = await persistSnapshot({ action, cloud, snapshot, overwriteVersion: opts.overwriteVersion });

        if (outcome.kind === 'saved') {
          setAndPersistCloud(outcome.cloud);
          setPhase('done');
          doneTimerRef.current = setTimeout(() => setPhase('idle'), 3000);
          return true;
        }
        if (outcome.kind === 'conflict') {
          setConflict({ currentVersion: outcome.currentVersion, action });
          setPhase('idle');
          return false;
        }
        setPhase('error');
        if (outcome.kind === 'unauthenticated') {
          setErrorMessage('Your session expired — sign in to save.');
          void refreshAuth(true);
          openSignIn();
          return false;
        }
        if (outcome.droppedIdentity) setAndPersistCloud(null);
        setErrorMessage(outcome.message);
        return false;
      } catch (err) {
        console.error(`${action} failed:`, err);
        setPhase('error');
        setErrorMessage(err instanceof Error ? err.message : 'Unknown error');
        return false;
      } finally {
        runningRef.current = false;
      }
    },
    [publishEnabled, cloud, isDirty, buildSnapshot, setAndPersistCloud, refreshAuth],
  );

  const save = useCallback(() => run('save'), [run]);
  const publish = useCallback(() => run('publish'), [run]);

  const overwriteConflict = useCallback(async () => {
    if (!conflict) return false;
    return run(conflict.action, { overwriteVersion: conflict.currentVersion });
  }, [conflict, run]);

  const reloadFromCloud = useCallback(async () => {
    if (!cloud) return;
    try {
      await openSavedFuturescapeForEditing({
        uniqueID: cloud.id, slug: cloud.slug, visibility: cloud.visibility, version: conflict?.currentVersion,
      } as Parameters<typeof openSavedFuturescapeForEditing>[0]);
    } catch (err) {
      setPhase('error');
      setErrorMessage(`Couldn't load the saved version: ${err instanceof Error ? err.message : 'unknown error'}`);
      return;
    }
    setConflict(null);
    window.location.assign('/map');
  }, [cloud, conflict]);

  const dismissConflict = useCallback(() => setConflict(null), []);

  return {
    phase,
    lastAction,
    errorMessage,
    savedId: cloud?.id ?? null,
    savedSlug: cloud?.slug ?? null,
    isDirty,
    isPublished: cloud?.visibility === 'public' || cloud?.visibility === 'unlisted',
    publishEnabled,
    save,
    publish,
    conflict,
    overwriteConflict,
    reloadFromCloud,
    dismissConflict,
  };
}
