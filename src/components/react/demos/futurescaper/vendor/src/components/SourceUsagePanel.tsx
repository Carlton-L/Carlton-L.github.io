import { Box, Flex, Text } from '@chakra-ui/react';
import type { SourceUsage } from '../utils/mapSidebarStats';
import { P } from '../theme/tokens/palette';
import { Tooltip } from './ui/Tooltip';

/** How many map nodes cite each uploaded document, and how many web research sources are cited. Renders nothing without sources. */
export function SourceUsagePanel({ usage }: { usage: SourceUsage }) {
  const { docs, research } = usage;
  if (docs.length === 0 && research.sources === 0) return null;
  return (
    <Box p={4} borderBottom="1px solid" borderColor="border.muted" data-testid="source-usage">
      <Text fontSize="13px" fontWeight={700} color="fg" fontFamily="heading" mb={2}>Sources cited</Text>
      {docs.map((d) => (
        <Flex key={d.index} align="baseline" gap={2} px={1.5} py="4px">
          <Text fontSize="10.5px" fontWeight={700} color="fg.muted" flexShrink={0}>{d.index}</Text>
          <Tooltip content={d.title}>
            <Text flex={1} minW={0} fontSize="12px" color="fg" truncate>{d.title}</Text>
          </Tooltip>
          <Text fontSize="11.5px" flexShrink={0} color={d.citedNodes ? 'fg.muted' : P.amberInk}
            fontWeight={d.citedNodes ? 400 : 700} style={{ fontVariantNumeric: 'tabular-nums' }}>
            {d.citedNodes ? `${d.citedNodes} ${d.citedNodes === 1 ? 'node' : 'nodes'}` : 'not cited'}
          </Text>
        </Flex>
      ))}
      {research.sources > 0 && (
        <Text fontSize="11.5px" color="fg.muted" px={1.5} pt={docs.length ? 2 : 0}>
          Web research: {research.citedSources} of {research.sources} sources cited
          {research.citations ? ` (${research.citations} citations)` : ''}.
        </Text>
      )}
    </Box>
  );
}
