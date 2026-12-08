import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { useNavigate } from 'react-router-dom';
import { fitTools, type FitState } from '../utils/headerFit';

export interface ToolsFit {
  /** True when the header row is too narrow for the tools at full size. */
  compact: boolean;
}

interface AppHeaderProps {
  /** Short plain-text label after the wordmark. */
  subtitle?: string;
  /** Rendered after the subtitle. */
  meta?: ReactNode;
  /** Rendered on the right, before `right`. A function is called with `compact` while the row is too narrow for it. */
  tools?: ReactNode | ((fit: ToolsFit) => ReactNode);
  /** Rendered on the right. */
  right?: ReactNode;
  /** The wordmark's target: a route, a click handler, or `false` for plain text. Defaults to `/`. */
  home?: string | (() => void) | false;
  /** Spans the whole window in place of the centred 1280px column. */
  fullWidth?: boolean;
}

function Wordmark() {
  return (
    <Text fontFamily="heading" fontSize="19px" fontWeight={800} letterSpacing="-0.02em" color="fg">
      Futurescaper
    </Text>
  );
}

function WordmarkButton({ onClick }: { onClick: () => void }) {
  return (
    <Flex
      as="button"
      align="center"
      onClick={onClick}
      cursor="pointer"
      _hover={{ opacity: 0.75 }}
      transition="opacity 0.15s"
    >
      <Wordmark />
    </Flex>
  );
}

function WordmarkRoute({ to }: { to: string }) {
  const navigate = useNavigate();
  return <WordmarkButton onClick={() => navigate(to)} />;
}

// design: DR-20261129-one-page-header
/** The sticky page header: the Futurescaper wordmark, an optional subtitle and meta, then tools and a slot on the right. */
export function AppHeader({ subtitle, meta, tools, right, home = '/', fullWidth = false }: AppHeaderProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<FitState>({ compact: false, needed: 0 });

  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!row || typeof ResizeObserver === 'undefined') return;
    const measure = () => setFit((s) => fitTools(s, { available: row.clientWidth, content: row.scrollWidth }));
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    Array.from(row.children).forEach((child) => observer.observe(child));
    measure();
    return () => observer.disconnect();
  }, [fit.compact]);

  const toolsNode = typeof tools === 'function' ? tools({ compact: fit.compact }) : tools;

  return (
    <Box
      as="header"
      position="sticky"
      top={0}
      zIndex="sticky"
      bg="bg.canvas"
      borderBottom="1px solid"
      borderColor="border.muted"
    >
      <Flex ref={rowRef} align="center" gap={3} px={6} minH="64px" {...(fullWidth ? {} : { maxW: '1280px', mx: 'auto' })}>
        {/* design: DR-20261128-subtitles-not-links */}
        {home === false ? (
          <Flex align="center"><Wordmark /></Flex>
        ) : typeof home === 'string' ? (
          <WordmarkRoute to={home} />
        ) : (
          <WordmarkButton onClick={home} />
        )}
        {subtitle && (
          <>
            <Box w="1px" h="18px" bg="border.muted" flexShrink={0} display={{ base: 'none', md: 'block' }} />
            <Text fontSize="11px" fontWeight={600} letterSpacing="0.14em" textTransform="uppercase" color="fg.muted" whiteSpace="nowrap" display={{ base: 'none', md: 'block' }}>
              {subtitle}
            </Text>
          </>
        )}
        {meta}
        {toolsNode && (
          <Flex align="center" gap={3} ml="auto" flexShrink={0}>
            {toolsNode}
          </Flex>
        )}
        {right && (
          <Flex align="center" gap={2} ml={toolsNode ? undefined : 'auto'} flexShrink={0}>
            {right}
          </Flex>
        )}
      </Flex>
    </Box>
  );
}
