import type {
  Sentiment,
  STEEPCategory,
  ConsequenceOrder,
  Horizon,
  TimeFrame,
  Probability,
  GeographicScope,
  Importance,
  NodeType,
  Effort,
  Stance,
  Consequence,
  FutureInput,
  ReportData,
  NodeNote,
} from '../types';
import { NOTE_LIMITS, isOutputLanguage } from '../types';

const SENTIMENTS: Sentiment[] = ['positive', 'negative', 'neutral'];
const CATEGORIES: STEEPCategory[] = [
  'social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical',
];
const ORDERS: ConsequenceOrder[] = [1, 2, 3, 4, 5];
const HORIZONS: Horizon[] = ['near', 'medium', 'far'];
const TIMEFRAMES: TimeFrame[] = ['immediate', 'short-term', 'long-term'];
const PROBABILITIES: Probability[] = ['probable', 'plausible', 'possible'];
const SCOPES: GeographicScope[] = ['local', 'regional', 'global'];
const IMPORTANCES: Importance[] = ['critical', 'high', 'medium', 'low'];
const EFFORTS: Effort[] = ['low', 'medium', 'high'];
const STANCES: Stance[] = ['prepare', 'respond'];
const NODE_TYPES: readonly string[] = ['consequence', 'solution', 'idea', 'action'];
const VERBOSITIES: ('concise' | 'detailed')[] = ['concise', 'detailed'];

/** Highest schema version this validator accepts. */
export const SUPPORTED_VERSION = 1;

/** Saved node positions and viewport from an imported file. */
export interface ImportMapLayout {
  nodes: Array<{ id: string; position: { x: number; y: number } }>;
  viewport?: { x: number; y: number; zoom: number };
}

/** A validated, normalized import. */
export interface ValidatedImport {
  input: FutureInput;
  consequences: Consequence[];
  /** Report from the file. Absent when the file has none or it is malformed. */
  report?: ReportData | null;
  reportFingerprint?: string | null;
  /** Node positions from the file, when it has any. */
  mapLayout?: ImportMapLayout;
}

export type ValidationResult =
  | { ok: true; data: ValidatedImport }
  | { ok: false; reason: string };

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function isString(v: unknown): v is string {
  return typeof v === 'string';
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.length > 0;
}

function inSet<T>(values: readonly T[], v: unknown): v is T {
  return (values as readonly unknown[]).includes(v);
}

function parseInput(raw: unknown): FutureInput | string {
  if (!isObject(raw)) return 'input must be an object';
  if (!isNonEmptyString(raw.title)) return 'input.title must be a non-empty string';
  if (!isString(raw.description)) return 'input.description must be a string';
  if (!inSet(HORIZONS, raw.horizon)) return `input.horizon must be one of ${HORIZONS.join(', ')}`;

  const out: FutureInput = {
    title: raw.title,
    description: raw.description,
    horizon: raw.horizon,
  };

  if (raw.perspective !== undefined) {
    if (!isString(raw.perspective)) return 'input.perspective must be a string when present';
    out.perspective = raw.perspective;
  }
  if (raw.sourceText !== undefined) {
    if (!isString(raw.sourceText)) return 'input.sourceText must be a string when present';
    out.sourceText = raw.sourceText;
  }
  if (raw.sourceUrl !== undefined) {
    if (!isString(raw.sourceUrl)) return 'input.sourceUrl must be a string when present';
    out.sourceUrl = raw.sourceUrl;
  }
  if (raw.verbosity !== undefined) {
    if (!inSet(VERBOSITIES, raw.verbosity)) return `input.verbosity must be one of ${VERBOSITIES.join(', ')}`;
    out.verbosity = raw.verbosity;
  }
  if (isOutputLanguage(raw.language)) out.language = raw.language;

  return out;
}

function parseConsequence(raw: unknown, idx: number): Consequence | string {
  if (!isObject(raw)) return `consequences[${idx}] must be an object`;
  if (!isNonEmptyString(raw.id)) return `consequences[${idx}].id must be a non-empty string`;
  if (!isString(raw.text)) return `consequences[${idx}].text must be a string`;
  if (!inSet(SENTIMENTS, raw.sentiment)) return `consequences[${idx}].sentiment is invalid`;
  if (!inSet(CATEGORIES, raw.category)) return `consequences[${idx}].category is invalid`;
  if (!inSet(ORDERS, raw.order)) return `consequences[${idx}].order must be 1-5`;

  if (!Array.isArray(raw.parentIds)) return `consequences[${idx}].parentIds must be an array`;
  for (const pid of raw.parentIds) {
    if (!isString(pid)) return `consequences[${idx}].parentIds entries must be strings`;
  }

  const out: Consequence = {
    id: raw.id,
    text: raw.text,
    sentiment: raw.sentiment,
    category: raw.category,
    order: raw.order,
    parentIds: raw.parentIds as string[],
  };

  if (raw.title !== undefined) {
    if (!isString(raw.title)) return `consequences[${idx}].title must be a string when present`;
    out.title = raw.title;
  }
  if (raw.timeFrame !== undefined) {
    if (!inSet(TIMEFRAMES, raw.timeFrame)) return `consequences[${idx}].timeFrame is invalid`;
    out.timeFrame = raw.timeFrame;
  }
  if (raw.probability !== undefined) {
    if (!inSet(PROBABILITIES, raw.probability)) return `consequences[${idx}].probability is invalid`;
    out.probability = raw.probability;
  }
  if (raw.geographicScope !== undefined) {
    if (!inSet(SCOPES, raw.geographicScope)) return `consequences[${idx}].geographicScope is invalid`;
    out.geographicScope = raw.geographicScope;
  }
  if (raw.importance !== undefined) {
    if (!inSet(IMPORTANCES, raw.importance)) return `consequences[${idx}].importance is invalid`;
    out.importance = raw.importance;
  }
  if (raw.nodeType !== undefined) {
    if (!inSet(NODE_TYPES, raw.nodeType)) return `consequences[${idx}].nodeType is invalid`;
    out.nodeType = (raw.nodeType === 'consequence' ? 'consequence' : 'action') as NodeType;
  }
  if (raw.effort !== undefined) {
    if (!inSet(EFFORTS, raw.effort)) return `consequences[${idx}].effort is invalid`;
    out.effort = raw.effort;
  }
  if (raw.stance !== undefined) {
    if (!inSet(STANCES, raw.stance)) return `consequences[${idx}].stance is invalid`;
    out.stance = raw.stance;
  }
  if (raw.isManual !== undefined) {
    if (typeof raw.isManual !== 'boolean') return `consequences[${idx}].isManual must be a boolean`;
    out.isManual = raw.isManual;
  }
  if (raw.byUser !== undefined) {
    if (raw.byUser !== 'written' && raw.byUser !== 'edited') return `consequences[${idx}].byUser is invalid`;
    out.byUser = raw.byUser;
  }
  if (raw.pinned !== undefined) {
    if (typeof raw.pinned !== 'boolean') return `consequences[${idx}].pinned must be a boolean`;
    out.pinned = raw.pinned;
  }
  if (raw.expandedAt !== undefined) {
    if (typeof raw.expandedAt !== 'number') return `consequences[${idx}].expandedAt must be a number`;
    out.expandedAt = raw.expandedAt;
  }
  if (raw.notes !== undefined) {
    const cleaned = sanitizeNotes(raw.notes);
    if (cleaned.length > 0) out.notes = cleaned;
  }

  return out;
}

const NOTE_KINDS = new Set(['link', 'doc', 'text']);
const NOTE_SOURCES = new Set(['user', 'research', 'ai']);
const HTTP_URL = /^https?:\/\//i;

/** Returns the valid node notes from `raw`, with long fields truncated and the list capped per node. */
export function sanitizeNotes(raw: unknown): NodeNote[] {
  if (!Array.isArray(raw)) return [];
  const out: NodeNote[] = [];
  for (const item of raw) {
    if (out.length >= NOTE_LIMITS.perNode) break;
    if (!isObject(item)) continue;
    const kind = NOTE_KINDS.has(item.kind as string) ? (item.kind as NodeNote['kind']) : null;
    const title = typeof item.title === 'string' ? item.title.trim() : '';
    if (!kind || !title) continue;
    const source = NOTE_SOURCES.has(item.source as string) ? (item.source as NodeNote['source']) : 'user';
    const note: NodeNote = {
      id: isNonEmptyString(item.id) ? item.id.slice(0, 100) : `note-${Date.now()}-${out.length}`,
      kind,
      title: title.slice(0, NOTE_LIMITS.title),
      source,
      addedAt: typeof item.addedAt === 'number' ? item.addedAt : Date.now(),
    };
    if (typeof item.url === 'string' && HTTP_URL.test(item.url)) {
      note.url = item.url.slice(0, NOTE_LIMITS.url);
    }
    if (kind === 'link' && !note.url) continue;
    if (typeof item.quote === 'string' && item.quote.trim()) note.quote = item.quote.trim().slice(0, NOTE_LIMITS.quote);
    if (typeof item.comment === 'string' && item.comment.trim()) note.comment = item.comment.trim().slice(0, NOTE_LIMITS.comment);
    out.push(note);
  }
  return out;
}

function findCycle(consequences: Consequence[]): string | null {
  const byId = new Map<string, Consequence>();
  for (const c of consequences) byId.set(c.id, c);

  const visited = new Set<string>();
  const stack = new Set<string>();

  const dfs = (id: string): string | null => {
    if (id === 'seed') return null;
    if (stack.has(id)) return id;
    if (visited.has(id)) return null;
    visited.add(id);
    stack.add(id);
    const node = byId.get(id);
    if (node) {
      for (const pid of node.parentIds) {
        const cycleAt = dfs(pid);
        if (cycleAt) return cycleAt;
      }
    }
    stack.delete(id);
    return null;
  };

  for (const c of consequences) {
    const cycleAt = dfs(c.id);
    if (cycleAt) return cycleAt;
  }
  return null;
}

function parseOptionalReport(raw: unknown): ReportData | null {
  if (!isObject(raw)) return null;
  if (!Array.isArray(raw.sections)) return null;
  if (!Array.isArray(raw.consequences)) return null;
  if (!isObject(raw.input)) return null;
  if (typeof raw.generatedAt !== 'string') return null;
  return raw as unknown as ReportData;
}

function parseOptionalMapLayout(raw: unknown): ImportMapLayout | undefined {
  if (!isObject(raw)) return undefined;
  if (!Array.isArray(raw.nodes)) return undefined;
  const nodes: ImportMapLayout['nodes'] = [];
  for (const n of raw.nodes) {
    if (!isObject(n)) continue;
    if (!isString(n.id)) continue;
    const pos = n.position;
    if (!isObject(pos) || typeof pos.x !== 'number' || typeof pos.y !== 'number') continue;
    nodes.push({ id: n.id, position: { x: pos.x, y: pos.y } });
  }
  if (nodes.length === 0) return undefined;
  const out: ImportMapLayout = { nodes };
  const vp = raw.viewport;
  if (isObject(vp) && typeof vp.x === 'number' && typeof vp.y === 'number' && typeof vp.zoom === 'number') {
    out.viewport = { x: vp.x, y: vp.y, zoom: vp.zoom };
  }
  return out;
}

/**
 * Validates a parsed import payload and returns the normalized data or a readable error.
 * A missing `version` counts as 1. Versions above `SUPPORTED_VERSION` are rejected.
 */
export function validateImportPayload(raw: unknown): ValidationResult {
  if (!isObject(raw)) {
    return { ok: false, reason: 'File is not a Futurescape JSON object.' };
  }

  const version = raw.version === undefined ? 1 : raw.version;
  if (typeof version !== 'number' || !Number.isInteger(version)) {
    return { ok: false, reason: 'version must be an integer when present.' };
  }
  if (version > SUPPORTED_VERSION) {
    return {
      ok: false,
      reason: `This file was created by a newer version of Futurescaper (schema v${version}). Update the app to open it.`,
    };
  }
  if (version < 1) {
    return { ok: false, reason: `Unknown schema version: ${version}.` };
  }

  const inputResult = parseInput(raw.input);
  if (typeof inputResult === 'string') return { ok: false, reason: inputResult };

  if (!Array.isArray(raw.consequences)) {
    return { ok: false, reason: 'consequences must be an array.' };
  }
  if (raw.consequences.length === 0) {
    return { ok: false, reason: 'consequences array is empty — nothing to import.' };
  }

  const consequences: Consequence[] = [];
  const idsSeen = new Set<string>();
  for (let i = 0; i < raw.consequences.length; i++) {
    const r = parseConsequence(raw.consequences[i], i);
    if (typeof r === 'string') return { ok: false, reason: r };
    if (idsSeen.has(r.id)) {
      return { ok: false, reason: `consequences[${i}].id "${r.id}" is duplicated in this file.` };
    }
    idsSeen.add(r.id);
    consequences.push(r);
  }

  for (let i = 0; i < consequences.length; i++) {
    for (const pid of consequences[i].parentIds) {
      if (pid !== 'seed' && !idsSeen.has(pid)) {
        return {
          ok: false,
          reason: `consequences[${i}] references unknown parent "${pid}".`,
        };
      }
    }
  }

  const cycleAt = findCycle(consequences);
  if (cycleAt) {
    return { ok: false, reason: `Parent-child cycle detected at "${cycleAt}".` };
  }

  const report = parseOptionalReport(raw.report);
  const mapLayout = parseOptionalMapLayout(raw.mapLayout);
  const reportFingerprint =
    typeof raw.reportFingerprint === 'string' ? raw.reportFingerprint : null;

  return {
    ok: true,
    data: {
      input: inputResult,
      consequences,
      ...(report ? { report, reportFingerprint } : {}),
      ...(mapLayout ? { mapLayout } : {}),
    },
  };
}
