import React from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { FileText, Sparkles, X, RotateCcw, ChevronRight, Loader2, AlertTriangle } from 'lucide-react';
import { ChakraButton } from './ui/chakra-elements';
import { P } from '../theme/tokens/palette';
import { Tooltip } from './ui/Tooltip';

/** The report state the card shows. The parent derives it. */
export type ReportCardState = 'empty' | 'generating' | 'ready' | 'stale';

interface ReportCtaCardProps {
  state: ReportCardState;
  progressMessage?: string;
  /** Map preview, shown only for ready and stale. */
  thumbnail?: React.ReactNode;
  collapsed: boolean;
  onToggleCollapse: (collapsed: boolean) => void;
  onGenerate: () => void;
  onView: () => void;
  onRegenerate: () => void;
  /** When false, hides Generate and Regenerate. Defaults to true. */
  canGenerate?: boolean;
  /** When set, the empty state is blocked: Generate is disabled and this note shows. */
  blockedNote?: string | null;
  /** Title for the blocked state. */
  blockedTitle?: string;
  /** Collapsed-pill label for the blocked state. */
  blockedPill?: string;
  /** A second button for the blocked state. */
  blockedAction?: { label: string; onClick: () => void } | null;
  /** The report is a locked preview. The ready state then shows View preview and Regenerate. */
  locked?: boolean;
}

const OK = '#2F7D4F';
const WARN = P.amberInk;
const MUTED_DOT = '#C8C1B1';

// design: DR-20261130-locked-preview-no-dead-end
/**
 * The map's report card. It shows one of five states: empty, blocked (empty with a `blockedNote`),
 * generating, ready (or a locked preview when `locked`) and stale. When `collapsed`, it renders
 * as a pill that calls `onToggleCollapse(false)` on click, except while generating.
 */
export function ReportCtaCard({
  state, progressMessage, thumbnail, collapsed, onToggleCollapse,
  onGenerate, onView, onRegenerate, canGenerate = true, blockedNote = null,
  blockedTitle = 'Map too small for a report',
  blockedPill = 'Report · add nodes',
  blockedAction = null,
  locked = false,
}: ReportCtaCardProps) {
  // design: DR-20261128-explain-unavailable-actions
  const blocked = state === 'empty' && !!blockedNote;
  if (collapsed) {
    const pill = (dot: React.ReactNode, label: string, clickable = true) => (
      <ChakraButton
        type="button"
        onClick={clickable ? () => onToggleCollapse(false) : undefined}
        display="inline-flex"
        alignItems="center"
        gap={2}
        bg="bg.canvas"
        borderWidth="1px"
        borderStyle="solid"
        borderColor="border.muted"
        rounded="full"
        px={3.5}
        py={2}
        fontSize="12.5px"
        fontWeight={700}
        color="fg"
        cursor={clickable ? 'pointer' : 'default'}
        boxShadow="0 10px 24px -14px rgba(20,18,12,0.55)"
        _hover={clickable ? { borderColor: 'fg.muted' } : undefined}
      >
        {dot}
        <Box as={FileText} w="13px" h="13px" color="fg.muted" />
        {label}
        {clickable && <Box as={ChevronRight} w="13px" h="13px" color="fg.muted" />}
      </ChakraButton>
    );
    const dot = (c: string) => <Box w="7px" h="7px" rounded="full" flexShrink={0} style={{ background: c }} />;
    if (state === 'generating') {
      return pill(<Box as={Loader2} w="13px" h="13px" color="fg.spinner" className="animate-spin" />, 'Writing report…', false);
    }
    if (state === 'empty') return pill(dot(blocked ? WARN : MUTED_DOT), blocked ? blockedPill : 'Generate report');
    if (state === 'stale') return pill(dot(WARN), 'Report · map changed');
    return pill(dot(locked ? WARN : OK), locked ? 'Report preview' : 'Report ready');
  }

  const showThumb = state === 'ready' || state === 'stale';

  let icon: React.ReactNode;
  let title: string;
  let sub: string;
  if (state === 'empty') {
    icon = <Box as={FileText} w={4} h={4} color="fg.muted" />;
    title = blocked ? blockedTitle : 'No report yet';
    sub = blocked
      ? (blockedNote as string)
      : 'Turn this map into an in-depth written analysis — patterns, risks & where to go next.';
  } else if (state === 'generating') {
    icon = <Box as={Loader2} w={4} h={4} color="fg.spinner" className="animate-spin" />;
    title = 'Writing report…';
    sub = progressMessage || 'Linking subjects & synthesizing insights.';
  } else if (state === 'ready' && locked) {
    icon = <Box as={FileText} w={4} h={4} color="fg.muted" />;
    title = 'Preview report';
    sub = 'A free preview. Unlock the full report from the report page, or regenerate it.';
  } else {
    icon = <Box as={FileText} w={4} h={4} color="fg.muted" />;
    title = 'Report ready';
    sub = 'An in-depth analysis of this futurescape.';
  }

  return (
    <Box w="296px" bg="bg.canvas" borderWidth="1px" borderStyle="solid" borderColor="border.muted" rounded="14px"
      overflow="hidden" boxShadow="0 16px 40px -22px rgba(20,18,12,0.5)">
      {showThumb && thumbnail && (
        <Box position="relative" h="96px" borderBottom="1px solid" borderColor="border.muted" overflow="hidden">
          {thumbnail}
          <Text position="absolute" bottom="6px" left="8px" fontSize="9px" fontWeight={700} letterSpacing="0.05em"
            textTransform="uppercase" px={1.5} py="1px" rounded="5px"
            style={{ color: '#8a8676', background: 'rgba(255,255,255,0.72)' }}>
            Report preview
          </Text>
        </Box>
      )}
      <Box p={3.5}>
        <Flex align="flex-start" gap={2.5}>
          <Flex w="34px" h="34px" rounded="9px" bg="bg.hover" align="center" justify="center" flexShrink={0}>
            {icon}
          </Flex>
          <Box flex={1} minW={0}>
            <Text fontSize="14px" fontWeight={700} color="fg" fontFamily="heading" lineHeight={1.2}>{title}</Text>
            <Text fontSize="12px" color="fg.muted" mt={1} fontFamily="body" lineHeight={1.4}>{sub}</Text>
            {state === 'stale' && (
              <Flex display="inline-flex" align="center" gap={1.5} mt={2} px={2} py="2px" rounded="6px"
                style={{ color: WARN, background: P.amberTint, border: `1px solid ${P.amberLine}` }}>
                <Box as={AlertTriangle} w="11px" h="11px" />
                <Text fontSize="10.5px" fontWeight={700}>Map changed since this report</Text>
              </Flex>
            )}
            {state === 'generating' && (
              <Box mt={2.5} h="6px" bg="bg.active" rounded="full" overflow="hidden">
                <Box h="full" bg="fg" rounded="full" className="report-progress-bar" />
              </Box>
            )}
          </Box>
          {state !== 'generating' && (
            <ChakraButton type="button" onClick={() => onToggleCollapse(true)} p="2px" bg="transparent"
              color="fg.muted" cursor="pointer" _hover={{ color: 'fg' }} aria-label="Dismiss report card">
              <X style={{ width: 14, height: 14 }} />
            </ChakraButton>
          )}
        </Flex>

        {state === 'empty' && canGenerate && (
          <ChakraButton type="button" onClick={blocked ? undefined : onGenerate} disabled={blocked} mt={3} w="full"
            display="flex" alignItems="center" justifyContent="center" gap={1.5} py="9px" rounded="9px" bg="fg"
            color="bg.canvas" fontSize="12.5px" fontWeight={700} fontFamily="heading"
            cursor={blocked ? 'not-allowed' : 'pointer'} _disabled={{ opacity: 0.4, cursor: 'not-allowed' }}
            _hover={blocked ? undefined : { opacity: 0.9 }}>
            <Sparkles style={{ width: 14, height: 14 }} /> Generate report
          </ChakraButton>
        )}
        {/* design: DR-20261128-explain-unavailable-actions */}
        {state === 'empty' && canGenerate && blocked && blockedAction && (
          <ChakraButton type="button" onClick={blockedAction.onClick} mt={2} w="full"
            display="flex" alignItems="center" justifyContent="center" gap={1.5} py="8px" rounded="9px"
            borderWidth="1px" borderStyle="solid" borderColor="border.muted" bg="bg.canvas" color="fg"
            fontSize="12.5px" fontWeight={700} fontFamily="heading" cursor="pointer" _hover={{ bg: 'bg.hover' }}>
            {blockedAction.label} <ChevronRight style={{ width: 13, height: 13 }} />
          </ChakraButton>
        )}
        {state === 'ready' && !(locked && canGenerate) && (
          <ChakraButton type="button" onClick={onView} mt={3} w="full" display="flex" alignItems="center"
            justifyContent="center" gap={1.5} py="9px" rounded="9px" bg="fg" color="bg.canvas" fontSize="12.5px"
            fontWeight={700} fontFamily="heading" cursor="pointer" _hover={{ opacity: 0.9 }}>
            View report →
          </ChakraButton>
        )}
        {state === 'ready' && locked && canGenerate && (
          <Flex gap={2} mt={3}>
            <ChakraButton type="button" onClick={onView} flex={1} display="flex" alignItems="center"
              justifyContent="center" py="9px" rounded="9px" bg="fg" color="bg.canvas" fontSize="12.5px"
              fontWeight={700} fontFamily="heading" cursor="pointer" _hover={{ opacity: 0.9 }}>
              View preview
            </ChakraButton>
            <Tooltip content="Generate a fresh report (uses a report slot on your plan)">
              <ChakraButton type="button" onClick={onRegenerate} flex={1} display="flex" alignItems="center"
                justifyContent="center" gap={1.5} py="9px" rounded="9px" borderWidth="1px" borderStyle="solid"
                borderColor="border.muted" bg="bg.canvas" color="fg" fontSize="12.5px" fontWeight={700}
                fontFamily="heading" cursor="pointer" _hover={{ bg: 'bg.hover' }}>
                <RotateCcw style={{ width: 13, height: 13 }} /> Regenerate
              </ChakraButton>
            </Tooltip>
          </Flex>
        )}
        {state === 'stale' && (
          <Flex gap={2} mt={3}>
            <ChakraButton type="button" onClick={onView} flex={1} display="flex" alignItems="center"
              justifyContent="center" py="9px" rounded="9px" borderWidth="1px" borderStyle="solid"
              borderColor="border.muted" bg="bg.canvas" color="fg" fontSize="12.5px" fontWeight={700}
              fontFamily="heading" cursor="pointer" _hover={{ bg: 'bg.hover' }}>
              View
            </ChakraButton>
            {canGenerate && (
              <ChakraButton type="button" onClick={onRegenerate} flex={1} display="flex" alignItems="center"
                justifyContent="center" gap={1.5} py="9px" rounded="9px" bg="fg" color="bg.canvas" fontSize="12.5px"
                fontWeight={700} fontFamily="heading" cursor="pointer" _hover={{ opacity: 0.9 }}>
                <RotateCcw style={{ width: 13, height: 13 }} /> Regenerate
              </ChakraButton>
            )}
          </Flex>
        )}
      </Box>
    </Box>
  );
}
