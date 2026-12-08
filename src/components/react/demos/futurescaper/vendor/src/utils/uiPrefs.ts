/** Node editor density: 'simplified' or 'detailed'. */
export type EditorDensity = 'simplified' | 'detailed';
/** The draft mode the node editor remembers: the working values of `DraftMode`. */
export type RememberedDraftMode = 'generate' | 'edit';

const KEY_DENSITY = 'fs_ui_density';
const KEY_DRAFT_MODE = 'fs_ui_draft_mode';
const KEY_GUIDED = 'fs_ui_guided';
const KEY_GUIDED_SAVES = 'fs_ui_guided_saves';

/** Guided mode auto-retires after this many saved nodes. */
export const GUIDED_RETIRE_AFTER = 3;

function safeGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Browsers can block storage access.
  }
}

/** Returns the stored density, or 'simplified' when none is stored. */
export function getEditorDensity(): EditorDensity {
  return safeGet(KEY_DENSITY) === 'detailed' ? 'detailed' : 'simplified';
}

/** Returns the stored density, or null when none is stored. */
export function getStoredEditorDensity(): EditorDensity | null {
  const v = safeGet(KEY_DENSITY);
  return v === 'detailed' || v === 'simplified' ? v : null;
}

export function setEditorDensity(density: EditorDensity): void {
  safeSet(KEY_DENSITY, density);
}

export function getRememberedDraftMode(): RememberedDraftMode | null {
  const v = safeGet(KEY_DRAFT_MODE);
  return v === 'generate' || v === 'edit' ? v : null;
}

export function setRememberedDraftMode(mode: RememberedDraftMode): void {
  safeSet(KEY_DRAFT_MODE, mode);
}

const KEY_PREFLIGHT = 'fs_ui_preflight';

/** True unless the pre-flight check was turned off. */
export function isPreflightOn(): boolean {
  return safeGet(KEY_PREFLIGHT) !== 'off';
}

export function setPreflight(on: boolean): void {
  safeSet(KEY_PREFLIGHT, on ? 'on' : 'off');
}

/** True unless guided mode was turned off or `GUIDED_RETIRE_AFTER` nodes were saved. */
export function isGuidedOn(): boolean {
  if (safeGet(KEY_GUIDED) === 'off') return false;
  const saves = Number(safeGet(KEY_GUIDED_SAVES) ?? '0');
  return !(Number.isFinite(saves) && saves >= GUIDED_RETIRE_AFTER);
}

/** Turns guided mode on or off. Turning it on resets the save counter. */
export function setGuided(on: boolean): void {
  safeSet(KEY_GUIDED, on ? 'on' : 'off');
  if (on) safeSet(KEY_GUIDED_SAVES, '0');
}

/** Counts a saved node. Returns true when this save reaches `GUIDED_RETIRE_AFTER`. */
export function recordGuidedSave(): boolean {
  const before = Number(safeGet(KEY_GUIDED_SAVES) ?? '0') || 0;
  const after = before + 1;
  safeSet(KEY_GUIDED_SAVES, String(after));
  return before < GUIDED_RETIRE_AFTER && after >= GUIDED_RETIRE_AFTER;
}
