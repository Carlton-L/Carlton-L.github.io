import React, { memo, useState, useEffect, useRef } from 'react';
import { type NodeProps, type Node } from '@xyflow/react';
import { Box, Flex, Text } from '@chakra-ui/react';
import {
  type Consequence,
  type Importance,
  type GenerationParams,
} from '../types';
import { Loader2, Unlink, SignalLow, SignalMedium, SignalHigh, Signal, AlertTriangle, ShieldAlert, Zap } from 'lucide-react';
import { NodeHandles } from './nodes/NodeHandles';
import { ActionToolbar } from './nodes/NodeToolbar';
import { type DraftMode, type DraftState } from './nodes/draftState';
import { GuidedDraft } from './nodes/GuidedDraft';
import { NodeSourceTab } from './nodes/NodeSourceTab';
import { EditModeView, type EditSaveOptions } from './nodes/NodeEditMode';
import { MetroCardPanel } from './nodes/MetroCardPanel';
import { Tooltip } from './ui/Tooltip';
import {
  getCategoryColors,
  getImportanceStyle,
  surface,
} from '../theme/helpers';
import { INTERACTION } from '../theme/tokens/colors';
import { P } from '../theme/tokens/palette';

const IMPACT_ICON: Record<Importance, React.ComponentType<{ style?: React.CSSProperties }>> = {
  low: SignalLow,
  medium: SignalMedium,
  high: SignalHigh,
  critical: Signal,
};

/** React Flow data for a consequence card. */
export interface ConsequenceNodeData {
  [key: string]: unknown;
  consequence: Consequence;
  isGenerating?: boolean;
  isDimmed?: boolean;
  isFocusDimmed?: boolean;
  isNewlyExpanded?: boolean;
  isSelected?: boolean;
  isEditing?: boolean;
  isNewNode?: boolean;
  isFilling?: boolean;
  isPlaceholder?: boolean;
  isGenerationInProgress?: boolean;
  incomingHandles?: string[];
  outgoingHandles?: string[];
  isUnattached?: boolean;
  isConnectSource?: boolean;
  isConnectValidTarget?: boolean;
  isConnectInvalid?: boolean;
  isConnectMode?: boolean;
  onClick?: (id: string) => void;
  onStartEdit?: (id: string) => void;
  onSaveEdit?: (id: string, updates: Partial<Consequence>) => void;
  onCancelEdit?: (id: string) => void;
  onAddChild?: (parentId: string) => void;
  onConnect?: (sourceId: string) => void;
  onDelete?: (id: string) => void;
  /** With onSetDraftMode, makes a draft consequence render GuidedDraft. */
  draftState?: DraftState;
  onSetDraftMode?: (id: string, mode: DraftMode) => void;
  onChangeDraftParams?: (id: string, params: GenerationParams) => void;
  onGenerateDraft?: (id: string) => void;
  onRetryDraft?: (id: string) => void;
  onCommitDraft?: (id: string, updates: Partial<Consequence>, opts?: EditSaveOptions) => void;
  onUpdateDraft?: (id: string, updates: Partial<Consequence>) => void;
  onDiscardDraft?: (id: string) => void;
  verbosity?: 'concise' | 'detailed';
  onVerbosityChange?: (id: string, v: 'concise' | 'detailed') => void;
}

function consequenceNodeAreEqual(
  prev: NodeProps<Node<ConsequenceNodeData>>,
  next: NodeProps<Node<ConsequenceNodeData>>,
): boolean {
  const p = prev.data;
  const n = next.data;
  return (
    p.consequence === n.consequence &&
    p.isSelected === n.isSelected &&
    p.isEditing === n.isEditing &&
    p.isDimmed === n.isDimmed &&
    p.isFocusDimmed === n.isFocusDimmed &&
    p.isGenerating === n.isGenerating &&
    p.isFilling === n.isFilling &&
    p.isNewlyExpanded === n.isNewlyExpanded &&
    p.isPlaceholder === n.isPlaceholder &&
    p.isGenerationInProgress === n.isGenerationInProgress &&
    (p.incomingHandles?.join(',') === n.incomingHandles?.join(',')) &&
    (p.outgoingHandles?.join(',') === n.outgoingHandles?.join(',')) &&
    p.isUnattached === n.isUnattached &&
    p.isConnectSource === n.isConnectSource &&
    p.isConnectValidTarget === n.isConnectValidTarget &&
    p.isConnectInvalid === n.isConnectInvalid &&
    p.isConnectMode === n.isConnectMode &&
    p.draftState === n.draftState &&
    p.verbosity === n.verbosity &&
    prev.draggable === next.draggable
  );
}

/** React Flow node for a consequence or action card, its draft, edit and placeholder states. */
export const ConsequenceNode = memo(({ data }: NodeProps<Node<ConsequenceNodeData>>) => {
  const s = surface();
  const {
    consequence,
    isGenerating,
    isDimmed = false,
    isFocusDimmed = false,
    isNewlyExpanded = false,
    isSelected,
    isEditing,
    isFilling,
    isPlaceholder,
    isGenerationInProgress,
    isUnattached,
    isConnectSource,
    isConnectValidTarget,
    isConnectInvalid,
    isConnectMode,
    incomingHandles,
    outgoingHandles,
    onClick,
    onStartEdit,
    onSaveEdit,
    onCancelEdit,
    onAddChild,
    onConnect,
    onDelete,
    draftState,
    onSetDraftMode,
    onChangeDraftParams,
    onGenerateDraft,
    onCommitDraft,
    onUpdateDraft,
    onDiscardDraft,
  } = data;

  const [, setIsHoverExpanded] = useState(false);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleMouseEnter = () => { hoverTimerRef.current = setTimeout(() => setIsHoverExpanded(true), 500); };
  const handleMouseLeave = () => { if (hoverTimerRef.current) { clearTimeout(hoverTimerRef.current); hoverTimerRef.current = null; } setIsHoverExpanded(false); };
  useEffect(() => () => { if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current); }, []);

  const sideStyle = (side: string | undefined, rotate: boolean): React.CSSProperties | undefined => {
    const tr = (base: string) => `${base}${rotate ? ' rotate(45deg)' : ''}`;
    switch (side) {
      case 'left': return { left: 0, top: '50%', transform: tr('translate(-50%,-50%)') };
      case 'right': return { right: 0, top: '50%', transform: tr('translate(50%,-50%)') };
      case 'top': return { left: '50%', top: 0, transform: tr('translate(-50%,-50%)') };
      case 'bottom': return { left: '50%', bottom: 0, transform: tr('translate(-50%,50%)') };
      default: return undefined;
    }
  };

  if (isPlaceholder) {
    return (
      <div className="consequence-node generating-pulse" style={{
        width: '220px', position: 'relative', padding: '8px 12px', borderRadius: '20px',
        boxShadow: '0 4px 6px -1px rgba(0,0,0,0.1)', border: `2px dashed ${INTERACTION.generatingBorder}`,
        backgroundColor: s.cardAlt,
      }}>
        <NodeHandles />
        <Flex align="center" gap={2} mb={2}>
          <Loader2 style={{ width: 16, height: 16, color: 'var(--chakra-colors-fg-spinner)' }} className="animate-spin" />
          <Text fontSize="xs" fontWeight="semibold" style={{ color: s.text }}>AI Generating...</Text>
        </Flex>
        <Flex direction="column" gap={1.5}>
          <Box h={3} rounded="sm" className="animate-pulse" style={{ backgroundColor: s.active }} />
          <Box h={3} rounded="sm" w="80%" className="animate-pulse" style={{ backgroundColor: s.active, opacity: 0.7 }} />
          <Box h={3} rounded="sm" w="60%" className="animate-pulse" style={{ backgroundColor: s.active, opacity: 0.5 }} />
        </Flex>
        <Flex gap={1} mt={2}>
          <Box h={4} w={12} rounded="sm" className="animate-pulse" style={{ backgroundColor: s.active, opacity: 0.6 }} />
          <Box h={4} w={8} rounded="sm" className="animate-pulse" style={{ backgroundColor: s.active, opacity: 0.4 }} />
        </Flex>
      </div>
    );
  }

  if (isEditing && onSaveEdit && onCancelEdit) {
    return (
      <EditModeView
        consequence={consequence}
        onSave={(updates) => onSaveEdit(consequence.id, updates)}
        onCancel={() => onCancelEdit(consequence.id)}
      />
    );
  }

  if (!isPlaceholder && consequence.draft && draftState && onSetDraftMode) {
    const variant = consequence.nodeType === 'action' ? 'action' : 'consequence';
    const hasParent = variant === 'action'
      ? consequence.parentIds.some((p) => p && p !== 'seed')
      : consequence.parentIds.length > 0;
    const showConnectOverlay = isConnectMode && (isConnectValidTarget || isConnectInvalid);
    return (
      <div
        className="consequence-node"
        style={{ position: 'relative', opacity: isConnectMode && isConnectInvalid && !isConnectSource ? 0.4 : 1 }}
      >
        <GuidedDraft
          consequence={consequence}
          draftState={draftState}
          isFilling={isFilling}
          canGenerate={hasParent}
          onSetMode={(m) => onSetDraftMode(consequence.id, m)}
          onChangeParams={(p) => onChangeDraftParams?.(consequence.id, p)}
          onGenerate={() => onGenerateDraft?.(consequence.id)}
          onUpdate={(u) => onUpdateDraft?.(consequence.id, u)}
          onCommit={(u, opts) => onCommitDraft?.(consequence.id, u, opts)}
          onDiscard={() => onDiscardDraft?.(consequence.id)}
        />
        {incomingHandles?.map((side: string) => {
          const st = sideStyle(side, false);
          return st ? <div key={`in-${side}`} className="metro-station" style={{ ...st, borderColor: P.amber500, zIndex: 65 }} /> : null;
        })}
        {showConnectOverlay && (
          <Tooltip content={isConnectValidTarget ? 'Connect here' : 'Cannot connect here'}>
            <div
              onClick={(e) => { e.stopPropagation(); onClick?.(consequence.id); }}
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute', inset: 0, borderRadius: 12, zIndex: 70,
                cursor: isConnectValidTarget ? 'pointer' : 'not-allowed',
                boxShadow: isConnectValidTarget
                  ? `0 0 0 3px ${INTERACTION.connectTarget}, 0 0 16px rgba(34,211,238,0.5)` : undefined,
                background: 'transparent',
              }}
            />
          </Tooltip>
        )}
      </div>
    );
  }

  const isSolutionOrIdea = consequence.nodeType === 'action';
  const importance: Importance = consequence.importance || 'medium';
  const cardTextLen = (consequence.text?.length ?? 0) + (consequence.title?.length ?? 0);
  // design: DR-20261130-card-width-steps
  const nodeWidth = cardTextLen > 700 ? 440 : cardTextLen > 380 ? 360 : 280;

  const catColors = getCategoryColors(consequence.category);

  const impStyle = getImportanceStyle(importance);
  const ImpactIcon = IMPACT_ICON[importance];

  const interactionShadow = isConnectValidTarget
    ? `0 0 0 3px ${INTERACTION.connectTarget}, 0 0 16px rgba(34,211,238,0.5)`
    : isConnectSource
      ? `0 0 0 3px ${INTERACTION.connectSource}, 0 0 16px rgba(245,158,11,0.4)`
      : isNewlyExpanded
        ? `0 0 12px rgba(214,158,46,0.4)`
        : null;

  if (isSolutionOrIdea) {
    const stance = consequence.stance ?? 'prepare';
    const effort = consequence.effort ?? 'medium';
    const StanceIcon = stance === 'respond' ? Zap : ShieldAlert;
    const stanceLabel = stance === 'respond' ? 'Respond' : 'Prepare';
    const effortLabel = effort.charAt(0).toUpperCase() + effort.slice(1);

    // A CSS filter on this wrapper stops .idea-tag's backdrop-filter from seeing the canvas.
    const tagShadow = interactionShadow
      || (isSelected
        ? '0 0 0 2px rgba(255,255,255,0.5), 0 12px 26px rgba(0,0,0,0.32)'
        : '0 12px 26px rgba(0,0,0,0.28)');

    const wrapClasses = [
      'consequence-node',
      'idea-tag-wrap',
      isGenerating ? 'generating-pulse' : '',
      isFocusDimmed ? 'focus-dimmed' : '',
      isSelected ? 'card-selected' : '',
    ].filter(Boolean).join(' ');

    return (
      <div
        onClick={() => onClick?.(consequence.id)}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className={wrapClasses}
        style={{
          width: `${nodeWidth}px`,
          position: 'relative',
          borderRadius: 8,
          fontFamily: 'var(--chakra-fonts-sans)',
          opacity: isDimmed ? 0.35 : (isConnectMode && isConnectInvalid ? 0.4 : 1),
          filter: isDimmed ? 'grayscale(50%)' : 'none',
          boxShadow: tagShadow,
          transition: 'opacity 0.3s, filter 0.2s ease, box-shadow 0.2s ease',
          cursor: isConnectMode ? (isConnectValidTarget ? 'pointer' : (isConnectSource ? 'grab' : 'not-allowed')) : 'pointer',
        }}
      >
        <NodeHandles />

        {isSelected && !isDimmed && !isGenerationInProgress && onStartEdit && onAddChild && onConnect && onDelete && (
          <ActionToolbar
            onEdit={() => onStartEdit(consequence.id)}
            onAddChild={() => onAddChild(consequence.id)}
            onConnect={() => onConnect(consequence.id)}
            onDelete={() => onDelete(consequence.id)}
          />
        )}

        <div className="idea-cap">
          <span className="idea-cap-lobe"><StanceIcon style={{ width: 15, height: 15 }} /></span>
          <span className="idea-cap-lbl">{stanceLabel}</span>
        </div>

        <div className="idea-tag">
          <div className="i-inner">
            {consequence.title && <div className="i-title">{consequence.title}</div>}
            <div className="i-body">{consequence.text}</div>
          </div>

          <div className="i-stub">
            <span className="i-stub-lab">{effortLabel} effort</span>
            <span className="i-dots">
              <ImpactIcon style={{ width: 15, height: 15, color: P.amber500 }} />
              <span className="i-stub-lab">{impStyle.label} impact</span>
            </span>
          </div>
        </div>

        {consequence.notes && consequence.notes.length > 0 && (
          <NodeSourceTab notes={consequence.notes} />
        )}

        {incomingHandles?.map((side: string) => {
          const st = sideStyle(side, true);
          return st ? <div key={`in-${side}`} className="idea-conn" style={st} /> : null;
        })}

        {outgoingHandles?.map((side: string) => {
          const st = sideStyle(side, false);
          return st ? <div key={`out-${side}`} className="conn-origin" style={st} /> : null;
        })}
      </div>
    );
  }

  const isCritical = importance === 'critical';
  const cardClasses = [
    'consequence-node',
    'metro-card',
    isCritical ? 'lvl-critical' : '',
    isGenerating ? 'generating-pulse' : '',
    isNewlyExpanded ? 'newly-expanded-glow' : '',
    isFocusDimmed ? 'focus-dimmed' : '',
    isSelected ? 'card-selected' : '',
  ].filter(Boolean).join(' ');

  const baseShadow = '0 1px 3px rgba(20,18,12,0.12)';
  const cardShadow = interactionShadow
    || (isSelected ? `0 0 0 3px ${P.ink}, 0 2px 5px rgba(0,0,0,0.18)` : baseShadow);

  return (
    <div
      onClick={() => onClick?.(consequence.id)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      className={cardClasses}
      style={{
        '--cat-color': catColors.vivid,
        background: catColors.vivid,
        fontFamily: 'var(--chakra-fonts-sans)',
        width: `${nodeWidth}px`,
        opacity: isDimmed ? 0.35 : (isConnectMode && isConnectInvalid ? 0.4 : 1),
        filter: isDimmed ? 'grayscale(50%)' : (isConnectMode && isConnectInvalid ? 'grayscale(30%)' : 'none'),
        transition: 'opacity 0.3s, filter 0.3s, box-shadow 0.2s ease',
        cursor: isConnectMode ? (isConnectValidTarget ? 'pointer' : (isConnectSource ? 'grab' : 'not-allowed')) : 'pointer',
        boxShadow: cardShadow,
      } as React.CSSProperties}
    >
      <NodeHandles />

      {isSelected && !isDimmed && !isGenerationInProgress && onStartEdit && onAddChild && onConnect && onDelete && (
        <ActionToolbar
          onEdit={() => onStartEdit(consequence.id)}
          onAddChild={() => onAddChild(consequence.id)}
          onConnect={() => onConnect(consequence.id)}
          onDelete={() => onDelete(consequence.id)}
        />
      )}

      {isUnattached && (
        <Tooltip content="Not connected to seed">
          <div style={{
            position: 'absolute', top: -10, left: -10, width: 28, height: 28, borderRadius: 14,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            backgroundColor: INTERACTION.warning, color: '#fff', zIndex: 10,
            boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
          }}>
            <Unlink style={{ width: 14, height: 14 }} />
          </div>
        </Tooltip>
      )}

      {/* design: DR-20261128-critical-glow */}
      {isCritical && (
        <Tooltip content="Critical impact">
          <div className="metro-flag">
            <AlertTriangle style={{ width: 13, height: 13 }} strokeWidth={2.5} />
          </div>
        </Tooltip>
      )}

      <MetroCardPanel consequence={consequence} />

      {consequence.notes && consequence.notes.length > 0 && (
        <NodeSourceTab notes={consequence.notes} />
      )}

      {incomingHandles?.map((side: string) => {
        const st = sideStyle(side, false);
        return st ? <div key={`in-${side}`} className="metro-station" style={{ ...st, borderColor: catColors.vivid }} /> : null;
      })}

      {outgoingHandles?.map((side: string) => {
        const st = sideStyle(side, false);
        return st ? <div key={`out-${side}`} className="conn-origin" style={st} /> : null;
      })}
    </div>
  );
}, consequenceNodeAreEqual);

ConsequenceNode.displayName = 'ConsequenceNode';

export { SeedNode, type SeedNodeData } from './nodes/SeedNode';
