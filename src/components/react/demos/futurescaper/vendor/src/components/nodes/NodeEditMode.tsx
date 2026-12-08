import React, { useState, useEffect, useRef } from 'react';
import {
  type Consequence,
  type NodeNote,
  STEEP_LABELS,
  STEEP_DESCRIPTIONS,
  type STEEPCategory,
  type Sentiment,
  type Probability,
  type Importance,
  type TimeFrame,
  type Effort,
  type Stance,
  STANCE_DESCRIPTIONS,
  EFFORT_DESCRIPTIONS,
} from '../../types';
import { Check, X, ShieldAlert, Zap, Sparkles, AlertTriangle } from 'lucide-react';
import { SteepIcon } from '../SteepIcon';
import { getCategoryColors, getSteepTextColor, getSentimentVivid } from '../../theme/helpers';
import { SentimentGlyph } from './MetroCardPanel';
import { NodeHandles } from './NodeHandles';
import { TypeToggle } from './TypeToggle';
import { SegOption } from './SegOption';
import { EditorNotesTab } from './NotesEditor';
import { Tooltip } from '../ui/Tooltip';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

function isLightColor(hex: string): boolean {
  const h = hex.replace('#', '');
  if (h.length < 6) return false;
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255 > 0.6;
}

const SENTIMENT_COLOR: Record<Sentiment, string> = {
  positive: getSentimentVivid('positive'),
  negative: getSentimentVivid('negative'),
  neutral: getSentimentVivid('neutral'),
};

const INK = P.ink;
/** Card color while the dimension is on Auto-detect. */
export const NEUTRAL_BLOCK = '#8E8A7E';

export interface EditSaveOptions {
  /** The dimension was left on Auto-detect, so the category should be classified from the text after save. */
  autoDetectCategory?: boolean;
}

/** Three-way sentiment toggle with glyph buttons and the current label. */
export function SentimentToggle({
  value, onChange, dark = false, size = 'md',
}: {
  value: Sentiment;
  onChange: (s: Sentiment) => void;
  dark?: boolean;
  size?: 'md' | 'lg';
}) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const opts: { value: Sentiment; label: string }[] = [
    { value: 'positive', label: 'Positive' },
    { value: 'negative', label: 'Negative' },
    { value: 'neutral', label: 'Neutral' },
  ];
  const w = size === 'lg' ? 56 : 44;
  const h = size === 'lg' ? 38 : 28;
  const label = opts.find((o) => o.value === value)?.label ?? '';
  return (
    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
      <div style={{
        display: 'inline-flex',
        background: dark ? ON_DARK.fill : P.paperCard,
        border: dark ? `1px solid ${ON_DARK.border}` : `1px solid ${P.paperEdge}`,
        borderRadius: 9, padding: 2,
      }}>
        {opts.map((o) => {
          const active = value === o.value;
          const c = SENTIMENT_COLOR[o.value];
          return (
            <Tooltip key={o.value} content={o.label}>
              <button
                onPointerDown={stop}
                onClick={(e) => { stop(e); onChange(o.value); }}
                aria-pressed={active}
                aria-label={o.label}
                style={{
                  width: w, height: h, borderRadius: 7, border: 'none', padding: 0,
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                  cursor: 'pointer', fontFamily: 'inherit',
                  background: active ? `color-mix(in srgb, ${c} 16%, #fff)` : 'transparent',
                  color: c,
                  opacity: active ? 1 : 0.55,
                  boxShadow: active ? '0 1px 3px rgba(0,0,0,0.14)' : 'none',
                  transition: 'all 0.12s',
                }}
              >
                <SentimentGlyph sentiment={o.value} size={size === 'lg' ? 18 : 14} strokeWidth={3.4} />
              </button>
            </Tooltip>
          );
        })}
      </div>
      <span style={{ fontSize: 11, fontWeight: 700, color: SENTIMENT_COLOR[value] }}>{label}</span>
    </div>
  );
}

/** A labelled row for one metric control. */
export function MetricRow({ label, dark = false, children }: {
  label: string; dark?: boolean; children: React.ReactNode;
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
      <p className="draft-lbl" style={{
        margin: 0, width: 78, flex: '0 0 auto', whiteSpace: 'nowrap',
        ...(dark ? { color: ON_DARK.textMuted } : {}),
      }}>{label}</p>
      <div style={{ flex: 1 }}>{children}</div>
    </div>
  );
}

const PROBABILITY_OPTIONS: Probability[] = ['probable', 'plausible', 'possible'];
const IMPORTANCE_OPTIONS: Importance[] = ['low', 'medium', 'high', 'critical'];
const TIME_FRAME_OPTIONS: { value: TimeFrame; label: string }[] = [
  { value: 'immediate', label: '0–1 yr' },
  { value: 'short-term', label: '1–3 yr' },
  { value: 'long-term', label: '3–10+' },
];

/** Probability, time frame and impact rows for a consequence. */
export function MetricControls({ probability, timeFrame, importance, onChange, dark = false }: {
  probability: Probability;
  timeFrame: TimeFrame;
  importance: Importance;
  onChange: (patch: { probability?: Probability; timeFrame?: TimeFrame; importance?: Importance }) => void;
  dark?: boolean;
}) {
  return (
    <>
      <MetricRow label="Probability" dark={dark}>
        <SegOption dark={dark} capitalize
          options={PROBABILITY_OPTIONS.map((p) => ({ value: p, label: p }))}
          value={probability} onChange={(v) => onChange({ probability: v })} />
      </MetricRow>
      <MetricRow label="Time frame" dark={dark}>
        <SegOption dark={dark}
          options={TIME_FRAME_OPTIONS.map((tf) => ({ value: tf.value, label: tf.label }))}
          value={timeFrame} onChange={(v) => onChange({ timeFrame: v })} />
      </MetricRow>
      <MetricRow label="Impact" dark={dark}>
        <SegOption dark={dark} capitalize
          options={IMPORTANCE_OPTIONS.map((imp) => ({ value: imp, label: imp === 'medium' ? 'med' : imp }))}
          value={importance} onChange={(v) => onChange({ importance: v })} />
      </MetricRow>
    </>
  );
}

/** Impact and effort rows for an action. */
export function ActionMetricControls({ importance, effort, onChange, dark = true }: {
  importance: Importance;
  effort: Effort;
  onChange: (patch: { importance?: Importance; effort?: Effort }) => void;
  dark?: boolean;
}) {
  return (
    <>
      <MetricRow label="Impact" dark={dark}>
        <SegOption dark={dark} capitalize
          options={IMPORTANCE_OPTIONS.map((imp) => ({ value: imp, label: imp === 'medium' ? 'med' : imp }))}
          value={importance} onChange={(v) => onChange({ importance: v })} />
      </MetricRow>
      <MetricRow label="Effort" dark={dark}>
        <SegOption dark={dark} capitalize
          options={(['low', 'medium', 'high'] as Effort[]).map((ef) => ({ value: ef, label: ef, title: `${ef.charAt(0).toUpperCase() + ef.slice(1)} effort — ${EFFORT_DESCRIPTIONS[ef]}` }))}
          value={effort} onChange={(v) => onChange({ effort: v })} />
      </MetricRow>
    </>
  );
}

/** Prepare or Respond stance row for an action. */
export function StanceControl({ stance, onChange, dark = true }: {
  stance: Stance; onChange: (s: Stance) => void; dark?: boolean;
}) {
  return (
    <MetricRow label="Stance" dark={dark}>
      <SegOption
        dark={dark}
        options={[
          { value: 'prepare' as Stance, label: 'Prepare', icon: ShieldAlert, title: `Prepare — ${STANCE_DESCRIPTIONS.prepare}` },
          { value: 'respond' as Stance, label: 'Respond', icon: Zap, title: `Respond — ${STANCE_DESCRIPTIONS.respond}` },
        ]}
        value={stance}
        onChange={onChange}
      />
    </MetricRow>
  );
}

/** An "Add details" toggle that shows its children when open. Starts closed and keeps its own open state. */
export function AddDetails({ hint, dark = false, children }: {
  hint: string; dark?: boolean; children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <AddDetailsReveal open={open} onToggle={() => setOpen((v) => !v)} hint={hint} dark={dark} />
      {open && <div style={{ paddingTop: 8 }}>{children}</div>}
    </>
  );
}

function AddDetailsReveal({ open, onToggle, hint, dark = false }: {
  open: boolean; onToggle: () => void; hint: string; dark?: boolean;
}) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <button onPointerDown={stop} onClick={(e) => { stop(e); onToggle(); }}
      aria-expanded={open}
      style={{
        width: '100%', display: 'flex', alignItems: 'center', gap: 7, padding: '5px 2px',
        fontSize: 11.5, fontWeight: 700, background: 'transparent',
        border: 'none', cursor: 'pointer', fontFamily: 'inherit', marginTop: 10,
        color: dark ? ON_DARK.textSecondary : P.inkSecondary,
      }}>
      <span style={{ fontSize: 9, transform: open ? 'rotate(90deg)' : 'none', transition: 'transform 0.15s', display: 'inline-block' }}>▶</span>
      Add details
      <span style={{
        marginLeft: 'auto', fontWeight: 500, fontSize: 10, textAlign: 'right',
        color: dark ? ON_DARK.textMuted : P.inkMuted,
      }}>
        {open ? '' : hint}
      </span>
    </button>
  );
}

/** Picks a STEEPLE category from a dot row, with an optional Auto-detect choice. Hovering a dot previews it. */
export function DimensionPicker({ category, autoCat, allowAuto = true, onPick, onAuto }: {
  category: STEEPCategory;
  autoCat: boolean;
  allowAuto?: boolean;
  onPick: (c: STEEPCategory) => void;
  onAuto?: () => void;
}) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const [hoverCategory, setHoverCategory] = useState<STEEPCategory | null>(null);
  const steepOptions: STEEPCategory[] = ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'];
  const previewCat = hoverCategory ?? (autoCat ? null : category);
  const previewColor = previewCat ? getCategoryColors(previewCat).vivid : NEUTRAL_BLOCK;
  return (
    <>
      <div style={{
        display: 'flex', alignItems: 'center', gap: 9, padding: '7px 11px', borderRadius: 10,
        marginBottom: 8, background: `color-mix(in srgb, ${previewColor} 14%, #fff)`,
        outline: `1.5px solid ${previewColor}`, outlineOffset: -1, transition: 'all 0.12s',
      }}>
        <span style={{ color: previewCat ? getSteepTextColor(previewCat) : '#6B675E', display: 'flex' }}>
          {previewCat ? <SteepIcon category={previewCat} size={16} /> : <Sparkles style={{ width: 15, height: 15 }} />}
        </span>
        <span style={{ minWidth: 0 }}>
          <span style={{ display: 'block', fontSize: 11, fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: INK }}>
            {previewCat ? STEEP_LABELS[previewCat] : 'Auto-detect'}
          </span>
          <span style={{ display: 'block', fontSize: 10, color: '#6B675E' }}>
            {previewCat ? STEEP_DESCRIPTIONS[previewCat] : 'AI classifies from your text when you save'}
          </span>
        </span>
        {allowAuto && (autoCat ? (
          <span style={{
            marginLeft: 'auto', flex: '0 0 auto', fontSize: 9.5, fontWeight: 700,
            color: P.inkMuted, textTransform: 'uppercase', letterSpacing: '0.08em',
          }}>auto</span>
        ) : (
          <Tooltip content="Let the AI classify this from your text">
            <button onPointerDown={stop}
              onClick={(e) => { stop(e); onAuto?.(); }}
              style={{
                marginLeft: 'auto', flex: '0 0 auto', fontSize: 9.5, fontWeight: 700,
                background: 'transparent', color: P.inkMuted, border: `1px dashed ${P.paperEdgeStrong}`,
                borderRadius: 20, padding: '3px 9px', cursor: 'pointer', fontFamily: 'inherit',
              }}>auto</button>
          </Tooltip>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 4 }}>
        {steepOptions.map((cat) => {
          const active = !autoCat && category === cat;
          return (
            <Tooltip key={cat} content={`${STEEP_LABELS[cat]} — ${STEEP_DESCRIPTIONS[cat]}`}>
            <button onPointerDown={stop}
              onClick={(e) => { stop(e); onPick(cat); }}
              onMouseEnter={() => setHoverCategory(cat)}
              onMouseLeave={() => setHoverCategory(null)}
              style={{
                width: 15, height: 15, borderRadius: '50%', border: 'none', cursor: 'pointer',
                padding: 0, background: getCategoryColors(cat).vivid,
                opacity: active ? 1 : 0.8,
                outline: active ? `2.5px solid ${INK}` : 'none', outlineOffset: 2,
                transition: 'outline 0.1s',
              }} aria-label={STEEP_LABELS[cat]} aria-pressed={active} />
            </Tooltip>
          );
        })}
      </div>
    </>
  );
}

interface EditModeViewProps {
  consequence: Consequence;
  onSave: (updates: Partial<Consequence>, opts?: EditSaveOptions) => void;
  onCancel: () => void;
  isDraft?: boolean;
  aiHint?: boolean;
  sentimentMismatch?: Sentiment | null;
  onChange?: (updates: Partial<Consequence>) => void;
}

/**
 * Inline editor for a consequence or action card.
 *
 * isDraft - Allows Auto-detect and shows the AI hint and sentiment-mismatch banners.
 * onChange - Called with the current values after every edit.
 */
export function EditModeView({
  consequence, onSave, onCancel, isDraft, aiHint, sentimentMismatch, onChange,
}: EditModeViewProps) {
  const [text, setText] = useState(consequence.text);
  const [title, setTitle] = useState(consequence.title || '');
  const [sentiment, setSentiment] = useState<Sentiment>(consequence.sentiment);
  const [category, setCategory] = useState<STEEPCategory>(consequence.category);
  const [probability, setProbability] = useState<Probability>(consequence.probability || 'plausible');
  const [importance, setImportance] = useState<Importance>(consequence.importance || 'medium');
  const [timeFrame, setTimeFrame] = useState<TimeFrame>(consequence.timeFrame || 'short-term');
  const [nodeType, setNodeType] = useState<'consequence' | 'action'>(
    consequence.nodeType === 'action' ? 'action' : 'consequence',
  );
  const [effort, setEffort] = useState<Effort>(consequence.effort || 'medium');
  const [stance, setStance] = useState<Stance>(consequence.stance || 'prepare');
  const [notes, setNotes] = useState<NodeNote[]>(consequence.notes ?? []);
  const isNew = !consequence.text;
  const [autoCat, setAutoCat] = useState<boolean>(!!isDraft && isNew && !aiHint);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const isAction = nodeType === 'action';

  useEffect(() => {
    textareaRef.current?.focus();
    textareaRef.current?.select();
  }, []);

  const currentUpdates = (): Partial<Consequence> => {
    const updates: Partial<Consequence> = {
      text, sentiment, probability, importance, timeFrame,
      nodeType: isAction ? 'action' : undefined,
      notes: notes.length > 0 ? notes : undefined,
      ...(autoCat ? {} : { category }),
    };
    if (isAction) {
      updates.title = title;
      updates.effort = effort;
      updates.stance = stance;
    } else {
      updates.effort = undefined;
      updates.stance = undefined;
    }
    return updates;
  };

  const canSave = text.trim().length > 0;
  const handleSave = () => {
    if (canSave) onSave(currentUpdates(), { autoDetectCategory: !isAction && autoCat });
  };

  useEffect(() => {
    if (!onChange) return;
    onChange(currentUpdates());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, title, sentiment, category, autoCat, probability, importance, timeFrame, nodeType, effort, stance, notes]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); handleSave(); }
    else if (e.key === 'Escape') { e.preventDefault(); onCancel(); }
  };

  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const draftBanner = (light: boolean): React.ReactNode => {
    if (!isDraft || (!aiHint && !sentimentMismatch)) return null;
    const sub = light ? P.inkMuted : ON_DARK.textMuted;
    return (
      <div style={{ marginBottom: 10 }}>
        {aiHint && (
          <p style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 10, fontStyle: 'italic', color: sub, margin: '0 0 7px' }}>
            <Sparkles style={{ width: 11, height: 11 }} /> AI-generated · edit freely
          </p>
        )}
        {sentimentMismatch && (
          <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', background: '#FBEFD6', border: '1px solid #EAC77A', borderRadius: 9, padding: '7px 9px' }}>
            <AlertTriangle style={{ width: 13, height: 13, color: '#a05a00', flex: '0 0 auto', marginTop: 1 }} />
            <span style={{ fontSize: 10.5, color: P.amberInk, lineHeight: 1.35 }}>
              Couldn’t produce a <b style={{ fontWeight: 800, textTransform: 'capitalize' }}>{sentimentMismatch}</b> result. Use <b style={{ fontWeight: 800 }}>Retry</b> above, or keep this one.
            </span>
          </div>
        )}
      </div>
    );
  };

  const saveCancel = (light: boolean, onBlock: string) => (
    <>
      <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
        <Tooltip content="Add some text first" disabled={canSave}>
        <button onPointerDown={stop} onClick={(e) => { stop(e); handleSave(); }}
          disabled={!canSave}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            fontSize: 12, fontWeight: 700, padding: 9, borderRadius: 9, border: 'none',
            cursor: canSave ? 'pointer' : 'not-allowed', opacity: canSave ? 1 : 0.45,
            fontFamily: 'inherit', background: light ? INK : '#fff', color: light ? '#fff' : INK,
          }}>
          <Check style={{ width: 13, height: 13 }} /> Save
        </button>
        </Tooltip>
        <button onPointerDown={stop} onClick={(e) => { stop(e); onCancel(); }}
          style={{
            flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
            fontSize: 12, fontWeight: 700, padding: light ? 8 : 9, borderRadius: 9, cursor: 'pointer', fontFamily: 'inherit',
            background: light ? P.paperCard : ON_DARK.fill,
            color: light ? P.inkSecondary : onBlock,
            border: light ? `1px solid ${P.paperEdge}` : `1px solid ${ON_DARK.border}`,
          }}>
          <X style={{ width: 13, height: 13 }} /> Cancel
        </button>
      </div>
      <p style={{
        fontSize: 9.5, textAlign: 'center', margin: '7px 0 0',
        color: light ? P.inkMuted : (onBlock === P.white ? ON_DARK.textSecondary : 'rgba(0,0,0,0.55)'),
      }}>⌘+Enter to save · Esc to cancel</p>
    </>
  );

  const lbl = (text2: string, mt = 0): React.ReactNode => (
    <p className="draft-lbl" style={{ marginTop: mt, marginBottom: 5 }}>{text2}</p>
  );

  if (isAction) {
    const AMBER = P.amber500;
    return (
      <div onPointerDown={stop} style={{
        width: 360, position: 'relative',
        filter: 'drop-shadow(0 12px 26px rgba(0,0,0,0.32))',
        fontFamily: 'var(--chakra-fonts-sans)',
      }}>
        <NodeHandles />

        <div style={{
          background: `radial-gradient(ellipse at center bottom, ${P.ideaCardTop} 0%, ${P.ideaCardMid} 35%, ${P.ideaCard} 65%)`,
          borderRadius: 8,
          outline: '2px dashed rgba(232,163,23,0.5)', outlineOffset: -7, padding: '14px 13px 14px',
        }}>
          <div style={{ marginBottom: 11 }}>
            <TypeToggle value={nodeType} onChange={setNodeType} dark />
          </div>

          {draftBanner(false)}

          <input className="draft-title nodrag nopan" type="text" value={title} onPointerDown={stop}
            onChange={(e) => setTitle(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Title…" style={{ marginBottom: 9 }} />

          <textarea ref={textareaRef} className="draft-input nodrag nopan" value={text} onPointerDown={stop}
            onChange={(e) => setText(e.target.value)} onKeyDown={handleKeyDown}
            placeholder="Describe the action…"
            style={{ minHeight: 150, fontSize: 14, lineHeight: 1.45, resize: 'vertical' }} />

          <div style={{ marginTop: 11 }}>
            <StanceControl stance={stance} onChange={setStance} />
          </div>
          <p style={{ fontSize: 10, color: ON_DARK.textMuted, margin: '2px 0 0', lineHeight: 1.35 }}>
            {STANCE_DESCRIPTIONS[stance]}
          </p>

          <AddDetails dark hint="impact · effort">
            <ActionMetricControls importance={importance} effort={effort}
              onChange={(p) => { if (p.importance) setImportance(p.importance); if (p.effort) setEffort(p.effort); }} />
            <p style={{ fontSize: 10, color: ON_DARK.textMuted, margin: '0', lineHeight: 1.35 }}>
              {EFFORT_DESCRIPTIONS[effort]}
            </p>
          </AddDetails>

          <div style={{ display: 'flex', gap: 8, marginTop: 13 }}>
            <Tooltip content="Add some text first" disabled={canSave}>
            <button onPointerDown={stop} onClick={(e) => { stop(e); handleSave(); }}
              disabled={!canSave}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 700, padding: 9, borderRadius: 9, border: 'none', cursor: canSave ? 'pointer' : 'not-allowed', fontFamily: 'inherit', background: AMBER, color: P.onAmber, opacity: canSave ? 1 : 0.45 }}>
              <Check style={{ width: 13, height: 13 }} /> Save
            </button>
            </Tooltip>
            <button onPointerDown={stop} onClick={(e) => { stop(e); onCancel(); }}
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, fontSize: 12, fontWeight: 700, padding: 9, borderRadius: 9, cursor: 'pointer', fontFamily: 'inherit', background: ON_DARK.fill, color: '#fff', border: `1px solid ${ON_DARK.border}` }}>
              <X style={{ width: 13, height: 13 }} /> Cancel
            </button>
          </div>
          <p style={{ fontSize: 9.5, textAlign: 'center', margin: '7px 0 0', color: ON_DARK.textSecondary }}>⌘+Enter to save · Esc to cancel</p>
        </div>

        <EditorNotesTab notes={notes} onChange={setNotes} />
      </div>
    );
  }

  const block = autoCat ? NEUTRAL_BLOCK : getCategoryColors(category).vivid;
  const onBlock = isLightColor(block) ? INK : P.white;

  return (
    <div onPointerDown={stop} style={{
      width: 360, position: 'relative', borderRadius: 20, padding: '8px 0',
      background: block, boxShadow: `0 14px 34px ${block}55`,
      outline: `2px dashed ${onBlock === P.white ? 'rgba(255,255,255,0.55)' : 'rgba(0,0,0,0.4)'}`,
      outlineOffset: -5, fontFamily: 'var(--chakra-fonts-sans)',
      transition: 'background 0.18s',
    }}>
      <NodeHandles />

      <div style={{ background: '#fff', borderRadius: 13, margin: '0 10px', padding: '11px 12px 12px' }}>
        <div style={{ marginBottom: 11 }}><TypeToggle value={nodeType} onChange={setNodeType} /></div>

        {draftBanner(true)}

        <textarea ref={textareaRef} className="draft-input nodrag nopan" value={text} onPointerDown={stop}
          onChange={(e) => setText(e.target.value)} onKeyDown={handleKeyDown}
          placeholder={'Describe the consequence…'}
          style={{
            minHeight: 200, fontSize: 14, lineHeight: 1.45,
            resize: 'vertical', marginBottom: 10,
          }} />

        <SentimentToggle value={sentiment} onChange={setSentiment} />

        <AddDetails hint="category · metrics">
          {lbl('Category')}
          <DimensionPicker
            category={category}
            autoCat={autoCat}
            allowAuto={!!isDraft}
            onPick={(c) => { setCategory(c); setAutoCat(false); }}
            onAuto={() => setAutoCat(true)}
          />
          <div style={{ marginTop: 8 }}>
            <MetricControls
              probability={probability} timeFrame={timeFrame} importance={importance}
              onChange={(p) => {
                if (p.probability) setProbability(p.probability);
                if (p.timeFrame) setTimeFrame(p.timeFrame);
                if (p.importance) setImportance(p.importance);
              }}
            />
          </div>
        </AddDetails>

        {saveCancel(true, onBlock)}
      </div>

      <EditorNotesTab notes={notes} onChange={setNotes} />
    </div>
  );
}
