import React, { useState } from 'react';
import { Link as LinkIcon, FileText, StickyNote, X, Plus, Paperclip } from 'lucide-react';
import { type NodeNote, NOTE_LIMITS } from '../../types';
import { Tooltip } from '../ui/Tooltip';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

const HTTP_URL = /^https?:\/\/\S+$/i;

const KIND_ICON: Record<NodeNote['kind'], React.ComponentType<{ style?: React.CSSProperties }>> = {
  link: LinkIcon,
  doc: FileText,
  text: StickyNote,
};

/** Compact display title for a pasted URL: hostname + a hint of the path. */
export function titleForUrl(url: string): string {
  try {
    const u = new URL(url);
    const path = u.pathname.replace(/\/$/, '');
    const short = path.length > 24 ? `${path.slice(0, 24)}…` : path;
    return `${u.hostname.replace(/^www\./, '')}${short}`;
  } catch {
    return url.slice(0, 60);
  }
}

/** Build a user note from raw input: URL → link note, anything else → text. */
export function noteFromInput(input: string): NodeNote | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const base = {
    id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    source: 'user' as const,
    addedAt: Date.now(),
  };
  if (HTTP_URL.test(trimmed)) {
    return {
      ...base,
      kind: 'link',
      url: trimmed.slice(0, NOTE_LIMITS.url),
      title: titleForUrl(trimmed).slice(0, NOTE_LIMITS.title),
    };
  }
  return {
    ...base,
    kind: 'text',
    title: trimmed.slice(0, Math.min(60, NOTE_LIMITS.title)),
    comment: trimmed.length > 60 ? trimmed.slice(0, NOTE_LIMITS.comment) : undefined,
  };
}

/** Notes tab under the node editor. A click toggles a panel with the full NotesEditor. */
export function EditorNotesTab({ notes, onChange }: {
  notes: NodeNote[];
  onChange: (notes: NodeNote[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div
      role="presentation"
      className="editor-notes-tab"
      onPointerDown={stop}
      onClick={stop}
      style={{
        position: 'absolute', top: '100%', left: 18, right: 18, zIndex: 40,
        fontFamily: 'var(--chakra-fonts-sans)',
      }}
    >
      <button
        onPointerDown={stop}
        onClick={(e) => { stop(e); setOpen((v) => !v); }}
        aria-expanded={open}
        aria-label={notes.length > 0
          ? `Notes & sources (${notes.length}) — click to edit`
          : 'Add notes & sources to this node'}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 6,
          padding: '4px 10px 5px', border: `1px solid ${P.paperEdge}`, borderTop: `1px dashed ${P.paperEdgeStrong}`,
          borderRadius: '0 0 10px 10px', background: P.paperCard, cursor: 'pointer',
          fontFamily: 'inherit', boxShadow: '0 3px 8px rgba(20,18,12,0.14)',
        }}
      >
        <Paperclip style={{ width: 10, height: 10, flexShrink: 0, color: P.inkMuted }} />
        <span style={{ fontSize: 9.5, fontWeight: 700, color: P.inkSecondary }}>
          Notes &amp; sources
        </span>
        {notes.length > 0 && (
          <span style={{
            fontSize: 8.5, fontWeight: 700, borderRadius: 8, padding: '1px 6px',
            background: P.paperDeep, color: P.ink,
          }}>{notes.length}</span>
        )}
        <span style={{
          marginLeft: 'auto', fontSize: 8, color: P.inkMuted,
          transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s',
        }}>▶</span>
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 60,
          background: P.paperCard, border: `1px solid ${P.paperEdge}`, borderRadius: 10,
          boxShadow: '0 10px 26px rgba(20,18,12,0.18)', padding: '8px 10px',
          maxHeight: 260, overflowY: 'auto',
        }}>
          <NotesEditor notes={notes} onChange={onChange} />
        </div>
      )}
    </div>
  );
}

/**
 * Controlled list of a node's notes. Its one input adds a link note for a URL and a text note otherwise.
 * Research and AI notes show a source chip.
 */
export function NotesEditor({ notes, onChange, dark = false }: {
  notes: NodeNote[];
  onChange: (notes: NodeNote[]) => void;
  dark?: boolean;
}) {
  const [input, setInput] = useState('');
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const atLimit = notes.length >= NOTE_LIMITS.perNode;

  const add = () => {
    const note = noteFromInput(input);
    if (!note || atLimit) return;
    onChange([...notes, note]);
    setInput('');
  };
  const remove = (id: string) => onChange(notes.filter((n) => n.id !== id));

  const sub = dark ? ON_DARK.textMuted : P.inkMuted;
  const rowBorder = dark ? `1px solid ${ON_DARK.border}` : '1px solid #EDEAE0';

  return (
    <div>
      {notes.map((n) => {
        const Icon = KIND_ICON[n.kind];
        return (
          <div key={n.id} style={{
            display: 'flex', alignItems: 'flex-start', gap: 7,
            padding: '6px 2px', borderBottom: rowBorder,
          }}>
            <Icon style={{ width: 12, height: 12, marginTop: 2, flexShrink: 0, color: sub }} />
            <div style={{ minWidth: 0, flex: 1 }}>
              {n.kind === 'link' && n.url ? (
                <a href={n.url} target="_blank" rel="noopener noreferrer"
                  onPointerDown={stop} onClick={stop}
                  style={{
                    fontSize: 11.5, fontWeight: 600, textDecoration: 'underline',
                    color: dark ? P.amberLine : P.link,
                    display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>
                  {n.title}
                </a>
              ) : (
                <span style={{
                  fontSize: 11.5, fontWeight: 600, display: 'block',
                  color: dark ? ON_DARK.textSecondary : P.ink,
                }}>{n.title}</span>
              )}
              {n.quote && (
                <span style={{
                  fontSize: 10.5, fontStyle: 'italic', color: sub, display: 'block',
                  lineHeight: 1.35, marginTop: 1,
                }}>“{n.quote.length > 120 ? `${n.quote.slice(0, 120)}…` : n.quote}”</span>
              )}
              {n.comment && n.comment !== n.title && (
                <span style={{ fontSize: 10.5, color: sub, display: 'block', lineHeight: 1.35, marginTop: 1 }}>
                  {n.comment.length > 120 ? `${n.comment.slice(0, 120)}…` : n.comment}
                </span>
              )}
            </div>
            {/* design: DR-20261130-user-links-look-different */}
            {n.source !== 'user' && (
              <span style={{
                flexShrink: 0, fontSize: 8.5, fontWeight: 700, letterSpacing: '0.08em',
                textTransform: 'uppercase', borderRadius: 4, padding: '2px 5px', marginTop: 1,
                background: dark ? 'rgba(232,163,23,0.2)' : P.paperDeep,
                color: dark ? P.amberLine : P.ink,
              }}>{n.source === 'research' ? 'web' : 'AI'}</span>
            )}
            <Tooltip content="Remove note">
              <button onPointerDown={stop} onClick={(e) => { stop(e); remove(n.id); }}
                aria-label={`Remove note: ${n.title}`}
                style={{
                  flexShrink: 0, width: 18, height: 18, borderRadius: 5, border: 'none',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: 'transparent', cursor: 'pointer', padding: 0,
                  color: dark ? ON_DARK.textMuted : P.inkMuted,
                }}>
                <X style={{ width: 11, height: 11 }} />
              </button>
            </Tooltip>
          </div>
        );
      })}

      <div style={{ display: 'flex', gap: 6, marginTop: notes.length ? 7 : 0 }}>
        <input
          type="text"
          value={input}
          onPointerDown={stop}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); add(); }
          }}
          placeholder={atLimit ? `Max ${NOTE_LIMITS.perNode} notes per node` : 'Paste a link or type a note…'}
          disabled={atLimit}
          aria-label="Add a note or link"
          style={{
            flex: 1, minWidth: 0, fontFamily: 'inherit', fontSize: 11.5,
            padding: '6px 9px', borderRadius: 8, outline: 'none',
            border: dark ? `1px solid ${ON_DARK.border}` : `1px solid ${P.paperEdge}`,
            background: dark ? ON_DARK.fill : '#FDFCF9',
            color: dark ? '#fff' : P.ink,
            opacity: atLimit ? 0.5 : 1,
          }}
        />
        <Tooltip content={HTTP_URL.test(input.trim()) ? 'Add link' : 'Add note'} disabled={!input.trim()}>
          <button
            onPointerDown={stop}
            onClick={(e) => { stop(e); add(); }}
            disabled={!input.trim() || atLimit}
            aria-label="Add"
            style={{
              flexShrink: 0, width: 28, height: 28, borderRadius: 8, border: 'none',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: input.trim() && !atLimit ? 'pointer' : 'not-allowed',
              background: dark ? P.amber500 : P.ink,
              color: dark ? P.onAmber : '#fff',
              opacity: input.trim() && !atLimit ? 1 : 0.4,
            }}>
            <Plus style={{ width: 14, height: 14 }} />
          </button>
        </Tooltip>
      </div>
    </div>
  );
}
