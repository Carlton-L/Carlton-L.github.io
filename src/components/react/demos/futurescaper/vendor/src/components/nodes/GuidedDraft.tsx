import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Pencil, Loader2, RotateCcw, Check, AlertTriangle, X } from 'lucide-react';
import {
  type Consequence,
  type STEEPCategory,
  type Sentiment,
  type Probability,
  type Importance,
  type TimeFrame,
  type Effort,
  type Stance,
  type GenerationParams,
  type Imagination,
  STEEP_LABELS,
  STEEP_DESCRIPTIONS,
  STANCE_DESCRIPTIONS,
  IMAGINATION_LABELS,
  IMAGINATION_DESCRIPTIONS,
  DEFAULT_IMAGINATION,
} from '../../types';
import { getCategoryColors } from '../../theme/helpers';
import { NodeHandles } from './NodeHandles';
import { TypeToggle } from './TypeToggle';
import { SentimentSteerToggle } from './SentimentSteerToggle';
import { useAiGenerateGate } from './NodeToolbar';
import { SegOption } from './SegOption';
import { Tooltip } from '../ui/Tooltip';
import {
  SentimentToggle, DimensionPicker, MetricControls, ActionMetricControls,
  StanceControl, NEUTRAL_BLOCK, type EditSaveOptions,
} from './NodeEditMode';
import type { DraftState, DraftMode } from './draftState';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

const INK = P.ink;
const AMBER = P.amber500;

type StepId = 'describe' | 'direction' | 'dimension' | 'refine' | 'stance' | 'aim' | 'style' | 'review';
type Track = 'gen' | 'write';

const TRACKS: Record<'consequence' | 'action', Record<Track, StepId[]>> = {
  consequence: {
    write: ['describe', 'direction', 'dimension', 'refine'],
    gen: ['aim', 'style', 'review'],
  },
  action: {
    write: ['describe', 'stance', 'refine'],
    gen: ['style', 'review'],
  },
};

const STEP_LABEL: Record<StepId, string> = {
  describe: 'Describe', direction: 'Direction', dimension: 'Category',
  refine: 'Refine', stance: 'Stance', aim: 'Aim', style: 'Style', review: 'Review',
};

const COACH: Record<StepId, { consequence: string; action: string }> = {
  describe: {
    consequence: 'Describe what happens as a result of the parent node. Just the event — direction and classification come next.',
    action: 'Give the action a short title and describe the move — what you would actually do.',
  },
  direction: {
    consequence: 'Is this consequence good (↑), bad (↓), or neutral (≈) for the people in your scenario?',
    action: '',
  },
  dimension: {
    consequence: 'Which STEEPLE line does this ride on? Pick one — or leave Auto-detect on and the AI will classify it for you (free).',
    action: '',
  },
  refine: {
    consequence: 'Optional: how likely is it, when does it land, how hard does it hit? Defaults are sensible — Save skips ahead.',
    action: 'Optional: how much impact would this action have, and how much effort does it take?',
  },
  stance: {
    consequence: '',
    action: 'Prepare gets ahead of the consequence; Respond reacts once it lands.',
  },
  aim: {
    consequence: 'Where should the AI look? Pick one or more STEEPLE categories — or none, and it chooses freely.',
    action: '',
  },
  style: {
    consequence: 'How adventurous should it be, and should it look for good, bad, or any outcomes?',
    action: 'How adventurous should the proposal be? Stance and framing come from the consequence it addresses.',
  },
  review: {
    consequence: 'The AI proposed this. Edit anything — or Retry for a different take. Save when it reads right.',
    action: 'The AI proposed this action. Edit anything — or Retry for a different take. Save when it reads right.',
  },
};

const STEEP_OPTIONS: STEEPCategory[] = ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'];
const IMAGINATION_OPTIONS: Imagination[] = ['grounded', 'balanced', 'imaginative'];

interface GuidedDraftProps {
  consequence: Consequence;
  draftState: DraftState;
  isFilling?: boolean;
  canGenerate: boolean;
  onSetMode: (m: DraftMode) => void;
  onChangeParams: (p: GenerationParams) => void;
  onGenerate: () => void;
  onUpdate: (u: Partial<Consequence>) => void;
  onCommit: (u: Partial<Consequence>, opts?: EditSaveOptions) => void;
  onDiscard: () => void;
}

/**
 * Step-by-step UI for a draft node: a fork between Generate and Write, then that track's steps.
 *
 * canGenerate - False when the draft has no usable parent. The AI usage gate can also turn generation off.
 * onUpdate - Called with the current field values after every change.
 */
export function GuidedDraft({
  consequence, draftState, isFilling, canGenerate: canGenerateProp,
  onSetMode, onChangeParams, onGenerate, onUpdate, onCommit, onDiscard,
}: GuidedDraftProps) {
  // design: DR-20261128-explain-unavailable-actions
  const aiGate = useAiGenerateGate();
  const canGenerate = canGenerateProp && !aiGate.disabled;
  const variant: 'consequence' | 'action' = consequence.nodeType === 'action' ? 'action' : 'consequence';
  const isAction = variant === 'action';
  const dark = isAction;
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const [text, setText] = useState(consequence.text);
  const [title, setTitle] = useState(consequence.title || '');
  const [sentiment, setSentiment] = useState<Sentiment>(consequence.sentiment);
  const [category, setCategory] = useState<STEEPCategory>(consequence.category);
  const [autoCat, setAutoCat] = useState<boolean>(!consequence.text);
  const [probability, setProbability] = useState<Probability>(consequence.probability || 'plausible');
  const [importance, setImportance] = useState<Importance>(consequence.importance || 'medium');
  const [timeFrame, setTimeFrame] = useState<TimeFrame>(consequence.timeFrame || 'short-term');
  const [stance, setStance] = useState<Stance>(consequence.stance || 'prepare');
  const [effort, setEffort] = useState<Effort>(consequence.effort || 'medium');

  const [track, setTrack] = useState<Track | null>(null);
  const [stepIdx, setStepIdx] = useState(0);
  const steps: StepId[] = track ? TRACKS[variant][track] : [];
  const atFork = stepIdx === 0;
  const step: StepId | null = atFork ? null : steps[stepIdx - 1] ?? null;
  const isLast = !atFork && stepIdx === steps.length;

  const params = draftState.params ?? {};
  const dimensions = params.dimensions ?? [];
  const imagination = params.imagination ?? DEFAULT_IMAGINATION;
  const steer: Sentiment | 'any' = params.sentimentSteer ?? 'any';

  const canSave = text.trim().length > 0;

  const currentUpdates = (): Partial<Consequence> => {
    const updates: Partial<Consequence> = {
      text, sentiment, probability, importance, timeFrame,
      nodeType: isAction ? 'action' : undefined,
      ...(autoCat ? {} : { category }),
    };
    if (isAction) { updates.title = title; updates.effort = effort; updates.stance = stance; }
    return updates;
  };

  useEffect(() => {
    onUpdate(currentUpdates());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, title, sentiment, category, autoCat, probability, importance, timeFrame, stance, effort]);

  const prevFilling = useRef(isFilling);
  useEffect(() => {
    if (prevFilling.current && !isFilling && draftState.generated) {
      setText(consequence.text);
      setSentiment(consequence.sentiment);
      setCategory(consequence.category);
      setAutoCat(false);
      setProbability(consequence.probability || 'plausible');
      setImportance(consequence.importance || 'medium');
      setTimeFrame(consequence.timeFrame || 'short-term');
      if (isAction) {
        setTitle(consequence.title || '');
        setStance(consequence.stance || 'prepare');
        setEffort(consequence.effort || 'medium');
      }
      if (track === 'gen') setStepIdx(TRACKS[variant].gen.length);
    }
    prevFilling.current = isFilling;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isFilling, draftState.generated]);

  const handleSave = () => {
    if (!canSave) return;
    onCommit(currentUpdates(), { autoDetectCategory: !isAction && autoCat });
  };

  const pickTrack = (t: Track) => {
    setTrack(t);
    setStepIdx(1);
    onSetMode(t === 'gen' ? 'generate' : 'edit');
  };

  const goBack = () => {
    if (atFork) return;
    if (stepIdx === 1) { setTrack(null); setStepIdx(0); return; }
    setStepIdx((i) => i - 1);
  };

  const goNext = () => {
    if (atFork || !track) return;
    if (isLast) { handleSave(); return; }
    if (track === 'gen' && step === 'style') {
      if (canGenerate && !isFilling) onGenerate();
      return;
    }
    setStepIdx((i) => i + 1);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); handleSave(); }
    else if (e.key === 'Escape') { e.preventDefault(); if (atFork) onDiscard(); else goBack(); }
  };

  const sub = dark ? ON_DARK.textMuted : P.inkMuted;
  const lbl = (t: string, mt = 0) => (
    <p className="draft-lbl" style={{ marginTop: mt, marginBottom: 5, ...(dark ? { color: ON_DARK.textMuted } : {}) }}>{t}</p>
  );

  const rail = !atFork && track && (
    <div style={{ display: 'flex', alignItems: 'center', margin: '0 0 12px', flexWrap: 'wrap' }}
      data-testid="guided-rail">
      {steps.map((s, i0) => {
        const i = i0 + 1;
        const on = i === stepIdx;
        const done = i < stepIdx;
        return (
          <React.Fragment key={s}>
            <span style={{
              display: 'flex', alignItems: 'center', gap: 6, fontSize: 9.5, fontWeight: 700,
              letterSpacing: '0.06em', textTransform: 'uppercase',
              color: on ? (dark ? '#fff' : INK) : sub,
            }}>
              <span style={{
                width: 17, height: 17, borderRadius: '50%', fontSize: 9.5,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: done ? P.green : on ? (dark ? AMBER : INK) : (dark ? ON_DARK.fill : '#EDEAE0'),
                color: done || on ? (dark && on ? P.onAmber : '#fff') : (dark ? ON_DARK.textSecondary : P.inkSecondary),
              }}>{done ? '✓' : i0 + 1}</span>
              {STEP_LABEL[s]}
            </span>
            {i0 < steps.length - 1 && (
              <span style={{ flex: 1, height: 1.5, background: dark ? ON_DARK.border : P.paperEdge, margin: '0 6px', minWidth: 8 }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );

  const coachText = atFork
    ? `First: should the AI propose this ${isAction ? 'action' : 'consequence'}, or do you want to write it yourself? You can switch anytime.`
    : (step ? COACH[step][variant] : '');
  const coach = coachText ? (
    <div style={{
      background: P.amberTint, border: `1px solid ${P.amberLine}`, borderRadius: 9,
      padding: '8px 11px', fontSize: 11, lineHeight: 1.45, color: P.amberInk, marginBottom: 11,
    }}>{coachText}</div>
  ) : null;

  const textareaStyle: React.CSSProperties = { minHeight: isAction ? 150 : 200, fontSize: 14, lineHeight: 1.45, resize: 'vertical' };

  const body = (() => {
    if (atFork) {
      const choiceBtn: React.CSSProperties = {
        flex: 1, fontFamily: 'inherit', textAlign: 'center', cursor: 'pointer',
        border: dark ? `1.5px solid ${ON_DARK.border}` : `1.5px solid ${P.paperEdge}`,
        background: dark ? ON_DARK.fill : P.paperCard,
        color: dark ? '#fff' : INK,
        borderRadius: 13, padding: '15px 12px 12px', transition: 'all 0.13s',
      };
      return (
        <>
        <div style={{ marginBottom: 11 }}>
          <TypeToggle
            value={isAction ? 'action' : 'consequence'}
            onChange={(t) => onUpdate(t === 'action'
              ? { nodeType: 'action' }
              : { nodeType: undefined, effort: undefined, stance: undefined })}
            dark={dark}
          />
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onPointerDown={stop} onClick={(e) => { stop(e); pickTrack('gen'); }} style={choiceBtn}>
            <Sparkles style={{ width: 18, height: 18, color: dark ? AMBER : INK, display: 'block', margin: '0 auto' }} />
            <span style={{ display: 'block', fontSize: 14, fontWeight: 800, margin: '7px 0 3px' }}>Generate</span>
            <span style={{ display: 'block', fontSize: 10.5, lineHeight: 1.35, color: dark ? ON_DARK.textSecondary : P.inkSecondary }}>AI proposes — you review</span>
          </button>
          <button onPointerDown={stop} onClick={(e) => { stop(e); pickTrack('write'); }} style={choiceBtn}>
            <Pencil style={{ width: 18, height: 18, color: dark ? AMBER : INK, display: 'block', margin: '0 auto' }} />
            <span style={{ display: 'block', fontSize: 14, fontWeight: 800, margin: '7px 0 3px' }}>Write</span>
            <span style={{ display: 'block', fontSize: 10.5, lineHeight: 1.35, color: dark ? ON_DARK.textSecondary : P.inkSecondary }}>Type it yourself</span>
          </button>
        </div>
        </>
      );
    }
    switch (step) {
      case 'describe':
        return (
          <>
            {isAction && (
              <input className="draft-title" type="text" value={title} onPointerDown={stop}
                onChange={(e) => setTitle(e.target.value)} onKeyDown={handleKeyDown}
                placeholder="Title…" style={{ marginBottom: 9 }}
                // eslint-disable-next-line jsx-a11y/no-autofocus -- design: DR-20261130-draft-autofocus
                autoFocus />
            )}
            <textarea className="draft-input" value={text} onPointerDown={stop}
              onChange={(e) => setText(e.target.value)} onKeyDown={handleKeyDown}
              placeholder={isAction ? 'Describe the action…' : 'Describe the consequence…'}
              style={textareaStyle}
              // eslint-disable-next-line jsx-a11y/no-autofocus -- design: DR-20261130-draft-autofocus
              autoFocus={!isAction} />
          </>
        );
      case 'direction':
        return (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0' }}>
            <SentimentToggle value={sentiment} onChange={setSentiment} size="lg" />
          </div>
        );
      case 'dimension':
        return (
          <DimensionPicker
            category={category} autoCat={autoCat} allowAuto
            onPick={(c) => { setCategory(c); setAutoCat(false); }}
            onAuto={() => setAutoCat(true)}
          />
        );
      case 'stance':
        return (
          <>
            <StanceControl stance={stance} onChange={setStance} />
            <p style={{ fontSize: 10, color: ON_DARK.textMuted, margin: '2px 0 0', lineHeight: 1.35 }}>
              {STANCE_DESCRIPTIONS[stance]}
            </p>
          </>
        );
      case 'refine':
        return isAction ? (
          <ActionMetricControls importance={importance} effort={effort}
            onChange={(p) => { if (p.importance) setImportance(p.importance); if (p.effort) setEffort(p.effort); }} />
        ) : (
          <MetricControls probability={probability} timeFrame={timeFrame} importance={importance}
            onChange={(p) => {
              if (p.probability) setProbability(p.probability);
              if (p.timeFrame) setTimeFrame(p.timeFrame);
              if (p.importance) setImportance(p.importance);
            }} />
        );
      case 'aim':
        return (
          <>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 6, marginBottom: 6 }}>
              {STEEP_OPTIONS.map((cat) => {
                const active = dimensions.includes(cat);
                return (
                  <Tooltip key={cat} content={`${STEEP_LABELS[cat]} — ${STEEP_DESCRIPTIONS[cat]}`}>
                    <button aria-pressed={active} onPointerDown={stop}
                      onClick={(e) => {
                        stop(e);
                        const next = active ? dimensions.filter((c) => c !== cat) : [...dimensions, cat];
                        onChangeParams({ ...params, dimensions: next.length ? next : undefined });
                      }}
                      style={{
                        width: 18, height: 18, borderRadius: '50%', border: 'none', cursor: 'pointer',
                        padding: 0, background: getCategoryColors(cat).vivid,
                        outline: active ? `2.5px solid ${INK}` : '2.5px solid transparent',
                        outlineOffset: 2, opacity: active ? 1 : 0.4, transition: 'all 0.1s',
                      }} aria-label={STEEP_LABELS[cat]} />
                  </Tooltip>
                );
              })}
            </div>
            <p style={{ fontSize: 10, color: sub, margin: 0, textAlign: 'center' }}>
              {dimensions.length === 0
                ? 'Any category — AI chooses'
                : dimensions.map((d) => STEEP_LABELS[d]).join(', ')}
            </p>
          </>
        );
      case 'style':
        return (
          <>
            {lbl('Imagination')}
            <div style={{ marginBottom: 4 }}>
              <SegOption dark={dark}
                options={IMAGINATION_OPTIONS.map((im) => ({ value: im, label: IMAGINATION_LABELS[im] }))}
                value={imagination}
                onChange={(im) => onChangeParams({ ...params, imagination: im })} />
            </div>
            <p style={{ fontSize: 10, color: sub, margin: '0 0 11px' }}>{IMAGINATION_DESCRIPTIONS[imagination]}</p>
            {!isAction && (
              <>
                {lbl('Sentiment steer')}
                <SentimentSteerToggle dark={dark} value={steer}
                  onChange={(v) => onChangeParams({ ...params, sentimentSteer: v === 'any' ? undefined : v })} />
              </>
            )}
            {!canGenerate && (
              <p style={{ fontSize: 10, margin: '9px 0 0', color: sub }}>
                {aiGate.disabled
                  ? <>{aiGate.reason} You can still write this node yourself (‹ Back, then Write).</>
                  : 'This draft needs a parent before the AI can generate — use the map’s Connect first.'}
              </p>
            )}
          </>
        );
      case 'review':
        return (
          <>
            <p style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontStyle: 'italic', color: sub, margin: '0 0 7px' }}>
              <Sparkles style={{ width: 11, height: 11 }} /> AI-generated · edit freely
              <button onPointerDown={stop}
                onClick={(e) => { stop(e); if (!isFilling) onGenerate(); }}
                style={{
                  marginLeft: 'auto', display: 'inline-flex', alignItems: 'center', gap: 4,
                  fontSize: 10.5, fontWeight: 700, background: AMBER, color: P.onAmber,
                  border: 'none', borderRadius: 20, padding: '4px 12px', cursor: isFilling ? 'wait' : 'pointer',
                  fontFamily: 'inherit', fontStyle: 'normal', opacity: isFilling ? 0.6 : 1,
                }}>
                {isFilling
                  ? <><Loader2 style={{ width: 11, height: 11 }} className="animate-spin" /> Retrying…</>
                  : <><RotateCcw style={{ width: 11, height: 11 }} /> Retry</>}
              </button>
            </p>
            {draftState.sentimentMismatch && (
              <div style={{ display: 'flex', gap: 7, alignItems: 'flex-start', background: '#FBEFD6', border: '1px solid #EAC77A', borderRadius: 9, padding: '7px 9px', marginBottom: 8 }}>
                <AlertTriangle style={{ width: 13, height: 13, color: '#a05a00', flex: '0 0 auto', marginTop: 1 }} />
                <span style={{ fontSize: 10.5, color: P.amberInk, lineHeight: 1.35 }}>
                  Couldn’t produce a <b style={{ fontWeight: 800, textTransform: 'capitalize' }}>{draftState.sentimentMismatch}</b> result. Retry, or keep this one.
                </span>
              </div>
            )}
            {isAction && (
              <input className="draft-title" type="text" value={title} onPointerDown={stop}
                onChange={(e) => setTitle(e.target.value)} onKeyDown={handleKeyDown}
                placeholder="Title…" style={{ marginBottom: 9 }} />
            )}
            <textarea className="draft-input" value={text} onPointerDown={stop}
              onChange={(e) => setText(e.target.value)} onKeyDown={handleKeyDown}
              style={{ ...textareaStyle, minHeight: 150, marginBottom: 10 }} />
            {!isAction && <SentimentToggle value={sentiment} onChange={setSentiment} dark={dark} />}
          </>
        );
      default:
        return null;
    }
  })();

  const nextLabel = isLast
    ? '✓ Save'
    : (track === 'gen' && step === 'style'
        ? (isFilling ? 'Generating…' : '✦ Generate ›')
        : 'Next ›');
  const nextDisabled = (isLast && !canSave)
    || (track === 'gen' && step === 'style' && (!canGenerate || !!isFilling))
    || (track === 'write' && step === 'describe' && !canSave);
  const showSaveNow = !atFork && !isLast && track === 'write' && canSave;

  const nav = !atFork && (
    <div style={{ display: 'flex', gap: 8, marginTop: 13, alignItems: 'center' }}>
      <button onPointerDown={stop} onClick={(e) => { stop(e); goBack(); }}
        style={{
          fontSize: 11.5, fontWeight: 700, background: 'transparent', border: 'none',
          color: dark ? ON_DARK.textSecondary : P.inkSecondary, cursor: 'pointer', padding: '8px 6px', fontFamily: 'inherit',
        }}>‹ Back</button>
      {showSaveNow && (
        <Tooltip content="Save with sensible defaults — remaining steps use Auto-detect">
          <button onPointerDown={stop} onClick={(e) => { stop(e); handleSave(); }}
            style={{
              fontSize: 11, fontWeight: 700, background: 'transparent',
              border: dark ? `1.5px solid ${ON_DARK.border}` : `1.5px solid ${P.paperEdge}`,
              color: dark ? ON_DARK.textSecondary : P.inkSecondary,
              borderRadius: 9, padding: '9px 13px', cursor: 'pointer', fontFamily: 'inherit',
            }}>Save now</button>
        </Tooltip>
      )}
      <button onPointerDown={stop} onClick={(e) => { stop(e); goNext(); }}
        disabled={nextDisabled}
        style={{
          flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
          fontSize: 12, fontWeight: 700, padding: 10, borderRadius: 9, border: 'none',
          cursor: nextDisabled ? 'not-allowed' : 'pointer', fontFamily: 'inherit',
          background: dark ? AMBER : INK, color: dark ? P.onAmber : '#fff',
          opacity: nextDisabled ? 0.45 : 1,
        }}>
        {isLast && <Check style={{ width: 13, height: 13 }} />}
        {track === 'gen' && step === 'style' && isFilling && <Loader2 style={{ width: 13, height: 13 }} className="animate-spin" />}
        {nextLabel}
      </button>
    </div>
  );

  const block = isAction ? undefined : (autoCat ? NEUTRAL_BLOCK : getCategoryColors(category).vivid);
  return (
    <div role="presentation" onPointerDown={stop} onKeyDown={handleKeyDown}
      style={{
        width: 360, position: 'relative', borderRadius: isAction ? 10 : 20,
        padding: isAction ? 13 : '8px 0',
        background: isAction
          ? `radial-gradient(ellipse at center bottom, ${P.ideaCardTop} 0%, ${P.ideaCardMid} 35%, ${P.ideaCard} 65%)`
          : block,
        outline: `2px dashed ${isAction ? 'rgba(232,163,23,0.5)' : 'rgba(255,255,255,0.55)'}`,
        outlineOffset: -5,
        boxShadow: isAction ? '0 12px 26px rgba(0,0,0,0.32)' : `0 14px 34px ${block}55`,
        fontFamily: 'var(--chakra-fonts-sans)', transition: 'background 0.18s',
      }}>
      <NodeHandles />
      <Tooltip content="Discard this draft">
        <button onPointerDown={stop} onClick={(e) => { stop(e); onDiscard(); }}
          aria-label="Discard draft"
          style={{
            position: 'absolute', top: -11, left: 14, width: 24, height: 24,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            background: '#fff', color: P.red, border: `1.5px solid ${P.paperEdge}`,
            borderRadius: '50%', cursor: 'pointer', padding: 0, zIndex: 11,
            boxShadow: '0 2px 6px rgba(0,0,0,0.2)', fontFamily: 'inherit',
          }}>
          <X style={{ width: 13, height: 13 }} />
        </button>
      </Tooltip>

      <div style={isAction
        ? { padding: '5px 2px 2px' }
        : { background: '#fff', borderRadius: 13, margin: '0 10px', padding: '13px 14px 14px' }}
        className={dark ? 'dark' : undefined}>
        {rail}
        {coach}
        {body}
        {nav}
      </div>
    </div>
  );
}
