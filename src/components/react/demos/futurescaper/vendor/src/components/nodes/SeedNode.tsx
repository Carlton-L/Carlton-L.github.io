import React, { memo } from 'react';
import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import { Flex, Text } from '@chakra-ui/react';
import { Sprout } from 'lucide-react';
import { SeedActionToolbar } from './NodeToolbar';
import { INTERACTION } from '../../theme/tokens/colors';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

export interface SeedNodeData {
  [key: string]: unknown;
  title: string;
  description: string;
  isSelected?: boolean;
  isGenerationInProgress?: boolean;
  isConnectValidTarget?: boolean;
  isConnectMode?: boolean;
  outgoingHandles?: string[];
  onClick?: () => void;
  onAddChild?: () => void;
}

function originSideStyle(side: string): React.CSSProperties | undefined {
  switch (side) {
    case 'left': return { left: 0, top: '50%', transform: 'translate(-50%,-50%)' };
    case 'right': return { right: 0, top: '50%', transform: 'translate(50%,-50%)' };
    case 'top': return { left: '50%', top: 0, transform: 'translate(-50%,-50%)' };
    case 'bottom': return { left: '50%', bottom: 0, transform: 'translate(-50%,50%)' };
    default: return undefined;
  }
}

/** React Flow node for the map's seed scenario, with its Add consequence toolbar when selected. */
export const SeedNode = memo(({ data }: NodeProps<Node<SeedNodeData>>) => {
  const { title, description, isSelected, isGenerationInProgress, isConnectValidTarget, isConnectMode, outgoingHandles, onClick, onAddChild } = data;

  const seedShadow = isConnectValidTarget
    ? `0 0 0 2px ${INTERACTION.connectTarget}, 0 0 10px rgba(34,211,238,0.3)`
    : isSelected
      ? '0 0 0 2px rgba(255,255,255,0.4), 0 2px 6px rgba(0,0,0,0.2)'
      : '0 1px 3px rgba(0,0,0,0.18)';

  return (
    <div
      className="consequence-node"
      onClick={() => onClick?.()}
      style={{
        background: `radial-gradient(ellipse at center bottom, ${P.ideaCardTop} 0%, ${P.ideaCardMid} 35%, ${P.ideaCard} 65%)`,
        color: '#fff',
        border: isSelected ? '2px solid rgba(255,255,255,0.4)' : '1px solid rgba(255,255,255,0.08)',
        borderRadius: '8px',
        padding: '20px 24px',
        maxWidth: '300px',
        cursor: isConnectMode ? (isConnectValidTarget ? 'pointer' : 'not-allowed') : 'pointer',
        position: 'relative',
        boxShadow: seedShadow,
        fontFamily: 'var(--chakra-fonts-sans)',
        transition: 'box-shadow 0.2s ease',
        overflow: 'visible',
      }}
    >
      <div style={{
        position: 'absolute', top: -13, left: 24, width: 26, height: 26, borderRadius: '50%',
        background: '#fff', border: `5px solid ${P.ideaCard}`, pointerEvents: 'none', zIndex: 2,
      }} />

      <div style={{
        position: 'absolute', bottom: 0, left: 20, right: 20, height: 1,
        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.15), transparent)',
        pointerEvents: 'none',
      }} />

      <Handle type="source" position={Position.Right} id="right-source" className="seed-handle" />
      <Handle type="source" position={Position.Top} id="top-source" className="seed-handle" />
      <Handle type="source" position={Position.Bottom} id="bottom-source" className="seed-handle" />
      <Handle type="source" position={Position.Left} id="left-source" className="seed-handle" />

      {isSelected && !isGenerationInProgress && onAddChild && (
        <SeedActionToolbar onAddChild={onAddChild} />
      )}

      <Flex align="center" gap={2} mb={2.5}>
        <Flex
          w={7} h={7} rounded="lg" align="center" justify="center"
          style={{ background: ON_DARK.fill }}
        >
          <Sprout style={{ width: 16, height: 16, color: ON_DARK.textSecondary }} />
        </Flex>
        <Text fontSize="10px" fontWeight={700} letterSpacing="2px" textTransform="uppercase"
          style={{ color: ON_DARK.textMuted }}>
          Origin · Seed
        </Text>
      </Flex>

      <Text fontWeight="bold" fontSize="md" mb={1} style={{ color: '#fff' }}>
        {title}
      </Text>
      <Text fontSize="xs" lineHeight="1.5" style={{ color: ON_DARK.textMuted }}>
        {description}
      </Text>

      {outgoingHandles?.map((side) => {
        const st = originSideStyle(side);
        return st ? <div key={`out-${side}`} className="conn-origin" style={st} /> : null;
      })}
    </div>
  );
});

SeedNode.displayName = 'SeedNode';
