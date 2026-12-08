import React, { createContext, useContext } from 'react';
import {
  Pencil, Plus, Trash2, Cable,
} from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { P } from '../../theme/tokens/palette';

// design: DR-20261128-explain-unavailable-actions
/** Disables every Add node button when `disabled`, with `reason` as the tooltip. */
export const AddNodeGate = createContext<{ disabled: boolean; reason: string }>({
  disabled: false, reason: '',
});
export function useAddNodeGate() { return useContext(AddNodeGate); }

// The backend answers generation with 429 once the daily node meter (usage.nodes_*) is spent.

// design: DR-20261128-explain-unavailable-actions
/** Disables the in-card Generate buttons when `disabled`, with `reason` shown in their place. */
export const AiGenerateGate = createContext<{ disabled: boolean; reason: string }>({
  disabled: false, reason: '',
});
export function useAiGenerateGate() { return useContext(AiGenerateGate); }

export const NODE_ACTIONS = {
  connect: { color: P.blue, label: 'Connect', hint: 'Draw a connection from this node to another node' },
  add: { color: P.green, label: 'Add node', hint: 'Add a new node that flows from this one (consequence or action — pick in the draft)' },
  edit: { color: '#B45309', label: 'Edit', hint: 'Edit this node’s text, sentiment, and details' },
  delete: { color: P.red, label: 'Delete', hint: 'Remove this node from the map' },
} as const;

/** Toolbars for a selected card: Connect above it, Add, Edit and Delete below. */
export function ActionToolbar({
  onEdit,
  onAddChild,
  onConnect,
  onDelete,
}: {
  onEdit: () => void;
  onAddChild: () => void;
  onConnect: () => void;
  onDelete: () => void;
}) {
  return (
    <>
      <div
        role="presentation"
        className="node-action-toolbar"
        style={{
          position: 'absolute',
          bottom: 'calc(100% + 8px)',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          justifyContent: 'center',
          zIndex: 50,
          pointerEvents: 'none',
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <IconTrack>
          <IconActionBtn action="connect" icon={Cable} onClick={onConnect} delay={0} />
        </IconTrack>
      </div>

      <div
        role="presentation"
        className="node-action-toolbar"
        style={{
          position: 'absolute',
          top: 'calc(100% + 8px)',
          left: '50%',
          transform: 'translateX(-50%)',
          display: 'flex',
          justifyContent: 'center',
          zIndex: 50,
          pointerEvents: 'none',
        }}
        onClick={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <IconTrack>
          <AddChildBtn onAddChild={onAddChild} delay={0} />
          <IconActionBtn action="edit" icon={Pencil} onClick={onEdit} delay={1} />
          <IconActionBtn action="delete" icon={Trash2} onClick={onDelete} delay={2} />
        </IconTrack>
      </div>
    </>
  );
}

function IconTrack({ children }: { children: React.ReactNode }) {
  return (
    <div style={{
      display: 'inline-flex',
      gap: 3,
      background: P.paperDeep,
      border: `1px solid ${P.paperEdge}`,
      borderRadius: 12,
      padding: 3,
      boxShadow: '0 4px 12px rgba(20,18,12,0.16)',
      pointerEvents: 'auto',
    }}>
      {children}
    </div>
  );
}

// design: DR-20261128-explain-unavailable-actions
/** Add node button. Disabled, with the gate's reason as its tooltip, while AddNodeGate is disabled. */
export function AddChildBtn({ onAddChild, delay }: { onAddChild: () => void; delay: number }) {
  const gate = useAddNodeGate();
  return (
    <IconActionBtn
      action="add" icon={Plus} delay={delay}
      onClick={gate.disabled ? () => {} : onAddChild}
      disabled={gate.disabled}
      tooltip={gate.disabled ? gate.reason : undefined}
    />
  );
}

/**
 * Icon-only toolbar button for one of NODE_ACTIONS, with a "Label — hint" tooltip.
 *
 * delay - Entry animation step, 30ms each.
 * tooltip - Replaces the default tooltip.
 */
export function IconActionBtn({
  action,
  icon: Icon,
  onClick,
  disabled,
  delay,
  tooltip,
}: {
  action: keyof typeof NODE_ACTIONS;
  icon: React.ComponentType<{ style?: React.CSSProperties }>;
  onClick: () => void;
  disabled?: boolean;
  delay: number;
  tooltip?: string;
}) {
  const { color, label, hint } = NODE_ACTIONS[action];
  return (
    <Tooltip content={tooltip ?? `${label} — ${hint}`}>
      <button
        className="node-action-btn"
        aria-label={label}
        disabled={disabled}
        style={{
          width: 40,
          height: 40,
          borderRadius: 9,
          border: 'none',
          padding: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          fontFamily: 'inherit',
          background: `color-mix(in srgb, ${color} 10%, #fff)`,
          color,
          opacity: disabled ? 0.4 : 1,
          boxShadow: '0 1px 3px rgba(0,0,0,0.14)',
          transition: 'all 0.12s',
          animationDelay: `${delay * 30}ms`,
        }}
        onMouseEnter={(e) => {
          if (disabled) return;
          const el = e.currentTarget;
          el.style.background = `color-mix(in srgb, ${color} 22%, #fff)`;
          el.style.transform = 'translateY(-1px)';
          el.style.boxShadow = '0 3px 8px rgba(0,0,0,0.18)';
        }}
        onMouseLeave={(e) => {
          const el = e.currentTarget;
          el.style.background = `color-mix(in srgb, ${color} 10%, #fff)`;
          el.style.transform = 'none';
          el.style.boxShadow = '0 1px 3px rgba(0,0,0,0.14)';
        }}
        onClick={(e: React.MouseEvent) => { e.stopPropagation(); if (!disabled) onClick(); }}
        onPointerDown={(e: React.PointerEvent) => e.stopPropagation()}
      >
        <Icon style={{ width: 19, height: 19 }} />
      </button>
    </Tooltip>
  );
}

function SeedAddBtn({ onAddChild }: { onAddChild: () => void }) {
  const gate = useAddNodeGate();
  return (
    <IconActionBtn
      action="add" icon={Plus} delay={0}
      onClick={gate.disabled ? () => {} : onAddChild}
      disabled={gate.disabled}
      tooltip={gate.disabled ? gate.reason
        : 'Add consequence — add a first-order consequence flowing from this scenario'}
    />
  );
}

/** Toolbar under the seed with one Add consequence button, gated by AddNodeGate. */
export function SeedActionToolbar({
  onAddChild,
}: {
  onAddChild: () => void;
}) {
  return (
    <div
      role="presentation"
      className="node-action-toolbar"
      style={{
        position: 'absolute',
        top: 'calc(100% + 8px)',
        left: '50%',
        transform: 'translateX(-50%)',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: 8,
        zIndex: 50,
        pointerEvents: 'none',
      }}
      onClick={(e) => e.stopPropagation()}
      onPointerDown={(e) => e.stopPropagation()}
    >
      <IconTrack>
        <SeedAddBtn onAddChild={onAddChild} />
      </IconTrack>
    </div>
  );
}
