import { useCallback, useEffect, useRef, useState } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { ChevronDown, Clock } from 'lucide-react';
import {
  fetchUsage,
  formatResetIn,
  USAGE_CHANGED_EVENT,
  USAGE_PENDING_EVENT,
  type Usage,
  type UsageMeter, DEFAULT_LIMITED_NODE_CAP } from '../api/usage';
import { useAuth } from '../context/AuthContext';
import { openSignIn } from './SignInModal';
import { P } from '../theme/tokens/palette';
import { Tooltip } from './ui/Tooltip';

const INK = P.ink;
const MAP_FILL = '#3A372E';
const REPORT_FILL = P.amberInk;
const NODE_FILL = '#4F8A78';
const RESEARCH_FILL = '#6B7FA8';
const WARN = P.alert;
const AMBER = P.amber500;
const AMBER_700 = P.amberInk;
const PANEL = P.paperCard;
const BORDER = P.paperEdge;
const MUTED = P.inkMuted;
const GLOW = '0 0 0 3px rgba(232,163,23,0.55)';

interface UsageChipProps {
  variant?: 'full' | 'compact';
  primary?: 'map' | 'report';
}

function ResearchMeters({ usage, onlyNear = false }: { usage: Usage; onlyNear?: boolean }) {
  const r = { used: usage.research_used ?? 0, limit: usage.research_limit ?? 0 };
  const a = { used: usage.academic_used ?? 0, limit: usage.academic_limit ?? 0 };
  if (r.limit <= 0 && a.limit <= 0) return null;
  const near = (m: { used: number; limit: number }) => m.limit > 0 && m.used >= m.limit * 0.6;
  if (onlyNear && !near(r) && !near(a)) return null;
  return (
    <Box data-testid="research-meters">
      {r.limit > 0 && (
        <Meter name="Research checks" hint="planning · relevance" used={r.used} limit={r.limit} fill={RESEARCH_FILL} glow={false} />
      )}
      {a.limit > 0 && (
        <Meter name="Paper searches" used={a.used} limit={a.limit} fill={RESEARCH_FILL} glow={false} />
      )}
      {(r.used >= r.limit || a.used >= a.limit) && (
        <Text fontSize="11px" mb={3} mt={-1.5} style={{ color: MUTED, lineHeight: 1.45 }}>
          Web research uses keyword searches and no papers until midnight UTC.
        </Text>
      )}
    </Box>
  );
}

function Meter({ name, used, limit, fill, glow, hint, credits = 0 }: { name: string; used: number; limit: number; fill: string; glow: boolean; hint?: string; credits?: number }) {
  const hasCredits = credits > 0;
  const total = limit + credits;
  const remaining = Math.max(0, limit - used) + credits;
  const shown = Math.min(used, limit);
  const pct = hasCredits
    ? Math.round((remaining / Math.max(1, total)) * 100)
    : Math.min(100, Math.round((used / Math.max(1, limit)) * 100));
  const atLimit = !hasCredits && used >= limit;
  const rightText = hasCredits ? `${remaining} left` : `${shown} of ${limit} used`;
  const hintText = hasCredits ? `${limit} plan + ${credits} pack` : hint;
  return (
    <Box mb={3}>
      <Flex justify="space-between" align="baseline" mb={1.5} gap={2}>
        <Text fontSize="13px" fontWeight={650} color="fg" minW={0}>
          {name}
          {hintText && <Text as="span" fontSize="10.5px" fontWeight={500} ml={1.5} style={{ color: MUTED }}>{hintText}</Text>}
        </Text>
        <Text fontSize="13px" fontWeight={600} flexShrink={0} whiteSpace="nowrap"
          style={{ color: atLimit ? WARN : P.inkSecondary, fontVariantNumeric: 'tabular-nums' }}>
          {rightText}
        </Text>
      </Flex>
      <Box h="8px" rounded="5px" overflow="hidden" style={{ background: '#ECE9E1', boxShadow: glow ? GLOW : 'none', transition: 'box-shadow 0.4s ease' }}>
        <Box h="100%" rounded="5px" style={{ width: `${pct}%`, background: atLimit ? WARN : fill, transition: 'width 0.35s ease' }} />
      </Box>
    </Box>
  );
}

/**
 * Header chip for the user's usage: the trigger shows one meter, and its popover shows every meter for the plan.
 * Counts change at once on `USAGE_PENDING_EVENT` and reload on `USAGE_CHANGED_EVENT`.
 * @param primary The meter the trigger shows.
 */
export function UsageChip({ variant = 'full', primary = 'map' }: UsageChipProps) {
  const { user, refresh } = useAuth();
  const [usage, setUsage] = useState<Usage | null>(null);
  const [open, setOpen] = useState(false);
  const [glow, setGlow] = useState(false);
  const [pending, setPending] = useState<{ map: number; report: number }>({ map: 0, report: 0 });
  const rootRef = useRef<HTMLDivElement | null>(null);
  const glowTimer = useRef<number | undefined>(undefined);

  const load = useCallback(() => {
    fetchUsage().then(u => { setUsage(u); setPending({ map: 0, report: 0 }); });
  }, []);

  const flashGlow = useCallback(() => {
    setGlow(true);
    window.clearTimeout(glowTimer.current);
    glowTimer.current = window.setTimeout(() => setGlow(false), 1300);
  }, []);

  useEffect(() => {
    const onChanged = () => load();
    const onPending = (e: Event) => {
      const meter = (e as CustomEvent<{ meter: UsageMeter }>).detail?.meter;
      if (meter === 'map' || meter === 'report') {
        setPending(p => ({ ...p, [meter]: p[meter] + 1 }));
        flashGlow();
      }
    };
    window.addEventListener(USAGE_CHANGED_EVENT, onChanged);
    window.addEventListener(USAGE_PENDING_EVENT, onPending);
    return () => {
      window.removeEventListener(USAGE_CHANGED_EVENT, onChanged);
      window.removeEventListener(USAGE_PENDING_EVENT, onPending);
      window.clearTimeout(glowTimer.current);
    };
  }, [load, flashGlow]);

  useEffect(() => { load(); }, [user, load]);

  const settledMaps = usage?.maps_used ?? 0;
  useEffect(() => { if (usage) flashGlow(); /* eslint-disable-next-line */ }, [settledMaps, usage?.reports_used, usage?.nodes_used]);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const sessionStale = !!usage && (usage.session_stale === true || (usage.tier === 'anonymous' && !!user));
  useEffect(() => {
    if (sessionStale) void refresh(true);
  }, [sessionStale, refresh]);

  if (!usage) return null;

  if (sessionStale) {
    return (
      <Tooltip content="The server isn't receiving your signed-in session — sign in again to restore your plan.">
        <Flex
          as="button" align="center" gap={2} h="32px" px={3} rounded="full"
          borderWidth="1px" borderStyle="solid" cursor="pointer" fontFamily="heading"
          style={{ background: '#FBEADF', borderColor: '#F3C9AE', color: WARN }}
          onClick={openSignIn}
        >
          <Text fontSize="12.5px" fontWeight={650}>
            {variant === 'compact' ? 'Signed out' : 'Session expired — sign in'}
          </Text>
        </Flex>
      </Tooltip>
    );
  }

  const isFree = usage.tier === 'free' && usage.maps_allowance !== undefined;
  const isUnlimited = usage.tier === 'unlimited';
  const isAnon = usage.tier === 'anonymous';

  const mapsUsed = isFree
    ? Math.min((usage.maps_allowance_used ?? 0) + pending.map, usage.maps_allowance ?? 0)
    : Math.min(usage.maps_used + pending.map, usage.maps_limit);
  const reportsUsed = isFree
    ? Math.min((usage.reports_allowance_used ?? 0) + pending.report, usage.reports_allowance ?? 0)
    : Math.min(usage.reports_used + pending.report, usage.reports_limit);

  const pUsed = primary === 'report' ? reportsUsed : mapsUsed;
  const pLimit = isFree
    ? (primary === 'report' ? usage.reports_allowance ?? 1 : usage.maps_allowance ?? 3)
    : (primary === 'report' ? usage.reports_limit : usage.maps_limit);
  const pNoun = isFree
    ? (primary === 'report' ? 'full report' : 'expanded map')
    : (primary === 'report' ? 'report' : 'map');
  const pCredits = isFree ? (primary === 'report' ? usage.report_credits ?? 0 : usage.map_credits ?? 0) : 0;
  const pLeft = Math.max(0, pLimit - pUsed) + pCredits;
  const pAtLimit = !isUnlimited && pLeft <= 0;
  const low = !isUnlimited && pLeft === 1;
  const tone = pAtLimit ? WARN : low ? AMBER_700 : INK;
  const toneBg = pAtLimit ? '#FBEADF' : low ? '#FBF3E1' : P.white;
  const toneBorder = pAtLimit ? '#F3C9AE' : low ? '#F6E3B8' : BORDER;
  const usedSegs = isUnlimited ? 0 : Math.round((pUsed / Math.max(1, pLimit)) * 3);
  const mapsAtLimit = pAtLimit;

  const label = isUnlimited
    ? (variant === 'compact' ? '∞' : 'Unlimited')
    : variant === 'compact'
      ? (isFree ? `${pLeft} left` : `${pUsed}/${pLimit}`)
      : pAtLimit ? (isFree ? 'Limited mode' : `${pNoun === 'report' ? 'Reports' : 'Maps'} used up${isAnon ? ' today' : ''}`)
      : low ? `1 ${pNoun} left${isAnon ? ' today' : ''}`
      : isFree ? 'Usage'
      : (variant === 'full' ? "Today's usage" : 'Usage');

  const planLabel = isUnlimited ? 'Unlimited plan'
    : usage.tier === 'free' ? 'Free plan'
    : usage.tier === 'anonymous' ? 'Anonymous' : usage.tier;

  return (
    <Box ref={rootRef} position="relative">
      <Flex
        as="button"
        align="center"
        gap={2}
        h="32px"
        px={variant === 'compact' ? 2.5 : 3}
        rounded="full"
        borderWidth="1px"
        borderStyle="solid"
        cursor="pointer"
        onClick={() => setOpen(o => !o)}
        fontFamily="heading"
        style={{ background: toneBg, borderColor: toneBorder, color: tone, boxShadow: glow ? GLOW : 'none', transition: 'box-shadow 0.4s ease' }}
        _hover={{ opacity: 0.9 }}
      >
        <Flex align="center" gap="2.5px">
          {[0, 1, 2].map(i => (
            <Box key={i} w="5px" h="12px" rounded="2px" style={{ background: i < usedSegs ? (mapsAtLimit ? WARN : low ? AMBER : MAP_FILL) : BORDER }} />
          ))}
        </Flex>
        <Text fontSize="12.5px" fontWeight={650} style={{ color: tone, fontVariantNumeric: 'tabular-nums' }}>{label}</Text>
        <Box as={ChevronDown} w="13px" h="13px" style={{ opacity: 0.6 }} />
      </Flex>

      {open && (
        <Box
          position="absolute"
          top="42px"
          right={0}
          w="284px"
          zIndex="popover"
          rounded="14px"
          borderWidth="1px"
          borderStyle="solid"
          p={4}
          style={{ background: PANEL, borderColor: BORDER, boxShadow: '0 14px 36px rgba(21,20,15,0.16)' }}
        >
          <Text fontSize="14px" fontWeight={700} color="fg" mb={0.5}>
            {isFree || isUnlimited || isAnon ? 'Your plan' : 'Your usage today'}
          </Text>
          <Text fontSize="12px" mb={3.5} style={{ color: MUTED }}>
            {planLabel}{isFree ? '' : isUnlimited ? ' · unmetered' : isAnon ? ' · limited mode' : ' · resets at midnight UTC'}
          </Text>

          {isFree ? (
            <>
              <Meter name="Expanded maps"
                hint={`grown past ${usage.limited_node_cap ?? DEFAULT_LIMITED_NODE_CAP} nodes`}
                credits={usage.map_credits ?? 0}
                used={mapsUsed} limit={usage.maps_allowance ?? 3}
                fill={MAP_FILL} glow={glow && pending.map > 0} />
              <Meter name="Full reports"
                credits={usage.report_credits ?? 0}
                used={reportsUsed} limit={usage.reports_allowance ?? 1}
                fill={REPORT_FILL} glow={glow && pending.report > 0} />
              <Meter name="Nodes today" hint="expand · balance"
                used={usage.nodes_used} limit={usage.nodes_limit}
                fill={NODE_FILL} glow={glow && pending.map === 0 && pending.report === 0} />
              <ResearchMeters usage={usage} />
              {usage.limited && (
                <Box rounded="9px" borderWidth="1px" borderStyle="solid" px={2.5} py={2} mb={3}
                  style={{ background: P.amberTint, borderColor: P.amberLine }}>
                  <Text fontSize="11.5px" lineHeight={1.45} style={{ color: P.amberInk }}>
                    <b>Limited mode</b> — new maps are smaller ({usage.node_cap ?? 16} nodes)
                    and reports are previews.
                  </Text>
                </Box>
              )}
              <Flex align="center" gap={1.5} mb={1} mt={1}>
                <Box as={Clock} w="13px" h="13px" style={{ color: MUTED }} />
                <Text fontSize="12px" style={{ color: MUTED }}>
                  Node budget resets in {formatResetIn(usage.resets_in_seconds)}
                </Text>
              </Flex>
            </>
          ) : isUnlimited ? (
            <>
              <Text fontSize="12.5px" mb={2} style={{ color: P.inkSecondary, lineHeight: 1.5 }}>
                Unlimited futurescapes &amp; full reports, private maps, and the
                biggest map size ({usage.node_cap ?? 100} nodes).
              </Text>
              <Text fontSize="11.5px" mb={3} style={{ color: MUTED, lineHeight: 1.5 }}>
                “Fair use” just means a high daily ceiling that exists to stop
                abuse — normal use won’t reach it. The only budget to watch is
                today’s node balance:
              </Text>
              <Meter name="Nodes today" hint="resets daily"
                used={usage.nodes_used} limit={usage.nodes_limit}
                fill={NODE_FILL} glow={glow} />
              <ResearchMeters usage={usage} onlyNear />
            </>
          ) : isAnon ? (
            <>
              {/* design: DR-20261128-anon-usage-meter */}
              <Box rounded="9px" borderWidth="1px" borderStyle="solid" px={2.5} py={2} mb={3}
                style={{ background: P.amberTint, borderColor: P.amberLine }}>
                <Text fontSize="11.5px" lineHeight={1.45} style={{ color: P.amberInk }}>
                  <b>Limited mode:</b> {usage.maps_limit} small maps a day
                  ({usage.node_cap ?? 16} nodes each), preview reports.
                </Text>
              </Box>
              <Meter name="Maps" used={mapsUsed} limit={usage.maps_limit} fill={MAP_FILL} glow={glow && pending.map > 0} />
              <Meter name="Reports" used={reportsUsed} limit={usage.reports_limit} fill={REPORT_FILL} glow={glow && pending.report > 0} />
              <Meter name="Nodes" hint="expand · balance" used={usage.nodes_used} limit={usage.nodes_limit} fill={NODE_FILL} glow={glow && pending.map === 0 && pending.report === 0} />
              <Flex align="center" gap={1.5} mb={3} mt={1}>
                <Box as={Clock} w="13px" h="13px" style={{ color: MUTED }} />
                <Text fontSize="12px" style={{ color: MUTED }}>Resets in {formatResetIn(usage.resets_in_seconds)}</Text>
              </Flex>
            </>
          ) : (
            <>
              {/* Older backends send no tier capability fields such as maps_allowance. */}
              <Meter name="Maps" used={mapsUsed} limit={usage.maps_limit} fill={MAP_FILL} glow={glow && pending.map > 0} />
              <Meter name="Reports" used={reportsUsed} limit={usage.reports_limit} fill={REPORT_FILL} glow={glow && pending.report > 0} />
              <Meter name="Nodes" hint="expand · balance" used={usage.nodes_used} limit={usage.nodes_limit} fill={NODE_FILL} glow={glow && pending.map === 0 && pending.report === 0} />

              <Flex align="center" gap={1.5} mb={3} mt={1}>
                <Box as={Clock} w="13px" h="13px" style={{ color: MUTED }} />
                <Text fontSize="12px" style={{ color: MUTED }}>Resets in {formatResetIn(usage.resets_in_seconds)}</Text>
              </Flex>
            </>
          )}

          {!user && (
            <>
              <Box
                as="button"
                w="full"
                textAlign="center"
                rounded="10px"
                borderWidth="1px"
                borderStyle="solid"
                py={2.5}
                fontSize="13px"
                fontWeight={700}
                cursor="pointer"
                style={{ background: AMBER, borderColor: P.amber600, color: '#3a2a05' }}
                _hover={{ opacity: 0.92 }}
                onClick={openSignIn}
              >
                Sign in — 3 full futurescapes &amp; a full report
              </Box>
              <Text
                as="button"
                w="full"
                textAlign="center"
                fontSize="12.5px"
                fontWeight={600}
                mt={1.5}
                style={{ color: AMBER_700 }}
                cursor="pointer"
                onClick={openSignIn}
              >
                + bigger maps, cloud save &amp; share
              </Text>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}

export default UsageChip;
