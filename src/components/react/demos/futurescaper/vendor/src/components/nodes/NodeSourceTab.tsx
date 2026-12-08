import React, { useEffect, useRef, useState } from 'react';
import { Link as LinkIcon, FileText, StickyNote, Paperclip } from 'lucide-react';
import type { NodeNote } from '../../types';
import { P } from '../../theme/tokens/palette';

const KIND_ICON: Record<NodeNote['kind'], React.ComponentType<{ style?: React.CSSProperties }>> = {
  link: LinkIcon,
  doc: FileText,
  text: StickyNote,
};

/**
 * Notes tab under a map card. Renders nothing without notes.
 * A click lists every note. An outside click or opening a link closes the list.
 * `.simplified-view` in index.css swaps in the icon-and-count button.
 */
export function NodeSourceTab({ notes }: { notes: NodeNote[] }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  if (notes.length === 0) return null;
  const first = notes[0];

  return (
    <div
      ref={rootRef}
      role="presentation"
      className="node-source-tab"
      onPointerDown={stop}
      onClick={stop}
      style={{
        position: 'absolute',
        top: '100%',
        left: 14,
        right: 14,
        zIndex: 40,
        fontFamily: 'var(--chakra-fonts-sans)',
      }}
    >
      <button
        className="nst-full"
        onPointerDown={stop}
        onClick={(e) => { stop(e); setOpen((v) => !v); }}
        aria-expanded={open}
        aria-label={`${notes.length} source${notes.length === 1 ? '' : 's'} on this node`}
        style={{
          width: '100%', display: 'flex', alignItems: 'center', gap: 6,
          padding: '4px 10px 5px', border: `1px solid ${P.paperEdge}`, borderTop: `1px dashed ${P.paperEdgeStrong}`,
          borderRadius: '0 0 10px 10px', background: P.paperCard, cursor: 'pointer',
          fontFamily: 'inherit', boxShadow: '0 3px 8px rgba(20,18,12,0.1)',
        }}
      >
        <Paperclip style={{ width: 10, height: 10, flexShrink: 0, color: P.inkMuted }} />
        <span style={{
          fontSize: 9.5, fontWeight: 600, color: P.inkSecondary, minWidth: 0,
          overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
        }}>
          {first.title}
        </span>
        {notes.length > 1 && (
          <span style={{ fontSize: 9, fontWeight: 700, color: P.amberInk, flexShrink: 0, marginLeft: 'auto' }}>
            +{notes.length - 1} other{notes.length > 2 ? 's' : ''}
          </span>
        )}
      </button>

      <button
        className="nst-mini"
        onPointerDown={stop}
        onClick={(e) => { stop(e); setOpen((v) => !v); }}
        aria-expanded={open}
        aria-label={`${notes.length} source${notes.length === 1 ? '' : 's'} on this node`}
        style={{
          display: 'none', alignItems: 'center', gap: 4,
          padding: '3px 8px 4px', border: `1px solid ${P.paperEdge}`, borderTop: `1px dashed ${P.paperEdgeStrong}`,
          borderRadius: '0 0 8px 8px', background: P.paperCard, cursor: 'pointer',
          fontFamily: 'inherit', boxShadow: '0 3px 8px rgba(20,18,12,0.1)',
        }}
      >
        <Paperclip style={{ width: 10, height: 10, color: P.inkMuted }} />
        <span style={{ fontSize: 9, fontWeight: 700, color: P.inkSecondary }}>{notes.length}</span>
      </button>

      {open && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 4px)', left: 0, right: 0, zIndex: 60,
          background: P.paperCard, border: `1px solid ${P.paperEdge}`, borderRadius: 10,
          boxShadow: '0 10px 26px rgba(20,18,12,0.18)', padding: '6px 4px',
          maxHeight: 220, overflowY: 'auto',
        }}>
          {notes.map((n) => {
            const Icon = KIND_ICON[n.kind];
            const inner = (
              <>
                <Icon style={{ width: 11, height: 11, marginTop: 2, flexShrink: 0, color: P.inkMuted }} />
                <span style={{ minWidth: 0, flex: 1 }}>
                  <span style={{
                    display: 'block', fontSize: 10.5, fontWeight: 600,
                    color: n.kind === 'link' ? P.link : P.ink,
                    textDecoration: n.kind === 'link' ? 'underline' : 'none',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                  }}>{n.title}</span>
                  {n.quote && (
                    <span style={{ display: 'block', fontSize: 9.5, fontStyle: 'italic', color: P.inkMuted, lineHeight: 1.35 }}>
                      “{n.quote.length > 100 ? `${n.quote.slice(0, 100)}…` : n.quote}”
                    </span>
                  )}
                </span>
                {/* design: DR-20261130-user-links-look-different */}
                {n.source !== 'user' && (
                  <span style={{
                    flexShrink: 0, fontSize: 8, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', borderRadius: 4, padding: '1px 4px',
                    background: P.paperDeep, color: P.ink,
                  }}>{n.source === 'research' ? 'web' : 'AI'}</span>
                )}
              </>
            );
            const rowStyle: React.CSSProperties = {
              display: 'flex', alignItems: 'flex-start', gap: 6,
              padding: '4px 8px', borderRadius: 6, textAlign: 'left', width: '100%',
            };
            return n.kind === 'link' && n.url ? (
              <a key={n.id} href={n.url} target="_blank" rel="noopener noreferrer"
                onPointerDown={stop}
                onClick={(e) => { stop(e); setOpen(false); }}
                style={{ ...rowStyle, textDecoration: 'none' }}>
                {inner}
              </a>
            ) : (
              <div key={n.id} style={rowStyle}>{inner}</div>
            );
          })}
        </div>
      )}
    </div>
  );
}
