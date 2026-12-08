import { NOTE_LIMITS, type Consequence, type NodeNote } from '../types';
import { sanitizeNotes } from './importValidation';

/** A source tagged in the prompt context: a research item or an uploaded doc. */
export interface CitationSource {
  /** Tag in the prompt, e.g. "R1" or "D1". */
  index: string;
  /** Research item title, or the doc's display name. */
  title: string;
  /** Research items only. */
  url?: string;
}

// The backend returns these raw fields on generated consequences.
interface CitationWire {
  sources?: unknown;
  quotes?: unknown;
}

let activeCitationSources: Map<string, CitationSource> = new Map();

/** Sets the sources `attachCitationNotes` resolves tags against by default. */
export function setCitationSources(sources: CitationSource[] | null | undefined): void {
  activeCitationSources = new Map(
    (sources ?? [])
      .filter(s => s && typeof s.index === 'string' && typeof s.title === 'string' && s.title.trim())
      .map(s => [s.index.toUpperCase(), s]),
  );
}

let _citeSeq = 0;
const nextCitationNoteId = () => `note-cite-${Date.now().toString(36)}-${_citeSeq++}`;

function noteFromIndex(
  source: CitationSource,
  quote: string | undefined,
): NodeNote | null {
  const isResearch = source.index.startsWith('R');
  if (isResearch) {
    if (!source.url) return null;
    return {
      id: nextCitationNoteId(),
      kind: 'link',
      title: source.title,
      url: source.url,
      source: 'research',
      addedAt: Date.now(),
      ...(quote ? { quote } : {}),
    };
  }
  return {
    id: nextCitationNoteId(),
    kind: 'doc',
    title: source.title,
    source: 'ai',
    addedAt: Date.now(),
    ...(quote ? { quote } : {}),
  };
}

/**
 * Turns the raw `sources` and `quotes` fields on consequences into notes and strips those fields.
 * R-tags become research link notes and D-tags become doc notes. Unknown tags are dropped,
 * duplicates are skipped and the per-node note cap applies.
 */
export function attachCitationNotes(
  consequences: Consequence[],
  sources: Map<string, CitationSource> = activeCitationSources,
): Consequence[] {
  return consequences.map(c => {
    const { sources: rawSources, quotes: rawQuotes, ...rest } = c as Consequence & CitationWire;
    if (rawSources === undefined && rawQuotes === undefined) return c;
    const node = rest as Consequence;
    if (!Array.isArray(rawSources) || rawSources.length === 0 || sources.size === 0) return node;

    const quotes: Record<string, string> =
      rawQuotes && typeof rawQuotes === 'object' && !Array.isArray(rawQuotes)
        ? (rawQuotes as Record<string, string>)
        : {};

    const existing = node.notes ?? [];
    const seenUrls = new Set(existing.filter(n => n.url).map(n => n.url!.toLowerCase()));
    const seenDocTitles = new Set(
      existing.filter(n => n.kind === 'doc').map(n => n.title.toLowerCase()),
    );

    const added: NodeNote[] = [];
    const seenIndices = new Set<string>();
    for (const raw of rawSources) {
      if (typeof raw !== 'string') continue;
      const index = raw.trim().replace(/^\[|\]$/g, '').toUpperCase();
      if (seenIndices.has(index)) continue;
      seenIndices.add(index);
      const source = sources.get(index);
      if (!source) continue;
      const quoteRaw = quotes[index] ?? quotes[index.toLowerCase()];
      const quote = typeof quoteRaw === 'string' && quoteRaw.trim()
        ? quoteRaw.trim().slice(0, NOTE_LIMITS.quote)
        : undefined;
      const note = noteFromIndex(source, quote);
      if (!note) continue;
      if (note.url) {
        const key = note.url.toLowerCase();
        if (seenUrls.has(key)) continue;
        seenUrls.add(key);
      } else if (note.kind === 'doc') {
        const key = note.title.toLowerCase();
        if (seenDocTitles.has(key)) continue;
        seenDocTitles.add(key);
      }
      added.push(note);
    }
    if (added.length === 0) return node;

    const merged = sanitizeNotes([...existing, ...added]);
    return merged.length > 0 ? { ...node, notes: merged } : node;
  });
}

/** A note as the report request sends it (the backend's `NoteLite`). */
export interface ReportNoteWire {
  title: string;
  url?: string;
  quote?: string;
}

const MAX_REPORT_NOTES_PER_NODE = 3;

/** Returns up to 3 of a node's notes as title, url and quote, notes with a url or quote first. */
export function notesToReportWire(notes: NodeNote[] | undefined): ReportNoteWire[] | undefined {
  if (!notes || notes.length === 0) return undefined;
  const scored = notes
    .filter(n => n.title && n.title.trim())
    .map((n, i) => ({ n, i, hasEvidence: Boolean(n.url || n.quote) }));
  scored.sort((a, b) => Number(b.hasEvidence) - Number(a.hasEvidence) || a.i - b.i);
  const wire = scored.slice(0, MAX_REPORT_NOTES_PER_NODE).map(({ n }) => ({
    title: n.title.slice(0, NOTE_LIMITS.title),
    ...(n.url ? { url: n.url.slice(0, NOTE_LIMITS.url) } : {}),
    ...(n.quote ? { quote: n.quote.slice(0, NOTE_LIMITS.quote) } : {}),
  }));
  return wire.length > 0 ? wire : undefined;
}

/** Keeps the non-citation notes of `current` and adds `generated`, replacing earlier citation notes. */
export function mergeGeneratedNotes(
  current: NodeNote[] | undefined,
  generated: NodeNote[] | undefined,
): NodeNote[] | undefined {
  const own = (current ?? []).filter((n) => !n.id.startsWith('note-cite-'));
  const merged = [...own, ...(generated ?? [])];
  return merged.length || current !== undefined ? merged : undefined;
}
