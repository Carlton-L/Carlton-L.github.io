import React from 'react';
import { Tooltip as ChakraTooltip, Portal } from '@chakra-ui/react';

type Placement =
  | 'top' | 'bottom' | 'left' | 'right'
  | 'top-start' | 'top-end' | 'bottom-start' | 'bottom-end';

export interface TooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  placement?: Placement;
  /** Renders the child alone. */
  disabled?: boolean;
  maxW?: number | string;
  showArrow?: boolean;
}

// design: DR-20261128-one-tooltip
/** The app's tooltip. `children` is the trigger: one element that forwards refs. Empty `content` renders the child alone. */
export function Tooltip({
  content, children, placement = 'top', disabled = false,
  maxW = 240, showArrow = true,
}: TooltipProps) {
  if (disabled || content === undefined || content === null || content === '') {
    return <>{children}</>;
  }
  return (
    <ChakraTooltip.Root
      openDelay={250}
      closeDelay={80}
      positioning={{ placement }}
    >
      <ChakraTooltip.Trigger asChild>{children}</ChakraTooltip.Trigger>
      {/* React Flow scales its canvas with a CSS transform, so the tooltip renders on <body>. */}
      <Portal>
        <ChakraTooltip.Positioner>
          <ChakraTooltip.Content
            css={{
              maxWidth: typeof maxW === 'number' ? `${maxW}px` : maxW,
              background: '#1F1D17',
              color: '#F4F2EC',
              fontSize: '11.5px',
              lineHeight: '1.45',
              fontWeight: 500,
              fontFamily: 'var(--chakra-fonts-sans)',
              padding: '7px 10px',
              borderRadius: '8px',
              boxShadow: '0 8px 22px rgba(0,0,0,0.28)',
              border: '1px solid rgba(255,255,255,0.08)',
            }}
          >
            {showArrow && (
              <ChakraTooltip.Arrow
                css={{ '--arrow-background': '#1F1D17' } as React.CSSProperties}
              >
                <ChakraTooltip.ArrowTip />
              </ChakraTooltip.Arrow>
            )}
            {content}
          </ChakraTooltip.Content>
        </ChakraTooltip.Positioner>
      </Portal>
    </ChakraTooltip.Root>
  );
}
