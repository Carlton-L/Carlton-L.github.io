import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { Box, Flex, Text, Button, Portal } from '@chakra-ui/react';
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
  useNodesState,
  useEdgesState,
  ConnectionMode,
  MarkerType,
  BackgroundVariant,
  type Node,
  type Edge,
  type ReactFlowInstance,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import {
  type FutureInput,
  type Consequence,
  type STEEPCategory,
  type Sentiment,
  type ConsequenceOrder,
  type Probability,
  type Importance,
  type GenerationParams,
  STEEP_LABELS,
  type GenerationConfig,
  DEFAULT_GENERATION_CONFIG,
  type ReportData,
  type ReportGenerationPhase,
} from '../types';
import {
  generateComprehensiveFuturescape,
  setPendingCaptchaToken,
  CaptchaRequiredError,
  CaptchaInvalidError,
  RateLimitedError,
  ServiceBusyError,
  generateSolutionIdeas,
  generateConsequencesWithAI,
  generateChildConsequencesWithAI,
  classifyCategoryViaProxy,
  setActiveMapContext,
  isNodeCapError,
  upgradeMapViaProxy,
  MAP_CAPACITY_EVENT,
  type MapCapacityDetail,
  type GenerationPhase,
} from '../api/proxy';
import {
  getStoredEditorDensity,
  setEditorDensity as persistEditorDensity,
  getRememberedDraftMode,
  setRememberedDraftMode,
} from '../utils/uiPrefs';
import { Turnstile } from './Turnstile';
import { ConsequenceNode, SeedNode, type ConsequenceNodeData, type SeedNodeData } from './ConsequenceNode';
import { AddNodeGate, AiGenerateGate } from './nodes/NodeToolbar';
import { type DraftMode, type DraftState } from './nodes/draftState';
import { getCategoryColors } from '../theme/helpers';
import { useNavigate } from 'react-router-dom';
import { ExportPanel } from './ExportPanel';
import { MapFilterLegend } from './MapFilterLegend';
import { MetroEdge } from './edges/MetroEdge';
import { SaveButton } from './SaveButton';
import { PublishButton } from './PublishButton';
import { useSaveFuturescape } from '../hooks/useSaveFuturescape';
import { UsageChip } from './UsageChip';
import { AppHeader } from './AppHeader';
import { SteepFilterRow } from './SteepFilterRow';
import { AccountButton } from './AccountButton';
import { useReportSession } from '../context/ReportSession';
import { CoveragePanel } from './CoveragePanel';
import { planBalanceTargets, BALANCE_BUDGET } from '../utils/balanceCoverage';
import { ReportCtaCard, type ReportCardState } from './ReportCtaCard';
import { MapThumbnail } from './MapThumbnail';
import { mapFingerprint } from '../utils/mapFingerprint';
import { computeGraphStatistics, computeStructuralInsights } from '../utils/graphStats';
import { generateReport } from '../api/reportGeneration';
import { notifyUsagePending, notifyUsageChanged, fetchUsage, formatResetIn, USAGE_CHANGED_EVENT, type Usage, DEFAULT_LIMITED_NODE_CAP } from '../api/usage';
import type { FuturescapeDataPayload } from '../api/persistence';
import { ArrowLeft, AlertCircle, FileText, TrendingUp, TrendingDown, Loader2, X, Sparkles, Hammer, LayoutGrid, ChevronRight, ChevronDown, Eye, EyeOff, Cable, Unlink, ArrowRightLeft, CheckCircle2, Star, Maximize2, Minimize2 } from 'lucide-react';
import { findRelevantSubjects, type RelevantSubject } from '../api/subjects';
import { dropEmptyConsequences } from '../utils/consequenceHygiene';
import { byUserAfterEdit, byUserOnCommit } from '../utils/authorship';
import { computeMapSidebarStats, computeMapTldr, computeSourceUsage } from '../utils/mapSidebarStats';
import { SourceUsagePanel } from './SourceUsagePanel';
import { mergeGeneratedNotes, setCitationSources, type CitationSource } from '../utils/citations';
import { MIN_REPORT_CONSEQUENCES, reportConsequenceCount, reportGateNote } from '../utils/reportReadiness';
import { hasUsedAnonReport, markAnonReportUsed } from '../utils/anonReport';
import { openSignIn } from './SignInModal';
import { reportForExport } from '../utils/futurescapeFileExport';
import { useClaimAnonReport } from '../hooks/useClaimAnonReport';
import { getDraftOwner } from '../utils/draftStore';
import { RelatedSubjects } from './RelatedSubjects';
import { getOptimalHandles, computeFocusPositions, type Position } from '../layout';
import { computeTidyLayout, placeCards } from '../tidyLayout';
import { ChakraButton, ChakraFlexButton } from './ui/chakra-elements';
import { Tooltip } from './ui/Tooltip';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { ArrangeUndoToast } from './ArrangeUndoToast';
import { P } from '../theme/tokens/palette';
import { Modal } from './ui/Modal';

const nodeTypes = {
  seed: SeedNode,
  consequence: ConsequenceNode,
};

let _manualNodeSeq = 0;
function newManualId(): string {
  return `manual-${Date.now()}-${_manualNodeSeq++}`;
}

const edgeTypes = {
  metro: MetroEdge,
};

interface ImportedData {
  input: FutureInput;
  consequences: Consequence[];
  mapLayout?: { nodes: Array<{ id: string; position: { x: number; y: number } }> };
}

const ARRANGE_PROMPT_AFTER = 25;
const ARRANGE_UNDO_MS = 12000;

function savedLayoutPositions(layout?: ImportedData['mapLayout']): Map<string, Position> | null {
  if (!layout || !Array.isArray(layout.nodes)) return null;
  const out = new Map<string, Position>();
  for (const n of layout.nodes) {
    const x = n?.position?.x, y = n?.position?.y;
    if (typeof n?.id === 'string' && typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y)) {
      out.set(n.id, { x, y });
    }
  }
  const cards = [...out].filter(([id]) => id !== 'seed').map(([, p]) => p);
  if (cards.length === 0) return null;
  if (cards.length > 1 && cards.every(p => p.x === cards[0].x && p.y === cards[0].y)) return null;
  return out;
}

interface FuturescapeMapProps {
  input: FutureInput;
  onBack: () => void;
  onApiError?: () => void;
  importedData?: ImportedData | null;
  manualMode?: boolean;
  generationConfig?: GenerationConfig;
  hideSaveToCloud?: boolean;
  initialReport?: ReportData | null;
  initialReportFingerprint?: string | null;
  onPersist?: (snapshot: { consequences: Consequence[]; mapLayout: { nodes: Array<{ id: string; position: { x: number; y: number } }> }; report: ReportData | null; reportFingerprint: string | null; simplifiedView: boolean; mapUpgradedCap: number | null; generationComplete: boolean }) => void;
  mapId?: string;
  initialMapUpgradedCap?: number | null;
  initialSimplifiedView?: boolean;
  citationSources?: CitationSource[] | null;
  capAtLimited?: boolean;
  baselineNodeCount?: number;
  seedFirstOrder?: Consequence[];
  interruptedRestore?: boolean;
}

type ExtendedPhase = 'idle' | 'first-order' | 'second-order' | 'third-order' | 'fourth-order' | 'fifth-order' | 'solutions' | 'complete';

const PHASE_BY_ORDER: Record<number, ExtendedPhase> = {
  1: 'first-order', 2: 'second-order', 3: 'third-order', 4: 'solutions', 5: 'solutions',
};

function canDragNode(c: Consequence, editingNodeId: string | null, generationRunning: boolean): boolean {
  return !c.id.startsWith('placeholder-') && !c.draft && editingNodeId !== c.id && !generationRunning;
}

function isBeingGenerated(phase: ExtendedPhase, order: number): boolean {
  return phase !== 'complete' && phase !== 'idle' && phase === PHASE_BY_ORDER[order];
}

// Fallback when /usage returns no node_cap.
const MAP_NODE_CAP = 60;

export function FuturescapeMap({ input, onBack, onApiError, importedData, manualMode = false, generationConfig = DEFAULT_GENERATION_CONFIG, hideSaveToCloud = false, initialReport = null, initialReportFingerprint = null, onPersist, initialSimplifiedView, mapId, initialMapUpgradedCap = null, citationSources = null, capAtLimited = false, baselineNodeCount = 0, seedFirstOrder, interruptedRestore = false }: FuturescapeMapProps) {
  const navigate = useNavigate();
  const { setSession: setReportSession } = useReportSession();

  const [consequences, setConsequences] = useState<Consequence[]>(importedData?.consequences || []);
  // design: DR-20261130-one-density-toggle
  const [simplifiedView, setSimplifiedView] = useState<boolean>(() => {
    if (initialSimplifiedView !== undefined) return initialSimplifiedView;
    const stored = getStoredEditorDensity();
    if (stored) return stored === 'simplified';
    return manualMode;
  });
  const handleToggleSimple = useCallback(() => {
    setSimplifiedView((v) => {
      const next = !v;
      persistEditorDensity(next ? 'simplified' : 'detailed');
      return next;
    });
  }, []);
  const initialDraftMode = useCallback((): DraftMode => getRememberedDraftMode() ?? 'fork', []);
  const [presentationMode, setPresentationMode] = useState(false);
  const enterPresentation = useCallback(() => {
    setPresentationMode(true);
    document.documentElement.requestFullscreen?.().catch(() => {});
  }, []);
  const exitPresentation = useCallback(() => {
    setPresentationMode(false);
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, []);
  useEffect(() => {
    if (!presentationMode) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') exitPresentation(); };
    const onFsChange = () => { if (!document.fullscreenElement) setPresentationMode(false); };
    window.addEventListener('keydown', onKey);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, [presentationMode, exitPresentation]);

  const [usageInfo, setUsageInfo] = useState<Usage | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { fetchUsage().then((u) => { if (alive && u) setUsageInfo(u); }); };
    load();
    window.addEventListener(USAGE_CHANGED_EVENT, load);
    return () => { alive = false; window.removeEventListener(USAGE_CHANGED_EVENT, load); };
  }, []);
  const [mapUpgradedCap, setMapUpgradedCap] = useState<number | null>(initialMapUpgradedCap);
  useEffect(() => {
    const onCapacity = (e: Event) => {
      const d = (e as CustomEvent<MapCapacityDetail>).detail;
      if (!d || (mapId && d.mapId && d.mapId !== mapId)) return;
      if (d.reverted) { setMapUpgradedCap(null); return; }
      if (d.upgraded && d.cap) setMapUpgradedCap(d.cap);
    };
    window.addEventListener(MAP_CAPACITY_EVENT, onCapacity);
    return () => window.removeEventListener(MAP_CAPACITY_EVENT, onCapacity);
  }, [mapId]);
  const realNodeCount = useMemo(
    () => consequences.filter(c => c.text && c.text.trim().length > 0).length,
    [consequences],
  );
  const ownedNodeCount = Math.max(0, realNodeCount - baselineNodeCount);
  setActiveMapContext({ mapId, nodeCount: realNodeCount, baseline: baselineNodeCount });
  setCitationSources(citationSources);

  const limitedCap = usageInfo?.limited_node_cap ?? DEFAULT_LIMITED_NODE_CAP;
  const tierCap = usageInfo && typeof usageInfo.node_cap === 'number' && usageInfo.node_cap > 0
    ? usageInfo.node_cap : MAP_NODE_CAP;
  const upgradesLeft = Math.max(0, usageInfo?.upgraded_maps_remaining ?? 0);
  const isFreeTier = usageInfo?.tier === 'free';
  const freeWithSlots = isFreeTier && !mapUpgradedCap && upgradesLeft > 0;
  const mapCap = mapUpgradedCap ?? tierCap;
  const atNodeCap = ownedNodeCount >= mapCap;
  const CAP_MESSAGE = baselineNodeCount > 0
    ? (usageInfo?.tier === 'anonymous'
        ? `You've added the ${mapCap} nodes your plan allows on top of this branched map. Sign in for bigger maps, or delete a node to add another.`
        : `You've added the ${mapCap} nodes your plan allows on top of this branched map. Upgrade for bigger maps, or delete a node to add another.`)
    : (usageInfo?.tier === 'anonymous'
        ? `Map's at ${mapCap} nodes. Sign in for bigger maps, or delete a node to add another.`
        : `This map is full (${mapCap} nodes on your current plan). Upgrade for bigger maps, or delete a node to add another.`);

  // design: DR-20261128-explain-unavailable-actions
  const nodesMeterNote: string | null =
    usageInfo && usageInfo.nodes_limit > 0 && usageInfo.nodes_used >= usageInfo.nodes_limit
      ? `You've hit today's fair-use limit for AI node expansions (${usageInfo.nodes_used}/${usageInfo.nodes_limit}). `
        + `It resets in ${formatResetIn(usageInfo.resets_in_seconds)}`
        + (usageInfo.tier === 'anonymous' ? ' — signing in raises it.' : '.')
      : null;

  // design: DR-20261130-upgrade-asks-first
  const [crossingConfirm, setCrossingConfirm] = useState<null | { proceed: () => void }>(null);
  const [crossingBusy, setCrossingBusy] = useState(false);
  const [crossingError, setCrossingError] = useState<string | null>(null);
  const confirmCrossingRef = useRef<(added: number, proceed: () => void) => void>(() => {});
  confirmCrossingRef.current = (added: number, proceed: () => void) => {
    const crosses = freeWithSlots
      && ownedNodeCount <= limitedCap
      && ownedNodeCount + added > limitedCap;
    if (crosses) setCrossingConfirm({ proceed });
    else proceed();
  };
  const [generationPhase, setGenerationPhase] = useState<ExtendedPhase>(importedData ? 'complete' : (manualMode ? 'complete' : 'idle'));
  const [progressMessage, setProgressMessage] = useState<string>('');
  const [banner, setBanner] = useState<{
    severity: 'error' | 'notice';
    message: string;
    action?: { label: string; onClick: () => void };
  } | null>(null);
  const setError = useCallback((msg: string | null) => {
    setBanner(msg === null ? null : { severity: 'error', message: msg });
  }, []);
  const setNotice = useCallback((msg: string) => {
    setBanner({ severity: 'notice', message: msg });
  }, []);
  const [showTLDR, setShowTLDR] = useState(true);
  const incomingHandleMapRef = useRef<Map<string, string[]>>(new Map());
  const outgoingHandleMapRef = useRef<Map<string, string[]>>(new Map());
  const [showNewHighlight, setShowNewHighlight] = useState(false);
  const [lastExpansionTime, setLastExpansionTime] = useState<number | null>(null);
  const [relatedSubjects, setRelatedSubjects] = useState<RelevantSubject[]>([]);
  const [isLoadingSubjects, setIsLoadingSubjects] = useState(false);
  const subjectsRequested = useRef(false);
  const subjectsConsequenceCount = useRef(0);
  const generationStarted = useRef(importedData ? true : (manualMode ? true : false));

  const [reportData, setReportData] = useState<ReportData | null>(initialReport);
  const [reportPhase, setReportPhase] = useState<ReportGenerationPhase>(initialReport ? 'ready' : 'idle');
  const [reportFingerprint, setReportFingerprint] = useState<string | null>(initialReportFingerprint);
  const reportFingerprintRef = useRef<string | null>(initialReportFingerprint);
  const [reportCardCollapsed, setReportCardCollapsed] = useState<boolean>(() => {
    try { return sessionStorage.getItem('fs:reportCardCollapsed') === '1'; } catch { return false; }
  });
  const toggleReportCard = useCallback((collapsed: boolean) => {
    setReportCardCollapsed(collapsed);
    try { sessionStorage.setItem('fs:reportCardCollapsed', collapsed ? '1' : '0'); } catch { /* sessionStorage throws when storage is blocked */ }
  }, []);

  const [activeNodeId, setActiveNodeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);

  const [generatingFillIds, setGeneratingFillIds] = useState<Set<string>>(new Set());

  const [draftStates, setDraftStates] = useState<Map<string, DraftState>>(new Map());
  const setDraftEntry = useCallback((id: string, patch: Partial<DraftState>) => {
    setDraftStates(prev => {
      const next = new Map(prev);
      const cur = next.get(id) ?? { mode: 'generate' as DraftMode, params: {} };
      next.set(id, { ...cur, ...patch });
      return next;
    });
  }, []);
  const clearDraftEntries = useCallback((ids: Iterable<string>) => {
    setDraftStates(prev => {
      const next = new Map(prev);
      let changed = false;
      for (const id of ids) { if (next.delete(id)) changed = true; }
      return changed ? next : prev;
    });
  }, []);

  const [edgePopover, setEdgePopover] = useState<{
    edgeId: string;
    parentId: string;
    childId: string;
    screenX: number;
    screenY: number;
  } | null>(null);

  const [connectModeSourceId, setConnectModeSourceId] = useState<string | null>(null);
  const [connectMousePos, setConnectMousePos] = useState<{ x: number; y: number } | null>(null);
  const [isShiftHeld, setIsShiftHeld] = useState(false);

  const [verbosity, setVerbosity] = useState<'concise' | 'detailed'>(input.verbosity || 'concise');

  const effectiveInput = useMemo<FutureInput>(
    () => ({ ...input, verbosity }),
    [input, verbosity]
  );

  const isGenerationRunning = generationPhase !== 'complete' && generationPhase !== 'idle';

  const [captchaOpen, setCaptchaOpen] = useState(false);
  const captchaPromiseRef = useRef<{
    resolve: (token: string) => void;
    reject: (err: Error) => void;
  } | null>(null);

  const awaitCaptcha = useCallback((): Promise<string> => {
    if (captchaPromiseRef.current) {
      return Promise.reject(
        new Error(
          'Another action is already waiting for captcha — please solve ' +
            'the open challenge first.',
        ),
      );
    }
    return new Promise<string>((resolve, reject) => {
      captchaPromiseRef.current = { resolve, reject };
      setCaptchaOpen(true);
    });
  }, []);

  const handleCaptchaVerified = useCallback((token: string) => {
    setCaptchaOpen(false);
    captchaPromiseRef.current?.resolve(token);
    captchaPromiseRef.current = null;
  }, []);

  const handleCaptchaCancel = useCallback(() => {
    setCaptchaOpen(false);
    captchaPromiseRef.current?.reject(new Error('Captcha cancelled by user'));
    captchaPromiseRef.current = null;
  }, []);

  const withCaptchaRetry = useCallback(
    async <T,>(fn: () => Promise<T>): Promise<T> => {
      try {
        return await fn();
      } catch (err) {
        if (err instanceof CaptchaRequiredError || err instanceof CaptchaInvalidError) {
          const token = await awaitCaptcha();
          setPendingCaptchaToken(token);
          return await fn();
        }
        throw err;
      }
    },
    [awaitCaptcha]
  );

  const formatErrorForUi = useCallback((err: unknown): string => {
    // design: DR-20261130-errors-show-a-way-forward
    if (isNodeCapError(err)) {
      return (
        `This map is at its size limit for your plan (${mapCap} nodes). ` +
        `Remove a node or two to make room, upgrade for bigger maps, or start a new map.`
      );
    }
    if (err instanceof ServiceBusyError) {
      return (
        `Futurescaper is experiencing high demand right now, so generation is ` +
        `paused briefly. Please try again in a few minutes.`
      );
    }
    if (err instanceof RateLimitedError) {
      const hours = Math.max(1, Math.ceil(err.detail.retry_after_seconds / 3600));
      const what =
        err.detail.meter === 'report' ? 'reports'
        : err.detail.meter === 'nodes' ? 'node expansions'
        : 'new maps';
      return (
        `You've hit today's fair-use limit for ${what} ` +
        `(${err.detail.current_count}/${err.detail.limit}). It resets in ` +
        `~${hours} hour${hours === 1 ? '' : 's'} — signing in raises it.`
      );
    }
    return (err as Error).message;
  }, [mapCap]);

  useEffect(() => {
    if (!showNewHighlight) return;
    const timer = setTimeout(() => setShowNewHighlight(false), 5000);
    return () => clearTimeout(timer);
  }, [showNewHighlight, lastExpansionTime]);

  useEffect(() => {
    if (!connectModeSourceId) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setConnectModeSourceId(null);
        setConnectMousePos(null);
      }
      if (e.key === 'Shift') setIsShiftHeld(true);
    };
    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.key === 'Shift') setIsShiftHeld(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      setIsShiftHeld(false);
    };
  }, [connectModeSourceId]);

  useEffect(() => {
    if (!connectModeSourceId) return;
    const handleMouseMove = (e: MouseEvent) => {
      setConnectMousePos({ x: e.clientX, y: e.clientY });
    };
    window.addEventListener('mousemove', handleMouseMove);
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [connectModeSourceId]);

  const [highlightFilters, setHighlightFilters] = useState({
    categories: ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'] as STEEPCategory[],
    sentiments: ['positive', 'negative', 'neutral'] as Sentiment[],
    orders: [1, 2, 3, 4, 5] as ConsequenceOrder[],
    probabilities: ['probable', 'plausible', 'possible'] as Probability[],
    importance: ['critical', 'high', 'medium', 'low'] as Importance[],
    showIdeas: true,
  });

  const [pendingDelete, setPendingDelete] = useState<{
    id: string;
    descendantIds: string[];
    orphanUpdates?: Map<string, string[]>;
    directChildIds: string[];
  } | null>(null);

  // Without a type argument, useNodesState types nodes as Node<Record<string, unknown>>.
  type FsNode = Node<ConsequenceNodeData> | Node<SeedNodeData>;
  const [nodes, setNodes, onNodesChange] = useNodesState<FsNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);

  const nodesRef = useRef<Node[]>([]);
  nodesRef.current = nodes;
  const [layoutRevision, setLayoutRevision] = useState(0);

  const preFocusPositionsRef = useRef<Map<string, Position> | null>(null);

  const persistRef = useRef<() => void>(() => {});
  persistRef.current = () => {
    onPersist?.({
      consequences,
      mapLayout: { nodes: nodesRef.current.map(n => ({ id: n.id, position: preFocusPositionsRef.current?.get(n.id) ?? n.position })) },
      report: reportData,
      reportFingerprint: reportFingerprintRef.current,
      simplifiedView,
      mapUpgradedCap,
      generationComplete: manualMode || !!importedData || generationPhase === 'complete',
    });
  };
  useEffect(() => {
    if (!onPersist) return;
    const id = setTimeout(() => persistRef.current(), 500);
    return () => clearTimeout(id);
  }, [consequences, reportData, simplifiedView, onPersist, layoutRevision]);
  useEffect(() => {
    if (!onPersist) return;
    const flush = () => persistRef.current();
    window.addEventListener('beforeunload', flush);
    return () => {
      window.removeEventListener('beforeunload', flush);
      flush();
    };
  }, [onPersist]);

  const interruptedNoticeShownRef = useRef(false);
  useEffect(() => {
    if (interruptedRestore && !interruptedNoticeShownRef.current) {
      interruptedNoticeShownRef.current = true;
      setNotice("This map’s automatic build was interrupted, so some branches may be missing. Use Balance coverage or a node’s Generate to grow it.");
    }
  }, [interruptedRestore, setNotice]);

  const [focusAnimClass, setFocusAnimClass] = useState<string>('');
  const focusAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevActiveNodeIdRef = useRef<string | null>(null);

  const reactFlowInstanceRef = useRef<ReactFlowInstance<FsNode, Edge> | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);

  const openReport = useCallback((report: ReportData) => {
    const reportConsequences = dropEmptyConsequences(consequences);
    const draftIds = new Set(consequences.filter(c => c.draft).map(c => c.id));
    const reportNodes = nodesRef.current.filter(n => !draftIds.has(n.id));
    onPersist?.({
      consequences: reportConsequences,
      mapLayout: { nodes: reportNodes.map(n => ({ id: n.id, position: preFocusPositionsRef.current?.get(n.id) ?? n.position })) },
      report,
      reportFingerprint: reportFingerprintRef.current,
      simplifiedView,
      mapUpgradedCap,
      generationComplete: manualMode || !!importedData || generationPhase === 'complete',
    });
    setReportSession({
      report,
      input,
      consequences: reportConsequences,
      mapNodes: reportNodes as Node[],
      mapEdges: edges,
      mapId,
      ownerId: getDraftOwner() ?? undefined,
    });
    navigate('/report');
  }, [input, consequences, edges, navigate, setReportSession, onPersist, simplifiedView, mapUpgradedCap, mapId]);

  const handleSaveFeatured = useCallback(() => {
    const clean = dropEmptyConsequences(consequences);
    const draftIds = new Set(consequences.filter(c => c.draft).map(c => c.id));
    const positions = nodesRef.current
      .filter(n => !draftIds.has(n.id))
      .map(n => ({ id: n.id, position: n.position }));
    const viewport = reactFlowInstanceRef.current?.getViewport() ?? { x: 0, y: 0, zoom: 1 };
    const payload: FuturescapeDataPayload = {
      version: 1,
      savedAt: new Date().toISOString(),
      input,
      consequences: clean,
      report: reportForExport(reportData),
      reportFingerprint: reportFingerprintRef.current,
      mapLayout: { nodes: positions, viewport: { x: viewport.x, y: viewport.y, zoom: viewport.zoom } },
    };
    const slug = (input.title || 'futurescape')
      .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'futurescape';
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [consequences, input, reportData]);

  const featuredToolsEnabled =
    import.meta.env.DEV ||
    (typeof window !== 'undefined' && window.localStorage.getItem('fs:featured-tools') === '1');

  const isHighlighted = useCallback((c: Consequence): boolean => {
    if (c.draft) return true;
    const { categories, sentiments, orders, probabilities, importance, showIdeas } = highlightFilters;

    const allEmpty = categories.length === 0 && sentiments.length === 0 &&
      orders.length === 0 && probabilities.length === 0 &&
      importance.length === 0 && !showIdeas;
    if (allEmpty) return false;

    const isSolOrIdea = c.nodeType === 'action';
    if (isSolOrIdea && !showIdeas) return false;

    return (
      (categories.length === 0 || categories.includes(c.category)) &&
      (sentiments.length === 0 || sentiments.includes(c.sentiment)) &&
      (orders.length === 0 || orders.includes(c.order)) &&
      (probabilities.length === 0 || !c.probability || probabilities.includes(c.probability)) &&
      (importance.length === 0 || !c.importance || importance.includes(c.importance))
    );
  }, [highlightFilters]);

  const consequenceMap = useMemo(() => {
    const m = new Map<string, Consequence>();
    for (const c of consequences) m.set(c.id, c);
    return m;
  }, [consequences]);



  const stats = useMemo(() => computeMapSidebarStats(consequences), [consequences]);

  const tldrSummary = useMemo(
    () => computeMapTldr(consequences, stats.byCategory),
    [consequences, stats.byCategory],
  );
  const sourceUsage = useMemo(
    () => computeSourceUsage(consequences, citationSources, { aiGenerated: !manualMode }),
    [consequences, citationSources, manualMode],
  );

  const handleStartEdit = useCallback((id: string) => {
    if (isGenerationRunning) return;
    setEditingNodeId(id);
    setActiveNodeId(null);
  }, [isGenerationRunning]);

  const handleSaveEdit = useCallback((id: string, updates: Partial<Consequence>) => {
    setConsequences(prev =>
      prev.map(c => {
        if (c.id !== id) return c;
        const byUser = byUserAfterEdit(c, updates.text);
        return byUser ? { ...c, ...updates, byUser } : { ...c, ...updates };
      })
    );
    setEditingNodeId(null);
    if (updates.text !== undefined && !updates.text.trim()) {
      setConsequences(prev => prev.filter(c => c.id !== id));
    }
  }, []);

  const handleCancelEdit = useCallback((id: string) => {
    const node = consequenceMap.get(id);
    if (node && !node.text.trim()) {
      setConsequences(prev => prev.filter(c => c.id !== id));
    }
    setEditingNodeId(null);
  }, [consequences]);


  const handleSeedAddChild = useCallback(() => {
    if (isGenerationRunning) return;
    if (atNodeCap) { setError(CAP_MESSAGE); return; }
    const newId = newManualId();
    const newConsequence: Consequence = {
      id: newId,
      text: '',
      sentiment: 'neutral',
      category: 'social',
      order: 1,
      parentIds: ['seed'],
      probability: 'plausible',
      importance: 'medium',
      isManual: true,
      draft: true,
    };
    setConsequences(prev => [...prev, newConsequence]);
    setDraftEntry(newId, { mode: initialDraftMode(), params: {} });
    setActiveNodeId(null);
  }, [isGenerationRunning, atNodeCap, CAP_MESSAGE, setError, setDraftEntry]);

  const handleAddChild = useCallback((parentId: string) => {
    if (isGenerationRunning) return;
    if (atNodeCap) { setError(CAP_MESSAGE); return; }
    const parent = consequenceMap.get(parentId);
    const newOrder = parent ? (Math.min(parent.order + 1, 5) as ConsequenceOrder) : 1;
    const newId = newManualId();
    const newConsequence: Consequence = {
      id: newId,
      text: '',
      sentiment: 'neutral',
      category: parent?.category || 'social',
      order: newOrder,
      parentIds: [parentId],
      probability: 'plausible',
      importance: 'medium',
      isManual: true,
      draft: true,
    };
    setConsequences(prev => [...prev, newConsequence]);
    setDraftEntry(newId, { mode: initialDraftMode(), params: {} });
    setActiveNodeId(null);
  }, [consequences, isGenerationRunning, atNodeCap, CAP_MESSAGE, setError, setDraftEntry]);

  const handleSetDraftMode = useCallback((id: string, mode: DraftMode) => {
    if (mode === 'generate' || mode === 'edit') setRememberedDraftMode(mode);
    setDraftEntry(id, { mode });
  }, [setDraftEntry]);
  const handleChangeDraftParams = useCallback((id: string, params: GenerationParams) => {
    setDraftEntry(id, { params });
  }, [setDraftEntry]);
  const handleVerbosityChange = useCallback((id: string, v: 'concise' | 'detailed') => {
    setVerbosity(v);
    setDraftStates(prev => {
      if (!prev.has(id)) return prev;
      const next = new Map(prev);
      next.set(id, { ...prev.get(id)!, verbosity: v });
      return next;
    });
  }, []);
  const handleUpdateDraft = useCallback((id: string, updates: Partial<Consequence>) => {
    setConsequences(prev => prev.map(c => c.id === id ? { ...c, ...updates } : c));
    setDraftStates(prev => {
      const cur = prev.get(id);
      if (!cur?.sentimentMismatch || updates.sentiment !== cur.sentimentMismatch) return prev;
      const next = new Map(prev);
      next.set(id, { ...cur, sentimentMismatch: null });
      return next;
    });
  }, []);
  const handleDiscardDraft = useCallback((id: string) => {
    setConsequences(prev => prev
      .filter(c => c.id !== id)
      .map(c => c.parentIds.includes(id) ? { ...c, parentIds: c.parentIds.filter(pid => pid !== id) } : c)
    );
    clearDraftEntries([id]);
    setActiveNodeId(null);
  }, [clearDraftEntries]);

  const handleCommitDraft = useCallback((
    id: string,
    updates: Partial<Consequence>,
    opts?: { autoDetectCategory?: boolean },
  ) => {
    if (updates.text !== undefined && !updates.text.trim()) {
      setConsequences(prev => prev.filter(c => c.id !== id));
      clearDraftEntries([id]);
      return;
    }
    const expandTime = Date.now();
    const draft = draftStates.get(id);
    setConsequences(prev => prev.map(c => {
      if (c.id !== id) return c;
      const committed: Consequence = { ...c, ...updates, draft: false, expandedAt: expandTime };
      const byUser = byUserOnCommit(draft, committed.text);
      if (byUser) committed.byUser = byUser;
      else delete committed.byUser;
      return committed;
    }));
    clearDraftEntries([id]);
    setActiveNodeId(id);
    setLastExpansionTime(expandTime);
    setShowNewHighlight(true);
    // design: DR-20261130-auto-category-never-blocks
    if (opts?.autoDetectCategory && updates.text?.trim()) {
      classifyCategoryViaProxy(updates.text).then((cat) => {
        if (!cat) return;
        setConsequences(prev => prev.map(c => c.id === id ? { ...c, category: cat } : c));
      }).catch(() => {});
    }
  }, [clearDraftEntries, draftStates]);

  const handleGenerateDraft = useCallback(async (nodeId: string) => {
    const node = consequenceMap.get(nodeId);
    if (!node) return;
    const draft = draftStates.get(nodeId);
    const params: GenerationParams = draft?.params ?? {};
    const genInput: FutureInput = { ...effectiveInput, verbosity: draft?.verbosity ?? verbosity };
    const realParentId = node.parentIds.find(p => p && p !== 'seed');

    const runOnce = async (): Promise<Consequence | undefined> => {
      if (node.nodeType === 'action') {
        const target = realParentId ? consequenceMap.get(realParentId) : undefined;
        if (!target) throw new Error('Action target not found');
        const r = await withCaptchaRetry(() =>
          generateSolutionIdeas(genInput, target, consequences, 1, params.imagination),
        );
        return r[0];
      }
      if (!realParentId) {
        const existingFirstOrder = consequences.filter(
          c => c.order === 1 && c.parentIds.includes('seed') && c.text,
        );
        const r = await withCaptchaRetry(() =>
          generateConsequencesWithAI(genInput, 1, existingFirstOrder, 1, params),
        );
        return r[0];
      }
      const parent = consequenceMap.get(realParentId);
      if (!parent) throw new Error('Parent not found');
      const existingSiblings = consequences.filter(
        c => c.parentIds.includes(parent.id) && c.text,
      );
      const r = await withCaptchaRetry(() =>
        generateChildConsequencesWithAI(genInput, parent, 1, existingSiblings, 'normal', params),
      );
      return r[0];
    };

    setGeneratingFillIds(prev => new Set(prev).add(nodeId));
    try {
      const wantSentiment = node.nodeType !== 'action' ? params.sentimentSteer : undefined;
      let filled = await runOnce();
      if (filled && wantSentiment && filled.sentiment !== wantSentiment) {
        const retry = await runOnce();
        if (retry) filled = retry;
      }
      if (filled) {
        const f = filled;
        const forcedCategory =
          node.nodeType !== 'action' && params.dimensions && params.dimensions.length === 1
            ? params.dimensions[0]
            : undefined;
        const mismatch = wantSentiment && f.sentiment !== wantSentiment ? wantSentiment : null;
        setConsequences(prev => prev.map(c => c.id === nodeId && c.draft ? {
          ...c,
          text: f.text,
          title: f.title ?? c.title,
          sentiment: f.sentiment ?? c.sentiment,
          category: forcedCategory ?? f.category ?? c.category,
          probability: f.probability ?? c.probability,
          importance: f.importance ?? c.importance,
          timeFrame: f.timeFrame ?? c.timeFrame,
          effort: f.effort ?? c.effort,
          stance: f.stance ?? c.stance,
          notes: mergeGeneratedNotes(c.notes, f.notes),
        } : c));
        setDraftStates(prev => {
          if (!prev.has(nodeId)) return prev;
          const next = new Map(prev);
          next.set(nodeId, { ...prev.get(nodeId)!, mode: 'edit', generated: true, generatedText: f.text, sentimentMismatch: mismatch });
          return next;
        });
      }
    } catch (err) {
      console.error('Error generating draft:', err);
      setError(formatErrorForUi(err));
    }
    setGeneratingFillIds(prev => {
      const next = new Set(prev);
      next.delete(nodeId);
      return next;
    });
  }, [consequenceMap, consequences, draftStates, effectiveInput, verbosity, withCaptchaRetry, formatErrorForUi, setError, setDraftEntry]);

  const handleCommitDraftGuarded = useCallback((
    id: string,
    updates: Partial<Consequence>,
    opts?: { autoDetectCategory?: boolean },
  ) => {
    const addsRealNode = !consequenceMap.get(id)?.text?.trim() && !!updates.text?.trim();
    confirmCrossingRef.current(addsRealNode ? 1 : 0, () => handleCommitDraft(id, updates, opts));
  }, [consequenceMap, handleCommitDraft]);

  const handleGenerateDraftGuarded = useCallback((nodeId: string) => {
    const alreadyFilled = !!consequenceMap.get(nodeId)?.text?.trim();
    confirmCrossingRef.current(alreadyFilled ? 0 : 1, () => { void handleGenerateDraft(nodeId); });
  }, [consequenceMap, handleGenerateDraft]);

  const [isBalancing, setIsBalancing] = useState(false);
  const [balanceGenerating, setBalanceGenerating] = useState(false);
  const [balanceDims, setBalanceDims] = useState(0);
  const suppressAutoCenterRef = useRef(false);
  const buildEdgesRef = useRef<((c: Consequence[], p: Map<string, Position>) => Edge[]) | null>(null);
  const autoArrangeRef = useRef<() => void>(() => {});
  const handleBalanceCoverage = useCallback(async (dims: STEEPCategory[]) => {
    if (isBalancing || dims.length === 0) return;

    // design: DR-20261128-explain-unavailable-actions
    let room = mapCap - realNodeCount;
    if (room <= 0) {
      setError(
        `This map is full (${mapCap} nodes on your plan), so there's no room to ` +
        `balance coverage. Remove a node or two, upgrade for bigger maps, or start a new map.`,
      );
      return;
    }

    setIsBalancing(true);
    setBalanceGenerating(true);
    setBalanceDims(dims.length);
    setError(null);

    const expandTime = Date.now();
    const newNodes: Consequence[] = [];
    let hitCap = false;
    try {
      const genInput: FutureInput = { ...effectiveInput, verbosity };
      const strategy = generationConfig.strategy;
      const imagination = generationConfig.imagination;
      outer:
      for (const dim of dims) {
        const targets = planBalanceTargets(consequences, strategy, BALANCE_BUDGET);
        for (const t of targets) {
          if (room <= 0) { hitCap = true; break outer; }
          const parent = consequenceMap.get(t.parentId);
          if (!parent) continue;
          const siblings = consequences.filter(c => c.parentIds.includes(parent.id) && c.text);
          const want = Math.min(t.count, room);
          let generated: Consequence[];
          try {
            generated = await withCaptchaRetry(() =>
              generateChildConsequencesWithAI(genInput, parent, want, siblings, 'normal', { dimensions: [dim], imagination }),
            );
          } catch (err) {
            if (isNodeCapError(err)) { hitCap = true; break outer; }
            throw err;
          }
          for (const g of generated) {
            newNodes.push({
              id: newManualId(),
              text: g.text,
              title: g.title,
              sentiment: g.sentiment ?? 'neutral',
              category: dim,
              order: Math.min(parent.order + 1, 5) as ConsequenceOrder,
              parentIds: [parent.id],
              probability: g.probability,
              importance: g.importance,
              timeFrame: g.timeFrame,
              expandedAt: expandTime,
            });
          }
          room -= generated.length;
        }
      }
    } catch (err) {
      console.error('Balance coverage failed:', err);
      setError(formatErrorForUi(err));
      setBalanceGenerating(false);
      setIsBalancing(false);
      return;
    }

    if (hitCap) {
      setNotice(
        newNodes.length > 0
          ? `Added ${newNodes.length} node${newNodes.length === 1 ? '' : 's'}, then reached your plan's map-size limit (${mapCap}). Remove nodes or upgrade to balance further.`
          : `This map is at its size limit (${mapCap}) — no room to balance. Remove nodes or upgrade.`,
      );
    }

    if (newNodes.length === 0) {
      setBalanceGenerating(false);
      setIsBalancing(false);
      return;
    }

    setBalanceGenerating(false);

    suppressAutoCenterRef.current = true;
    setLastExpansionTime(expandTime);
    setShowNewHighlight(true);

    const STAGGER_MS = 200;
    newNodes.forEach((node, i) => {
      setTimeout(() => {
        setConsequences(prev => [...prev, node]);
        if (i === newNodes.length - 1) {
          setTimeout(() => {
            suppressAutoCenterRef.current = false;
            setIsBalancing(false);
          }, 500);
        }
      }, i * STAGGER_MS);
    });
  }, [isBalancing, consequences, consequenceMap, effectiveInput, verbosity, generationConfig, withCaptchaRetry, formatErrorForUi, setError, setNotice, mapCap, realNodeCount]);

  const wouldCreateCycle = useCallback((parentId: string, childId: string): boolean => {
    if (parentId === childId) return true;
    const visited = new Set<string>();
    const queue = [parentId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      if (current === childId) return true;
      if (current === 'seed') continue;
      const node = consequenceMap.get(current);
      if (node) {
        for (const pid of node.parentIds) {
          if (!visited.has(pid)) queue.push(pid);
        }
      }
    }
    return false;
  }, [consequenceMap]);

  const handleEnterConnectMode = useCallback((sourceId: string) => {
    if (isGenerationRunning) return;
    setConnectModeSourceId(sourceId);
    setActiveNodeId(null);
  }, [isGenerationRunning]);

  const handleCompleteConnection = useCallback((targetId: string) => {
    if (!connectModeSourceId) return;
    const sourceId = connectModeSourceId;

    const parentId = isShiftHeld ? sourceId : targetId;
    const childId = isShiftHeld ? targetId : sourceId;

    if (parentId === childId) return;
    const child = childId === 'seed' ? null : consequenceMap.get(childId);
    if (childId === 'seed') return;
    if (!child) return;

    if (child.parentIds.includes(parentId)) {
      setConnectModeSourceId(null);
      setConnectMousePos(null);
      return;
    }

    if (wouldCreateCycle(parentId, childId)) {
      setConnectModeSourceId(null);
      setConnectMousePos(null);
      return;
    }

    const newParentIds = [...child.parentIds.filter(id => id !== ''), parentId];
    const cleanedParentIds = newParentIds.length > 0 ? newParentIds : [parentId];

    let maxParentOrder = 0;
    for (const pid of cleanedParentIds) {
      if (pid === 'seed') { maxParentOrder = Math.max(maxParentOrder, 0); continue; }
      const p = consequenceMap.get(pid);
      if (p) maxParentOrder = Math.max(maxParentOrder, p.order);
    }
    const newOrder = Math.min(maxParentOrder + 1, 5) as ConsequenceOrder;

    setConsequences(prev => prev.map(c =>
      c.id === childId
        ? { ...c, parentIds: cleanedParentIds, order: newOrder }
        : c
    ));

    setConnectModeSourceId(null);
    setConnectMousePos(null);
  }, [connectModeSourceId, isShiftHeld, consequenceMap, wouldCreateCycle]);

  const handleCancelConnectMode = useCallback(() => {
    setConnectModeSourceId(null);
    setConnectMousePos(null);
  }, []);

  const isValidConnectTarget = useCallback((nodeId: string): boolean => {
    if (!connectModeSourceId) return false;
    if (nodeId === connectModeSourceId) return false;

    const sourceId = connectModeSourceId;
    const parentId = isShiftHeld ? sourceId : nodeId;
    const childId = isShiftHeld ? nodeId : sourceId;

    if (childId === 'seed') return false;

    const child = consequenceMap.get(childId);
    if (!child) return false;

    if (child.parentIds.includes(parentId)) return false;

    if (wouldCreateCycle(parentId, childId)) return false;

    return true;
  }, [connectModeSourceId, isShiftHeld, consequenceMap, wouldCreateCycle]);

  const handleEdgeClick = useCallback((_event: React.MouseEvent, edge: Edge) => {
    if (isGenerationRunning) return;

    const parentId = edge.source;
    const childId = edge.target;

    if (childId.startsWith('placeholder-')) return;

    setEdgePopover({
      edgeId: edge.id,
      parentId,
      childId,
      screenX: _event.clientX,
      screenY: _event.clientY,
    });
  }, [isGenerationRunning]);

  const handleDisconnect = useCallback(() => {
    if (!edgePopover) return;
    const { parentId, childId } = edgePopover;
    setConsequences(prev => prev.map(c => {
      if (c.id !== childId) return c;
      const newParentIds = c.parentIds.filter(pid => pid !== parentId);
      return { ...c, parentIds: newParentIds };
    }));
    setEdgePopover(null);
  }, [edgePopover]);

  const handleReverseEdge = useCallback(() => {
    if (!edgePopover) return;
    const { parentId, childId } = edgePopover;

    if (parentId === 'seed') {
      setEdgePopover(null);
      return;
    }

    const parentNode = consequenceMap.get(parentId);
    const childNode = consequenceMap.get(childId);
    if (!parentNode || !childNode) { setEdgePopover(null); return; }

    const wouldCycleAfterReverse = (() => {
      const visited = new Set<string>();
      const queue = [childId];
      while (queue.length > 0) {
        const current = queue.shift()!;
        if (visited.has(current)) continue;
        visited.add(current);
        if (current === parentId) return true;
        if (current === 'seed') continue;
        const node = consequenceMap.get(current);
        if (node) {
          for (const pid of node.parentIds) {
            if (current === childId && pid === parentId) continue;
            if (!visited.has(pid)) queue.push(pid);
          }
        }
      }
      return false;
    })();

    if (wouldCycleAfterReverse) {
      setEdgePopover(null);
      return;
    }

    setConsequences(prev => prev.map(c => {
      if (c.id === childId) {
        const newParentIds = c.parentIds.filter(pid => pid !== parentId);
        return { ...c, parentIds: newParentIds };
      }
      if (c.id === parentId) {
        const newParentIds = [...c.parentIds, childId];
        let maxParentOrder = 0;
        for (const pid of newParentIds) {
          if (pid === 'seed') continue;
          const p = consequenceMap.get(pid);
          if (p) maxParentOrder = Math.max(maxParentOrder, p.order);
        }
        const newOrder = Math.min(maxParentOrder + 1, 5) as ConsequenceOrder;
        return { ...c, parentIds: newParentIds, order: newOrder };
      }
      return c;
    }));
    setEdgePopover(null);
  }, [edgePopover, consequenceMap]);

  const handleSeedClick = useCallback(() => {
    if (isGenerationRunning) return;
    if (connectModeSourceId) {
      if (isValidConnectTarget('seed')) {
        handleCompleteConnection('seed');
      }
      return;
    }
    setActiveNodeId(prev => prev === 'seed' ? null : 'seed');
    setEditingNodeId(null);
    setEdgePopover(null);
  }, [isGenerationRunning, connectModeSourceId, isValidConnectTarget, handleCompleteConnection]);

  const handleNodeClick = useCallback((id: string) => {
    if (isGenerationRunning) return;
    if (connectModeSourceId) {
      if (isValidConnectTarget(id)) {
        handleCompleteConnection(id);
      }
      return;
    }
    setActiveNodeId(prev => prev === id ? null : id);
    setEditingNodeId(null);
    setEdgePopover(null);
  }, [isGenerationRunning, connectModeSourceId, isValidConnectTarget, handleCompleteConnection]);

  const handleRadialDelete = useCallback((id: string) => {
    if (isGenerationRunning) return;

    const deletionSet = new Set<string>([id]);
    let changed = true;
    while (changed) {
      changed = false;
      for (const c of consequences) {
        if (deletionSet.has(c.id)) continue;
        if (c.parentIds.length > 0 && c.parentIds.every(pid => deletionSet.has(pid))) {
          deletionSet.add(c.id);
          changed = true;
        }
      }
    }

    const orphanUpdates = new Map<string, string[]>();
    for (const c of consequences) {
      if (deletionSet.has(c.id)) continue;
      if (c.parentIds.some(pid => deletionSet.has(pid))) {
        orphanUpdates.set(c.id, c.parentIds.filter(pid => !deletionSet.has(pid)));
      }
    }

    const directChildIds = consequences
      .filter(c => c.parentIds.includes(id))
      .map(c => c.id);

    setPendingDelete({
      id,
      descendantIds: [...deletionSet].filter(did => did !== id),
      orphanUpdates,
      directChildIds,
    });
  }, [consequences, isGenerationRunning]);

  const confirmDeleteSingle = useCallback(() => {
    if (!pendingDelete) return;
    const deletedId = pendingDelete.id;
    setConsequences(prev => prev
      .filter(c => c.id !== deletedId)
      .map(c => {
        if (c.parentIds.includes(deletedId)) {
          return { ...c, parentIds: c.parentIds.filter(pid => pid !== deletedId) };
        }
        return c;
      })
    );
    clearDraftEntries([deletedId]);
    setActiveNodeId(null);
    setPendingDelete(null);
  }, [pendingDelete, clearDraftEntries]);

  const confirmDeleteBranch = useCallback(() => {
    if (!pendingDelete) return;
    const idsToRemove = new Set([pendingDelete.id, ...pendingDelete.descendantIds]);
    setConsequences(prev => prev
      .filter(c => !idsToRemove.has(c.id))
      .map(c => {
        const newParentIds = pendingDelete.orphanUpdates?.get(c.id);
        if (newParentIds) return { ...c, parentIds: newParentIds };
        return c;
      })
    );
    clearDraftEntries(idsToRemove);
    setActiveNodeId(null);
    setPendingDelete(null);
  }, [pendingDelete, clearDraftEntries]);

  const cancelPendingDelete = useCallback(() => {
    setPendingDelete(null);
  }, []);

  const handlePaneClick = useCallback((_event: MouseEvent | React.MouseEvent) => {
    if (connectModeSourceId) {
      handleCancelConnectMode();
      return;
    }
    setActiveNodeId(null);
    setEditingNodeId(null);
    setContextMenu(null);
    setEdgePopover(null);
  }, [connectModeSourceId, handleCancelConnectMode]);

  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; flowPosition: { x: number; y: number } } | null>(null);

  const handlePaneContextMenu = useCallback((event: MouseEvent | React.MouseEvent) => {
    event.preventDefault();
    if (isGenerationRunning) return;
    const rfInstance = reactFlowInstanceRef.current;
    if (!rfInstance) return;
    const flowPosition = rfInstance.screenToFlowPosition({ x: event.clientX, y: event.clientY });
    setContextMenu({ x: event.clientX, y: event.clientY, flowPosition });
  }, [isGenerationRunning]);

  const handleContextMenuAddNode = useCallback(() => {
    if (isGenerationRunning) return;
    if (!contextMenu) return;
    const newId = newManualId();
    const newConsequence: Consequence = {
      id: newId,
      text: '',
      sentiment: 'neutral',
      category: 'social',
      order: 1,
      parentIds: [],
      probability: 'plausible',
      importance: 'medium',
      isManual: true,
      pinned: true,
      draft: true,
    };
    setConsequences(prev => [...prev, newConsequence]);
    existingPositionsRef.current.set(newId, contextMenu.flowPosition);
    setDraftEntry(newId, { mode: 'edit', params: {} });
    setActiveNodeId(null);
    setContextMenu(null);
  }, [contextMenu, isGenerationRunning, setDraftEntry]);

  const existingPositionsRef = useRef<Map<string, { x: number; y: number }>>(new Map());
  const pendingRestoreRef = useRef<Map<string, Position> | null>(savedLayoutPositions(importedData?.mapLayout));
  const [addsSinceArrange, setAddsSinceArrange] = useState(0);
  const [handArranged, setHandArranged] = useState(false);
  const mapTouchedRef = useRef(false);
  const buildSettlingRef = useRef(false);
  const [arrangeUndo, setArrangeUndo] = useState<{ positions: Map<string, Position>; adds: number; handArranged: boolean; pinned: string[] } | null>(null);
  // design: DR-20261130-respect-hand-layouts
  const [confirmArrange, setConfirmArrange] = useState(false);

  const measuredSizes = useCallback((list: Consequence[]): Map<string, { w: number; h: number }> => {
    const sizes = new Map<string, { w: number; h: number }>();
    for (const n of nodesRef.current) {
      const w = n.measured?.width, h = n.measured?.height;
      if (w && h) sizes.set(n.id, { w, h });
    }
    for (const c of list) if (c.draft && !sizes.has(c.id)) sizes.set(c.id, { w: 280, h: 190 });
    return sizes;
  }, []);

  const getAncestorChain = useCallback((nodeId: string | null): Set<string> => {
    if (!nodeId) return new Set();
    const chain = new Set<string>();
    const queue: string[] = [nodeId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (chain.has(current)) continue;
      chain.add(current);
      if (current === 'seed') continue;
      const node = consequenceMap.get(current);
      if (node) {
        for (const pid of node.parentIds) {
          if (!chain.has(pid)) queue.push(pid);
        }
      }
    }
    chain.add('seed');
    return chain;
  }, [consequenceMap]);

  const isReachableFromSeed = useCallback((nodeId: string): boolean => {
    const visited = new Set<string>();
    const queue = [nodeId];
    while (queue.length > 0) {
      const current = queue.shift()!;
      if (visited.has(current)) continue;
      visited.add(current);
      if (current === 'seed') return true;
      const node = consequenceMap.get(current);
      if (node) {
        for (const pid of node.parentIds) {
          if (pid === 'seed') return true;
          if (!visited.has(pid)) queue.push(pid);
        }
      }
    }
    return false;
  }, [consequenceMap]);

  const centerOnNode = useCallback((
    nodeId: string,
    zoom?: number,
    positionOverrides?: Map<string, Position>,
  ) => {
    const rf = reactFlowInstanceRef.current;
    if (!rf) return;

    const z = zoom ?? 0.8;

    const resolvePos = (id: string) => {
      if (positionOverrides?.has(id)) return positionOverrides.get(id)!;
      const n = rf.getNode(id);
      return n ? n.position : null;
    };
    const resolveSize = (id: string) => {
      const n = rf.getNode(id);
      return { w: n?.width ?? 200, h: n?.height ?? 80 };
    };

    const nodePos = resolvePos(nodeId);
    if (!nodePos) return;
    const { w: nw, h: nh } = resolveSize(nodeId);
    const selectedCenterX = nodePos.x + nw / 2;
    const selectedCenterY = nodePos.y + nh / 2;

    const chain = getAncestorChain(nodeId);
    let sumX = 0, sumY = 0, count = 0;
    chain.forEach(id => {
      const pos = resolvePos(id);
      if (pos) {
        const { w, h } = resolveSize(id);
        sumX += pos.x + w / 2;
        sumY += pos.y + h / 2;
        count++;
      }
    });

    let targetX = selectedCenterX;
    let targetY = selectedCenterY;
    if (count > 1) {
      const chainCenterX = sumX / count;
      const chainCenterY = sumY / count;
      targetX = selectedCenterX * 0.6 + chainCenterX * 0.4;
      targetY = selectedCenterY * 0.6 + chainCenterY * 0.4;
    }

    const container = mapContainerRef.current
      ?? ((rf as any).domNode as HTMLDivElement | null);
    if (container) {
      const vpHalfW = container.clientWidth / z / 2;
      const vpHalfH = container.clientHeight / z / 2;
      const margin = 80;

      const nodeLeft = nodePos.x - margin;
      const nodeRight = nodePos.x + nw + margin;
      const nodeTop = nodePos.y - margin;
      const nodeBottom = nodePos.y + nh + margin;

      targetX = Math.min(targetX, nodeLeft + vpHalfW);
      targetX = Math.max(targetX, nodeRight - vpHalfW);
      targetY = Math.min(targetY, nodeTop + vpHalfH);
      targetY = Math.max(targetY, nodeBottom - vpHalfH);
    }

    rf.setCenter(targetX, targetY, { zoom: z, duration: 500 });
  }, [getAncestorChain]);

  const buildEdges = useCallback((
    allConsequences: Consequence[],
    positionMap: Map<string, Position>,
  ): Edge[] => {
    const newEdges: Edge[] = [];
    const handleMap = new Map<string, Set<string>>();
    const outgoingMap = new Map<string, Set<string>>();

    const elevatedNodes = getAncestorChain(activeNodeId);
    const hasElevation = elevatedNodes.size > 0;

    // design: DR-20261128-map-encoding
    const ideaEdgeColor = '#000000';

    for (const c of allConsequences) {
      const parents = c.parentIds;
      if (parents.length === 0) continue;
      const childPos = positionMap.get(c.id);
      if (!childPos) continue;

      const isDimmed = !isHighlighted(c);
      const isSolOrIdea = c.nodeType === 'action';
      const edgeColor = isSolOrIdea ? ideaEdgeColor : (getCategoryColors(c.category)?.vivid || P.inkMuted);

      for (const parentId of parents) {
        const parentPos = positionMap.get(parentId);
        if (!parentPos) continue;

        const { sourceHandle, targetHandle } = getOptimalHandles(parentPos, childPos);
        if (!handleMap.has(c.id)) handleMap.set(c.id, new Set());
        handleMap.get(c.id)!.add(targetHandle);
        const srcSide = sourceHandle.replace('-source', '');
        if (!outgoingMap.has(parentId)) outgoingMap.set(parentId, new Set());
        outgoingMap.get(parentId)!.add(srcSide);
        const isElevated = hasElevation && elevatedNodes.has(parentId) && elevatedNodes.has(c.id);

      newEdges.push({
        id: `edge-${parentId}-${c.id}`,
        source: parentId,
        target: c.id,
        sourceHandle,
        targetHandle,
        type: 'metro',
        data: { toIdea: isSolOrIdea },
        zIndex: isElevated ? 999 : undefined,
        style: {
          stroke: edgeColor,
          // design: DR-20261128-selected-path-thicker
          strokeWidth: isSolOrIdea ? (isDimmed ? 8 : 16) : (isDimmed ? 5 : (isElevated ? 16 : 8)),
          opacity: isDimmed ? 0.15 : (isElevated ? 0.95 : (c.order === 1 ? 0.75 : 0.6)),
        },
        animated: c.id.startsWith('placeholder-') || isBeingGenerated(generationPhase, c.order),
      });
      }
    }
    incomingHandleMapRef.current = new Map(
      Array.from(handleMap.entries()).map(([k, v]) => [k, Array.from(v)]),
    );
    outgoingHandleMapRef.current = new Map(
      Array.from(outgoingMap.entries()).map(([k, v]) => [k, Array.from(v)]),
    );
    return newEdges;
  }, [isHighlighted, generationPhase, getAncestorChain, activeNodeId]);
  buildEdgesRef.current = buildEdges;

  const buildConsequenceData = useCallback((c: Consequence): ConsequenceNodeData => {
    const isPlaceholderNode = c.id.startsWith('placeholder-');
    return {
      consequence: c,
      isGenerating: isBeingGenerated(generationPhase, c.order),
      isDimmed: !isHighlighted(c),
      isNewlyExpanded: showNewHighlight && !!c.expandedAt && c.expandedAt === lastExpansionTime,
      isSelected: activeNodeId === c.id,
      isEditing: editingNodeId === c.id,
      isFilling: generatingFillIds.has(c.id),
      isPlaceholder: isPlaceholderNode,
      isGenerationInProgress: isGenerationRunning,
      incomingHandles: incomingHandleMapRef.current.get(c.id),
      outgoingHandles: outgoingHandleMapRef.current.get(c.id),
      isUnattached: !isPlaceholderNode && !isReachableFromSeed(c.id),
      isConnectSource: connectModeSourceId === c.id,
      isConnectValidTarget: !!connectModeSourceId && connectModeSourceId !== c.id && isValidConnectTarget(c.id),
      isConnectInvalid: !!connectModeSourceId && connectModeSourceId !== c.id && !isValidConnectTarget(c.id),
      isConnectMode: !!connectModeSourceId,
      onClick: handleNodeClick,
      onStartEdit: handleStartEdit,
      onSaveEdit: handleSaveEdit,
      onCancelEdit: handleCancelEdit,
      onAddChild: handleAddChild,
      onConnect: handleEnterConnectMode,
      onDelete: handleRadialDelete,
      draftState: draftStates.get(c.id),
      onSetDraftMode: handleSetDraftMode,
      onChangeDraftParams: handleChangeDraftParams,
      onGenerateDraft: handleGenerateDraftGuarded,
      onRetryDraft: handleGenerateDraftGuarded,
      onCommitDraft: handleCommitDraftGuarded,
      onUpdateDraft: handleUpdateDraft,
      onDiscardDraft: handleDiscardDraft,
      verbosity: draftStates.get(c.id)?.verbosity ?? verbosity,
      onVerbosityChange: handleVerbosityChange,
    };
  }, [generationPhase, isHighlighted, showNewHighlight, lastExpansionTime,
      activeNodeId, editingNodeId, generatingFillIds, isGenerationRunning,
      connectModeSourceId, isValidConnectTarget, isReachableFromSeed,
      handleNodeClick, handleStartEdit, handleSaveEdit, handleCancelEdit,
      handleAddChild, handleEnterConnectMode,
      handleRadialDelete, draftStates, handleSetDraftMode, handleChangeDraftParams,
      handleGenerateDraftGuarded, handleCommitDraftGuarded, handleUpdateDraft, handleDiscardDraft,
      verbosity, handleVerbosityChange]);

  const prevConsequenceIdsRef = useRef<Set<string>>(new Set());

  const syncGraphStructure = useCallback(() => {
    const currentIds = new Set(consequences.map(c => c.id));
    const prevIds = prevConsequenceIdsRef.current;

    const existingPositions = new Map<string, Position>();
    for (const n of nodesRef.current) {
      if (n.id === 'seed' || currentIds.has(n.id)) existingPositions.set(n.id, n.position);
    }
    existingPositionsRef.current.forEach((pos, id) => {
      if (currentIds.has(id) && !existingPositions.has(id)) existingPositions.set(id, pos);
    });
    const restore = pendingRestoreRef.current;
    if (restore) {
      pendingRestoreRef.current = null;
      mapTouchedRef.current = true;
      restore.forEach((pos, id) => {
        if ((id === 'seed' || currentIds.has(id)) && !existingPositions.has(id)) existingPositions.set(id, pos);
      });
    }
    if (!existingPositions.has('seed')) existingPositions.set('seed', { x: 0, y: 0 });

    const layoutPositions = new Map(existingPositions);
    const nudgedIds = new Set<string>();
    const missingIds = consequences.filter(c => !existingPositions.has(c.id)).map(c => c.id);
    if (missingIds.length > 0) {
      const sizes = measuredSizes(consequences);
      const focusBase = preFocusPositionsRef.current;
      if (!consequences.some(c => existingPositions.has(c.id))) {
        const seed = existingPositions.get('seed')!;
        computeTidyLayout(consequences, { sizes }).forEach((p, id) => {
          if (id !== 'seed') layoutPositions.set(id, { x: p.x + seed.x, y: p.y + seed.y });
        });
      } else {
        const fixed = new Set(consequences.filter(c => c.draft || c.id === editingNodeId).map(c => c.id));
        const base = focusBase
          ? new Map([...existingPositions].map(([id, p]) => [id, focusBase.get(id) ?? p] as const))
          : existingPositions;
        const placed = placeCards(consequences, base, missingIds, { sizes, fixed });
        placed.positions.forEach((p, id) => {
          if (focusBase) focusBase.set(id, p);
          if (!focusBase || !placed.moved.has(id)) layoutPositions.set(id, p);
        });
        if (!focusBase) placed.moved.forEach(id => nudgedIds.add(id));
        setAddsSinceArrange(n => n + missingIds.length);
        if (!isGenerationRunning && !buildSettlingRef.current) mapTouchedRef.current = true;
      }
    }

    const addedIds = new Set<string>();
    currentIds.forEach(id => { if (!prevIds.has(id)) addedIds.add(id); });
    const removedIds = new Set<string>();
    prevIds.forEach(id => { if (!currentIds.has(id)) removedIds.add(id); });

    const elevatedNodes = getAncestorChain(activeNodeId);
    const hasElevation = elevatedNodes.size > 0;
    const hasFocus = !!activeNodeId && activeNodeId !== 'seed';

    setNodes(prev => {
      let updated = prev.filter(n => n.id === 'seed' || currentIds.has(n.id));

      updated = updated.map(n => {
        if (n.id === 'seed') {
          return {
            ...n,
            zIndex: hasElevation && elevatedNodes.has('seed') ? (activeNodeId === 'seed' ? 1001 : 1000) : undefined,
            data: {
              title: input.title,
              description: input.description,
              isSelected: activeNodeId === 'seed',
              isGenerationInProgress: isGenerationRunning,
              isConnectValidTarget: !!connectModeSourceId && isValidConnectTarget('seed'),
              isConnectMode: !!connectModeSourceId,
              onClick: handleSeedClick,
              onAddChild: handleSeedAddChild,
            },
          };
        }
        const c = consequenceMap.get(n.id);
        if (!c) return n;
        return {
          ...n,
          ...(nudgedIds.has(n.id) ? { position: layoutPositions.get(n.id)! } : {}),
          zIndex: c.draft ? 1002 : hasElevation && elevatedNodes.has(n.id) ? (activeNodeId === n.id ? 1001 : 1000) : undefined,
          draggable: canDragNode(c, editingNodeId, isGenerationRunning),
          data: { ...buildConsequenceData(c), ...(hasFocus ? { isFocusDimmed: !elevatedNodes.has(n.id) } : {}) },
        };
      });

      if (!updated.find(n => n.id === 'seed')) {
        updated.unshift({
          id: 'seed',
          type: 'seed',
          position: layoutPositions.get('seed') ?? { x: 0, y: 0 },
          zIndex: hasElevation && elevatedNodes.has('seed') ? (activeNodeId === 'seed' ? 1001 : 1000) : undefined,
          data: {
            title: input.title,
            description: input.description,
            isSelected: activeNodeId === 'seed',
            isGenerationInProgress: isGenerationRunning,
            outgoingHandles: outgoingHandleMapRef.current.get('seed'),
            onClick: handleSeedClick,
            onAddChild: handleSeedAddChild,
          },
        });
      }

      for (const c of consequences) {
        if (!addedIds.has(c.id)) continue;
        const pos = layoutPositions.get(c.id) || { x: 0, y: 0 };
        const isEditing = editingNodeId === c.id;
        const elevatedZ = hasElevation && elevatedNodes.has(c.id) ? (activeNodeId === c.id ? 1001 : 1000) : undefined;
        const newNodeZ = isEditing || c.draft ? 1002 : 900;
        updated.push({
          id: c.id,
          type: 'consequence',
          position: pos,
          draggable: canDragNode(c, editingNodeId, isGenerationRunning),
          zIndex: elevatedZ ?? newNodeZ,
          data: { ...buildConsequenceData(c), ...(hasFocus ? { isFocusDimmed: !elevatedNodes.has(c.id) } : {}) },
        });
      }

      return updated;
    });

    const allPositions = layoutPositions;

    const builtEdges = buildEdges(consequences, allPositions);
    setEdges(builtEdges);
    prevConsequenceIdsRef.current = currentIds;

    // React Flow draws a new node's edges right only once it is measured, and a draft card takes more than one frame.
    if (addedIds.size > 0) {
      requestAnimationFrame(() => setEdges(buildEdges(consequences, allPositions)));
      setTimeout(() => setEdges(buildEdges(consequences, allPositions)), 60);

      // React Flow's fitView with a node filter falls back to fitting the whole graph, so center on the measured node.
      let attempts = 0;
      const focusNewNode = () => {
        const inst = reactFlowInstanceRef.current;
        if (!inst) return;
        setEdges(buildEdges(consequences, allPositions));
        const nodes = Array.from(addedIds).map((id) => inst.getNode(id));
        const allMeasured = nodes.every((n) => !!(n?.measured?.width && n?.measured?.height));
        if (!allMeasured) {
          if (attempts < 25) { attempts += 1; setTimeout(focusNewNode, 40); }
          return;
        }
        if (suppressAutoCenterRef.current) {
          return;
        }
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const n of nodes) {
          const w = n!.measured!.width!;
          const h = n!.measured!.height!;
          minX = Math.min(minX, n!.position.x);
          minY = Math.min(minY, n!.position.y);
          maxX = Math.max(maxX, n!.position.x + w);
          maxY = Math.max(maxY, n!.position.y + h);
        }
        const cx = (minX + maxX) / 2;
        const cy = (minY + maxY) / 2;
        const zoom = Math.min(1.4, Math.max(inst.getZoom(), 1));
        inst.setCenter(cx, cy, { zoom, duration: 450 });
      };
      setTimeout(focusNewNode, 40);
    }
  }, [consequences, consequenceMap, input, activeNodeId, editingNodeId,
      isGenerationRunning, getAncestorChain,
      handleSeedClick, handleSeedAddChild,
      buildConsequenceData, buildEdges, setNodes, setEdges, measuredSizes]);

  const updateNodeDataOnly = useCallback(() => {
    const elevatedNodes = getAncestorChain(activeNodeId);
    const hasElevation = elevatedNodes.size > 0;
    const hasFocus = !!activeNodeId && activeNodeId !== 'seed';

    setNodes(prev => prev.map(n => {
      if (n.id === 'seed') {
        return {
          ...n,
          zIndex: hasElevation && elevatedNodes.has('seed') ? (activeNodeId === 'seed' ? 1001 : 1000) : undefined,
          data: {
            title: input.title,
            description: input.description,
            isSelected: activeNodeId === 'seed',
            isGenerationInProgress: isGenerationRunning,
            outgoingHandles: outgoingHandleMapRef.current.get('seed'),
            onClick: handleSeedClick,
            onAddChild: handleSeedAddChild,
          },
        };
      }
      const c = consequenceMap.get(n.id);
      if (!c) return n;
      const isEditingThis = editingNodeId === c.id;
      const chainZ = hasElevation && elevatedNodes.has(n.id) ? (activeNodeId === n.id ? 1001 : 1000) : undefined;
      return {
        ...n,
        zIndex: isEditingThis || c.draft ? 1002 : chainZ,
        draggable: canDragNode(c, editingNodeId, isGenerationRunning),
        data: { ...buildConsequenceData(c), ...(hasFocus ? { isFocusDimmed: !elevatedNodes.has(n.id) } : {}) },
      };
    }));

    const edgeToConsequence = new Map<string, Consequence>();
    for (const c of consequences) {
      for (const pid of c.parentIds) {
        edgeToConsequence.set(`edge-${pid}-${c.id}`, c);
      }
    }

    const ideaEdgeColor = '#000000';

    setEdges(prev => {
      return prev.map(edge => {
        const c = edgeToConsequence.get(edge.id);
        if (!c) return edge;
        const isDimmed = !isHighlighted(c);
        const isSolOrIdea = c.nodeType === 'action';
        const edgeColor = isSolOrIdea
          ? ideaEdgeColor
          : (getCategoryColors(c.category)?.vivid || P.inkMuted);
        const edgeParentId = edge.source;
        const isElevated = hasElevation && elevatedNodes.has(edgeParentId) && elevatedNodes.has(c.id);
        const newZIndex = isElevated ? 999 : undefined;
        const newStrokeWidth = isSolOrIdea ? (isDimmed ? 8 : 16) : (isDimmed ? 5 : (isElevated ? 16 : 8));
        const newOpacity = isDimmed ? 0.15 : (isElevated ? 0.95 : (c.order === 1 ? 0.75 : 0.6));
        const newAnimated = c.id.startsWith('placeholder-') || isBeingGenerated(generationPhase, c.order);
        const newDash = isSolOrIdea ? '8,4' : undefined;
        const existingMarkerColor = (typeof edge.markerEnd === 'object' && edge.markerEnd && 'color' in edge.markerEnd)
          ? (edge.markerEnd as { color?: string }).color
          : undefined;

        if (
          edge.zIndex === newZIndex &&
          edge.animated === newAnimated &&
          edge.style?.stroke === edgeColor &&
          edge.style?.strokeWidth === newStrokeWidth &&
          edge.style?.opacity === newOpacity &&
          edge.style?.strokeDasharray === newDash &&
          existingMarkerColor === edgeColor
        ) {
          return edge;
        }

        return {
          ...edge,
          zIndex: newZIndex,
          style: {
            stroke: edgeColor,
            strokeWidth: newStrokeWidth,
            strokeDasharray: newDash,
            opacity: newOpacity,
          },
          markerEnd: {
            type: MarkerType.ArrowClosed,
            color: edgeColor,
          },
          animated: newAnimated,
        };
      });
    });
  }, [consequences, input, activeNodeId, editingNodeId,
      isGenerationRunning,
      generationPhase, getAncestorChain, isHighlighted,
      showNewHighlight, lastExpansionTime,
      handleSeedClick, handleSeedAddChild,
      buildConsequenceData, setNodes, setEdges]);

  const handleNodeDragStop = useCallback((_event: React.MouseEvent, draggedNode: Node) => {
    if (draggedNode.id !== 'seed') {
      mapTouchedRef.current = true;
      buildSettlingRef.current = false;
      setHandArranged(true);
      existingPositionsRef.current.set(draggedNode.id, { ...draggedNode.position });
      setConsequences(prev => prev.map(c =>
        c.id === draggedNode.id ? { ...c, pinned: true } : c
      ));
    }
    if (preFocusPositionsRef.current) {
      preFocusPositionsRef.current.set(draggedNode.id, { ...draggedNode.position });
    }

    setEdges(prev => prev.map(edge => {
      if (edge.source !== draggedNode.id && edge.target !== draggedNode.id) return edge;

      const sourcePos = edge.source === draggedNode.id
        ? draggedNode.position
        : (nodesRef.current.find(n => n.id === edge.source)?.position || { x: 0, y: 0 });
      const targetPos = edge.target === draggedNode.id
        ? draggedNode.position
        : (nodesRef.current.find(n => n.id === edge.target)?.position || { x: 0, y: 0 });

      const { sourceHandle, targetHandle } = getOptimalHandles(sourcePos, targetPos);
      return { ...edge, sourceHandle, targetHandle };
    }));
  }, [setEdges]);

  const applyArrange = useCallback((list: Consequence[], offerUndo: boolean) => {
    const freshPositions = computeTidyLayout(list, { sizes: measuredSizes(list) });

    if (offerUndo) {
      const before = new Map<string, Position>(nodesRef.current.map(n => [n.id, { ...n.position }]));
      setArrangeUndo({ positions: before, adds: addsSinceArrange, handArranged, pinned: list.filter(c => c.pinned).map(c => c.id) });
    }

    setNodes(prev => prev.map(n => {
      const pos = freshPositions.get(n.id);
      if (!pos) return n;
      return { ...n, position: pos };
    }));

    setEdges(buildEdges(list, freshPositions));

    preFocusPositionsRef.current = null;
    if (list.some(c => c.pinned)) {
      setConsequences(prev => prev.map(c => (c.pinned ? { ...c, pinned: undefined } : c)));
    }
    setAddsSinceArrange(0);
    setHandArranged(false);
    setLayoutRevision(r => r + 1);
  }, [buildEdges, setNodes, setEdges, setConsequences, measuredSizes, addsSinceArrange, handArranged]);

  const undoArrange = useCallback(() => {
    const snapshot = arrangeUndo;
    if (!snapshot) return;
    setArrangeUndo(null);
    setNodes(prev => prev.map(n => {
      const pos = snapshot.positions.get(n.id);
      return pos ? { ...n, position: pos } : n;
    }));
    setEdges(buildEdges(consequences, snapshot.positions));
    preFocusPositionsRef.current = null;
    const wasPinned = new Set(snapshot.pinned);
    if (wasPinned.size > 0) {
      setConsequences(prev => prev.map(c => (wasPinned.has(c.id) ? { ...c, pinned: true } : c)));
    }
    setAddsSinceArrange(snapshot.adds);
    setHandArranged(snapshot.handArranged);
    setLayoutRevision(r => r + 1);
  }, [arrangeUndo, consequences, buildEdges, setNodes, setEdges, setConsequences]);

  const handLaidOut = handArranged || consequences.some(c => c.pinned);

  const handleArrangeClick = useCallback(() => {
    if (handLaidOut) { setConfirmArrange(true); return; }
    applyArrange(consequences, true);
  }, [handLaidOut, applyArrange, consequences]);

  useEffect(() => {
    autoArrangeRef.current = () => {
      if (mapTouchedRef.current) return;
      applyArrange(consequences, false);
    };
  }, [applyArrange, consequences]);

  const prevConsequenceJsonRef = useRef('__uninitialized__');

  useEffect(() => {
    const fingerprint = consequences.map(c => `${c.id}:${c.parentIds.join('+')}`).sort().join(',');
    if (fingerprint !== prevConsequenceJsonRef.current) {
      prevConsequenceJsonRef.current = fingerprint;
      syncGraphStructure();
    }
  }, [consequences, syncGraphStructure]);

  const prevActiveForDataRef = useRef<string | null>(null);
  useEffect(() => {
    const activeChanged = activeNodeId !== prevActiveForDataRef.current;
    const prevWasFocused = prevActiveForDataRef.current && prevActiveForDataRef.current !== 'seed';
    prevActiveForDataRef.current = activeNodeId;
    if (activeChanged && !isGenerationRunning && (
      (activeNodeId && activeNodeId !== 'seed') || prevWasFocused
    )) {
      return;
    }
    updateNodeDataOnly();
  }, [activeNodeId, editingNodeId,
      isGenerationRunning, generationPhase, highlightFilters,
      showNewHighlight, lastExpansionTime, updateNodeDataOnly]);

  const prevEditingRef = useRef<string | null>(null);
  useEffect(() => {
    const editChanged = editingNodeId !== prevEditingRef.current;
    prevEditingRef.current = editingNodeId;
    if (editChanged && editingNodeId) {
      setTimeout(() => centerOnNode(editingNodeId, 1.0), 80);
    }
  }, [editingNodeId, centerOnNode]);

  useEffect(() => {
    if (activeNodeId === prevActiveNodeIdRef.current) return;
    const prevActiveId = prevActiveNodeIdRef.current;
    prevActiveNodeIdRef.current = activeNodeId;

    if (focusAnimTimerRef.current) {
      clearTimeout(focusAnimTimerRef.current);
      focusAnimTimerRef.current = null;
    }

    if (isGenerationRunning) return;

    if (activeNodeId && activeNodeId !== 'seed') {
      if (!preFocusPositionsRef.current) {
        const savedPositions = new Map<string, Position>();
        for (const n of nodesRef.current) {
          savedPositions.set(n.id, { ...n.position });
        }
        preFocusPositionsRef.current = savedPositions;
      }

      const ancestorChain = getAncestorChain(activeNodeId);
      const basePositions = preFocusPositionsRef.current || new Map<string, Position>();
      for (const n of nodesRef.current) {
        if (!basePositions.has(n.id)) {
          basePositions.set(n.id, { ...n.position });
        }
      }

      const focusPos = computeFocusPositions(activeNodeId, ancestorChain, consequences, basePositions);

      setFocusAnimClass('focus-animating');
      requestAnimationFrame(() => {
        setNodes(prev => prev.map(n => {
          const pos = focusPos.get(n.id);
          const isInChain = ancestorChain.has(n.id);
          const updatedNode = pos ? { ...n, position: pos } : { ...n };
          updatedNode.zIndex = ancestorChain.has(n.id)
            ? (activeNodeId === n.id ? 1001 : 1000) : undefined;
          if (n.type === 'consequence') {
            const c = consequenceMap.get(n.id);
            if (c) {
              updatedNode.draggable = canDragNode(c, editingNodeId, isGenerationRunning);
              updatedNode.data = { ...buildConsequenceData(c), isFocusDimmed: !isInChain };
            }
          } else if (n.id === 'seed') {
            updatedNode.data = {
              title: input.title,
              description: input.description,
              isSelected: activeNodeId === 'seed',
              isGenerationInProgress: isGenerationRunning,
              isConnectValidTarget: !!connectModeSourceId && isValidConnectTarget('seed'),
              isConnectMode: !!connectModeSourceId,
              onClick: handleSeedClick,
              onAddChild: handleSeedAddChild,
            };
          }
          return updatedNode;
        }));
        setEdges(buildEdges(consequences, focusPos));
      });

      setTimeout(() => centerOnNode(activeNodeId, 0.8, focusPos), 50);

      focusAnimTimerRef.current = setTimeout(() => {
        setFocusAnimClass('');
        focusAnimTimerRef.current = null;
      }, 420);

    } else if (prevActiveId && prevActiveId !== 'seed' && preFocusPositionsRef.current) {
      const savedPositions = preFocusPositionsRef.current;

      setFocusAnimClass('unfocus-animating');
      requestAnimationFrame(() => {
        setNodes(prev => prev.map(n => {
          const pos = savedPositions.get(n.id);
          const updatedNode = pos ? { ...n, position: pos } : { ...n };
          updatedNode.zIndex = consequenceMap.get(n.id)?.draft ? 1002 : undefined;
          if (n.type === 'consequence') {
            const c = consequenceMap.get(n.id);
            if (c) {
              updatedNode.draggable = canDragNode(c, editingNodeId, isGenerationRunning);
              updatedNode.data = { ...buildConsequenceData(c), isFocusDimmed: false };
            }
          } else if (n.id === 'seed') {
            updatedNode.data = {
              title: input.title,
              description: input.description,
              isSelected: activeNodeId === 'seed',
              isGenerationInProgress: isGenerationRunning,
              isConnectValidTarget: !!connectModeSourceId && isValidConnectTarget('seed'),
              isConnectMode: !!connectModeSourceId,
              onClick: handleSeedClick,
              onAddChild: handleSeedAddChild,
            };
          }
          return updatedNode;
        }));
        setEdges(buildEdges(consequences, savedPositions));
      });

      focusAnimTimerRef.current = setTimeout(() => {
        setFocusAnimClass('');
        preFocusPositionsRef.current = null;
        focusAnimTimerRef.current = null;
      }, 320);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeNodeId]);

  const retryGenerationRef = useRef<(() => Promise<void>) | null>(null);
  useEffect(() => {
    if (generationStarted.current || importedData || manualMode) return;
    generationStarted.current = true;
    buildSettlingRef.current = true;

    const runGeneration = async () => {
        // The backend asks for captcha only on the build's first call, before any nodes exist, so a re-run adds no duplicates.
        const buildCallbacks = {
          onPhaseStart: (phase: GenerationPhase) => setGenerationPhase(phase as ExtendedPhase),
          onPhaseComplete: (_phase: GenerationPhase, newConsequences: Consequence[]) => {
            if (newConsequences.length > 0) setConsequences(prev => [...prev, ...newConsequences]);
          },
          onProgress: (message: string) => setProgressMessage(message),
          onError: (err: Error, phase: string) => {
            console.error(`Error in ${phase}:`, err);
            if (err instanceof CaptchaRequiredError || err instanceof CaptchaInvalidError
                || err instanceof RateLimitedError || err instanceof ServiceBusyError) return;
            setError(formatErrorForUi(err));
          },
        };
        notifyUsagePending('map');
        for (let attempt = 0; attempt <= 2; attempt++) {
          try {
            await generateComprehensiveFuturescape(
              effectiveInput, buildCallbacks, generationConfig,
              {
                ...(capAtLimited ? { maxNodes: limitedCap } : {}),
                ...(seedFirstOrder && seedFirstOrder.length > 0 ? { seedFirstOrder } : {}),
              },
            );
            setGenerationPhase('complete');
            setTimeout(() => {
              autoArrangeRef.current();
              buildSettlingRef.current = false;
            }, 400);
            break;
          } catch (err) {
            const isCaptcha = err instanceof CaptchaRequiredError || err instanceof CaptchaInvalidError;
            if (isCaptcha && attempt < 2) {
              try {
                const token = await awaitCaptcha();
                setPendingCaptchaToken(token);
                setError(null);
                continue;
              } catch {
                // design: DR-20261128-explain-unavailable-actions
                setBanner({
                  severity: 'error',
                  message: 'Verification was cancelled, so generation is paused.',
                  action: {
                    label: 'Retry verification',
                    onClick: () => { setBanner(null); void retryGenerationRef.current?.(); },
                  },
                });
                setGenerationPhase('idle');
                buildSettlingRef.current = false;
                break;
              }
            }
            console.error('Generation error:', err);
            if (err instanceof RateLimitedError && usageInfo?.tier === 'anonymous') {
              setBanner({ severity: 'error', message: formatErrorForUi(err), action: { label: 'Sign in', onClick: openSignIn } });
            } else {
              setError(formatErrorForUi(err));
            }
            setGenerationPhase('idle');
            buildSettlingRef.current = false;
            break;
          }
        }
    };

    retryGenerationRef.current = runGeneration;
    runGeneration();
    // Callbacks are left out so a new identity does not start generation again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input, importedData, manualMode]);

  const refreshSubjects = useCallback(async (): Promise<RelevantSubject[]> => {
    setIsLoadingSubjects(true);
    setRelatedSubjects([]);
    try {
      const subjects = await findRelevantSubjects(effectiveInput, dropEmptyConsequences(consequences));
      setRelatedSubjects(subjects);
      subjectsRequested.current = true;
      subjectsConsequenceCount.current = consequences.length;
      return subjects;
    } catch (err) {
      console.error('Failed to find related subjects:', err);
      return [];
    } finally {
      setIsLoadingSubjects(false);
    }
  }, [effectiveInput, consequences]);

  const areSubjectsStale = useCallback(() => {
    return !subjectsRequested.current || consequences.length !== subjectsConsequenceCount.current;
  }, [consequences.length]);

  useEffect(() => {
    if (generationPhase !== 'complete' || subjectsRequested.current || consequences.length === 0) return;
    refreshSubjects();
  }, [generationPhase, consequences, input, refreshSubjects]);

  const handleRetrySubjects = () => {
    refreshSubjects();
  };

  const handleGenerateReport = useCallback(async () => {
    const reportConsequences = dropEmptyConsequences(consequences);
    if (reportConsequences.length === 0 || !input) return;

    if (reportConsequenceCount(reportConsequences) < MIN_REPORT_CONSEQUENCES) {
      setError(reportGateNote(reportConsequences) ?? 'Add more consequences for a meaningful report.');
      return;
    }

    // design: DR-20261129-anon-preview-report
    const isAnon = usageInfo?.tier === 'anonymous';
    if (isAnon && hasUsedAnonReport() && !reportData) {
      setError('You’ve already generated a preview report. Sign in to generate more (and unlock full reports).');
      return;
    }

    const draftCount = consequences.filter(c => c.draft).length;
    if (draftCount > 0) {
      const ok = window.confirm(
        `You have ${draftCount} unsaved draft node${draftCount > 1 ? 's' : ''}. ` +
        `Generating the report will discard ${draftCount > 1 ? 'them' : 'it'}. Continue?`,
      );
      if (!ok) return;
    }

    notifyUsagePending('report');

    try {
      setReportPhase('computing-stats');
      const stats = computeGraphStatistics(reportConsequences);
      const insights = computeStructuralInsights(reportConsequences, stats);

      setReportPhase('linking-subjects');
      let subjects = relatedSubjects;
      if (areSubjectsStale()) {
        subjects = await refreshSubjects();
      }

      setReportPhase('synthesizing');
      const report = await generateReport(
        effectiveInput,
        reportConsequences,
        subjects,
        stats,
        insights,
        (msg) => console.log('[Report]', msg),
      );

      setReportData(report);
      if (isAnon && report.locked) markAnonReportUsed();
      setReportPhase('ready');
      const fp = mapFingerprint(reportConsequences);
      reportFingerprintRef.current = fp;
      setReportFingerprint(fp);
      openReport(report);
    } catch (err) {
      console.error('Report generation failed:', err);
      setError(`Report generation failed: ${formatErrorForUi(err)}`);
      setReportPhase('idle');
    }
  }, [consequences, input, effectiveInput, relatedSubjects, areSubjectsStale, refreshSubjects, formatErrorForUi, setError, usageInfo, reportData]);

  // design: DR-20261128-explain-unavailable-actions
  const reportBlocked = useMemo((): {
    note: string; title?: string; pill?: string;
    action?: { label: string; onClick: () => void };
  } | null => {
    const gate = reportGateNote(dropEmptyConsequences(consequences));
    if (gate) return { note: gate };
    if (usageInfo?.tier === 'anonymous' && hasUsedAnonReport() && !reportData) {
      return {
        note: 'You’ve generated your free preview report. Sign in to generate more (and unlock full reports).',
        title: 'Preview report used',
        pill: 'Report · sign in',
        action: { label: 'Sign in', onClick: openSignIn },
      };
    }
    if (usageInfo && usageInfo.reports_limit > 0 && usageInfo.reports_used >= usageInfo.reports_limit) {
      return {
        note: `You've hit today's fair-use limit for reports (${usageInfo.reports_used}/${usageInfo.reports_limit}). `
          + `It resets in ${formatResetIn(usageInfo.resets_in_seconds)}`
          + (usageInfo.tier === 'anonymous' ? ' — signing in raises it.' : '.'),
        title: 'Daily report limit reached',
        pill: 'Report · daily limit',
        ...(usageInfo.tier === 'anonymous' ? { action: { label: 'Sign in', onClick: openSignIn } } : {}),
      };
    }
    return null;
  }, [consequences, usageInfo, reportData]);
  const liveFingerprint = useMemo(() => mapFingerprint(consequences), [consequences]);
  const reportCardState: ReportCardState =
    (reportPhase === 'computing-stats' || reportPhase === 'linking-subjects' || reportPhase === 'synthesizing')
      ? 'generating'
      : reportData
        ? (reportFingerprint && liveFingerprint !== reportFingerprint ? 'stale' : 'ready')
        : 'empty';
  const showReportCard =
    generationPhase === 'complete' &&
    dropEmptyConsequences(consequences).length > 0;
  const thumbnailPositions = useMemo(() => {
    const m = new Map<string, { x: number; y: number }>();
    for (const n of nodes) m.set(n.id, n.position);
    return m;
  }, [nodes]);

  const toggleHighlightCategory = (cat: STEEPCategory) => {
    setHighlightFilters((prev) => ({
      ...prev,
      categories: prev.categories.includes(cat)
        ? prev.categories.filter((c) => c !== cat)
        : [...prev.categories, cat],
    }));
  };

  const toggleHighlightSentiment = (sent: Sentiment) => {
    setHighlightFilters((prev) => ({
      ...prev,
      sentiments: prev.sentiments.includes(sent)
        ? prev.sentiments.filter((s) => s !== sent)
        : [...prev.sentiments, sent],
    }));
  };

  const toggleHighlightProbability = (prob: Probability) => {
    setHighlightFilters((prev) => ({
      ...prev,
      probabilities: prev.probabilities.includes(prob)
        ? prev.probabilities.filter((p) => p !== prob)
        : [...prev.probabilities, prob],
    }));
  };

  const toggleHighlightImportance = (imp: Importance) => {
    setHighlightFilters((prev) => ({
      ...prev,
      importance: prev.importance.includes(imp)
        ? prev.importance.filter((i) => i !== imp)
        : [...prev.importance, imp],
    }));
  };

  const toggleShowIdeas = () => {
    setHighlightFilters((prev) => ({
      ...prev,
      showIdeas: !prev.showIdeas,
    }));
  };

  const selectAllFilters = () => {
    setHighlightFilters({
      categories: ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'],
      sentiments: ['positive', 'negative', 'neutral'],
      orders: [1, 2, 3, 4, 5],
      probabilities: ['probable', 'plausible', 'possible'],
      importance: ['critical', 'high', 'medium', 'low'],
      showIdeas: true,
    });
  };

  const selectNoneFilters = () => {
    setHighlightFilters({
      categories: [],
      sentiments: [],
      orders: [],
      probabilities: [],
      importance: [],
      showIdeas: false,
    });
  };

  const getPhaseNumber = (phase: ExtendedPhase): number => {
    const phases: ExtendedPhase[] = ['first-order', 'second-order', 'third-order', 'solutions', 'complete'];
    return phases.indexOf(phase) + 1;
  };
  const totalPhases = 4;

  const saveController = useSaveFuturescape({
    input,
    consequences,
    reportData,
    reactFlowInstanceRef: reactFlowInstanceRef as React.RefObject<ReactFlowInstance | null>,
    mapId,
  });

  useClaimAnonReport(reportData, (claimed) => setReportData(claimed));

  return (
    <Flex direction="column" h="100vh">
      <Box flexShrink={0} display={presentationMode ? 'none' : 'block'}>
        <AppHeader
          fullWidth
          subtitle="Foresight Map"
          tools={({ compact }) => (
            <SteepFilterRow active={highlightFilters.categories} onToggle={toggleHighlightCategory} compact={compact} />
          )}
          right={
            <Flex align="center" gap={4}>
              {!hideSaveToCloud && (
                <SaveButton controller={saveController} hasContent={consequences.some(c => (c.text ?? '').trim() !== '')} />
              )}
              <UsageChip />
              <AccountButton />
            </Flex>
          }
        />
      </Box>

      <Flex flex={1} minH={0}>
      <Flex direction="column" flexShrink={0} display={presentationMode ? 'none' : 'flex'}>
      <Flex
        w="300px"
        bg="bg.canvas"
        borderRightWidth="1px"
        borderColor="border.muted"
        direction="column"
        overflowY="auto"
        overflowX="hidden"
        h="100%"
        opacity={reportPhase !== 'idle' && reportPhase !== 'ready' ? 0.4 : 1}
        pointerEvents={reportPhase !== 'idle' && reportPhase !== 'ready' ? 'none' : 'auto'}
        transition="opacity 0.3s"
      >
        <Box p={4} borderBottom="1px solid" borderColor="border.muted">
          <ChakraFlexButton
            onClick={onBack}
            alignItems="center"
            gap={2}
            color="fg.secondary"
            _hover={{ color: 'fg' }}
            mb={4}
          >
            <ArrowLeft style={{ width: 16, height: 16 }} />
            Back to setup
          </ChakraFlexButton>
          <Text fontWeight="bold" color="fg" mb={1} fontFamily="heading">{input.title}</Text>
          <Text fontSize="sm" color="fg.secondary" maxH="128px" overflowY="auto">{input.description}</Text>
        </Box>


        {banner && (
          <Box p={4}
            bg={banner.severity === 'error' ? 'error/8' : 'warning/15'}
            borderBottom="1px solid"
            borderColor={banner.severity === 'error' ? 'error/20' : 'warning/40'}
          >
            <Flex align="start" gap={3}>
              <Box as={AlertCircle} w="20px" h="20px"
                color={banner.severity === 'error' ? 'fg.error' : P.amberInk} flexShrink={0} mt="2px" />
              <Box flex={1} minW={0}>
                <Text fontWeight="semibold" color={banner.severity === 'error' ? 'fg.error' : P.amberInk}>
                  {banner.severity === 'error' ? 'Generation Error' : 'Heads up'}
                </Text>
                <Text fontSize="sm" color={banner.severity === 'error' ? 'fg.error' : 'fg.secondary'} mt={1}>
                  {banner.message}
                </Text>
                {(banner.action || (banner.severity === 'error' && onApiError && (
                  banner.message.toLowerCase().includes('api key') ||
                  banner.message.toLowerCase().includes('authentication') ||
                  banner.message.toLowerCase().includes('invalid') ||
                  banner.message.toLowerCase().includes('401') ||
                  banner.message.toLowerCase().includes('unauthorized')))) && (
                  <Flex gap={2} mt={3}>
                    {banner.action && (
                      <Button
                        onClick={banner.action.onClick}
                        size="sm"
                        bg="fg"
                        color="bg.canvas"
                        rounded="lg"
                        _hover={{ opacity: 0.9 }}
                      >
                        {banner.action.label}
                      </Button>
                    )}
                    {banner.severity === 'error' && onApiError && (
                      banner.message.toLowerCase().includes('api key') ||
                      banner.message.toLowerCase().includes('authentication') ||
                      banner.message.toLowerCase().includes('invalid') ||
                      banner.message.toLowerCase().includes('401') ||
                      banner.message.toLowerCase().includes('unauthorized')) && (
                      <Button
                        onClick={onApiError}
                        size="sm"
                        bg="warning"
                        color="fg.onBrand"
                        rounded="lg"
                        _hover={{ opacity: 0.9 }}
                      >
                        Change API Key
                      </Button>
                    )}
                  </Flex>
                )}
              </Box>
              <ChakraButton
                onClick={() => setBanner(null)}
                p="2px" bg="transparent" flexShrink={0}
                color={banner.severity === 'error' ? 'fg.error' : P.amberInk}
                opacity={0.7} _hover={{ opacity: 1 }}
                aria-label="Dismiss message"
              >
                <X style={{ width: 14, height: 14 }} />
              </ChakraButton>
            </Flex>
          </Box>
        )}

        <Box p={4} borderBottom="1px solid" borderColor="border.muted">
          {manualMode ? (
            <Flex align="center" gap={2} fontSize="sm" color="fg.secondary">
              <Box as={Hammer} w="16px" h="16px" color="fg.muted" />
              <Box>
                <Text fontWeight="semibold" color="fg.secondary" fontFamily="heading">Manual Mode</Text>
                <Text fontSize="xs" color="fg.muted" mt={1}>Click the seed node to add children or AI-generate consequences. Click any node for more actions.</Text>
              </Box>
            </Flex>
          ) : (
            <>
              <Flex align="center" justify="space-between" mb={2}>
                <Text fontSize="sm" fontWeight="semibold" color="fg.secondary" fontFamily="heading">Generation Progress</Text>
                <Text fontSize="xs" color="fg.muted">
                  {generationPhase === 'complete' ? `${totalPhases}/${totalPhases}` : `${getPhaseNumber(generationPhase)}/${totalPhases}`}
                </Text>
              </Flex>
              <Box w="100%" bg="bg.active" rounded="full" h="8px" mb={2} overflow="hidden">
                <Box
                  bg="brand"
                  h="8px"
                  rounded="full"
                  transition="all 0.5s"
                  style={{ width: `${Math.min((getPhaseNumber(generationPhase) / totalPhases) * 100, 100)}%` }}
                />
              </Box>
              <Box fontSize="xs" color="fg.muted">
                {generationPhase === 'complete' ? (
                  <Text as="span" color="fg" fontWeight="medium">Analysis complete ({stats.total} consequences)</Text>
                ) : (
                  progressMessage || `Analyzing ${generationPhase}...`
                )}
              </Box>
            </>
          )}
        </Box>

        {generationPhase === 'complete' && stats.total > 0 && (
          <CoveragePanel
            byCategory={stats.byCategory}
            total={stats.total}
            isBalancing={isBalancing}
            atCap={atNodeCap}
            mapCap={mapCap}
            rateLimitedNote={nodesMeterNote}
            onBalance={handleBalanceCoverage}
          />
        )}

        {generationPhase === 'complete' && sourceUsage && <SourceUsagePanel usage={sourceUsage} />}

        {tldrSummary && generationPhase === 'complete' && (
          <Box borderBottom="1px solid" borderColor="border.muted">
            <ChakraButton
              onClick={() => setShowTLDR(!showTLDR)}
              display="flex"
              alignItems="center"
              w="full"
              p={4}
              _hover={{ bg: 'bg.hover' }}
              transition="background 0.15s"
              cursor="pointer"
              textAlign="left"
            >
              <Flex align="center" gap={2}>
                {showTLDR
                  ? <Box as={ChevronDown} w={4} h={4} color="fg.muted" />
                  : <Box as={ChevronRight} w={4} h={4} color="fg.muted" />}
                <Box as={FileText} w={4} h={4} color="fg.muted" />
                <Text fontSize="sm" fontWeight="semibold" color="fg" fontFamily="heading">TL;DR Summary</Text>
              </Flex>
            </ChakraButton>
            {showTLDR && (
              <Flex direction="column" gap={3} fontSize="sm" px={4} pb={4}>
                <Box bg="bg.hover" rounded="lg" p={3}>
                  <Text color="fg.secondary" mb={2}>
                    <strong>{tldrSummary.totalConsequences}</strong> consequences identified:
                    {' '}<Text as="span" color="fg.error">{tldrSummary.negativePercent}% concerning</Text>,
                    {' '}<Text as="span" color="fg.success">{tldrSummary.positivePercent}% positive</Text>
                    {tldrSummary.criticalCount > 0 && (
                      <Text as="span" color="warning"> ({tldrSummary.criticalCount} critical)</Text>
                    )}
                  </Text>
                  {tldrSummary.dominantCategory && (
                    <Text color="fg.secondary" fontSize="xs">
                      Primary impact area: <Text as="span" fontWeight="medium">{STEEP_LABELS[tldrSummary.dominantCategory]}</Text>
                    </Text>
                  )}
                </Box>

                {tldrSummary.topConcerns.length > 0 && (
                  <Box>
                    <Flex as="h4" fontSize="xs" fontWeight="semibold" color="fg.error" mb="6px" align="center" gap={1}>
                      <TrendingDown style={{ width: 12, height: 12 }} /> Top Concerns
                    </Flex>
                    <Flex direction="column" gap={2}>
                      {tldrSummary.topConcerns.map((c) => (
                        <Box
                          as="li"
                          key={c.id}
                          onClick={() => setActiveNodeId(c.id)}
                          fontSize="xs"
                          color="fg.secondary"
                          pl={3}
                          borderLeft="2px solid"
                          borderColor="error/20"
                          lineHeight="relaxed"
                          cursor="pointer"
                          _hover={{ color: 'fg', borderColor: 'fg.error' }}
                          transition="colors"
                          listStyleType="none"
                        >
                          {c.text}
                        </Box>
                      ))}
                    </Flex>
                  </Box>
                )}

                {tldrSummary.topOpportunities.length > 0 && (
                  <Box>
                    <Flex as="h4" fontSize="xs" fontWeight="semibold" color="fg.success" mb="6px" align="center" gap={1}>
                      <TrendingUp style={{ width: 12, height: 12 }} /> Top Opportunities
                    </Flex>
                    <Flex direction="column" gap={2}>
                      {tldrSummary.topOpportunities.map((c) => (
                        <Box
                          as="li"
                          key={c.id}
                          onClick={() => setActiveNodeId(c.id)}
                          fontSize="xs"
                          color="fg.secondary"
                          pl={3}
                          borderLeft="2px solid"
                          borderColor="fg.success"
                          lineHeight="relaxed"
                          cursor="pointer"
                          _hover={{ color: 'fg', borderColor: 'fg.success' }}
                          transition="colors"
                          listStyleType="none"
                        >
                          {c.text}
                        </Box>
                      ))}
                    </Flex>
                  </Box>
                )}
              </Flex>
            )}
          </Box>
        )}

        <RelatedSubjects
          subjects={relatedSubjects}
          isLoading={isLoadingSubjects}
          onRetry={handleRetrySubjects}
        />

        <ExportPanel
          consequences={consequences}
          input={input}
          hideShareLink={hideSaveToCloud}
          canExport={usageInfo?.can_export !== false}
          publishSlot={!hideSaveToCloud ? (
            <PublishButton controller={saveController} hasContent={consequences.length > 0} />
          ) : undefined}
        />
      </Flex>
      </Flex>

      <Box ref={mapContainerRef} flex={1} position="relative" isolation="isolate" bg="bg" className={`${focusAnimClass} ${activeNodeId && activeNodeId !== 'seed' ? 'has-focus-path' : ''} ${simplifiedView ? 'simplified-view' : ''}`}>
        <AddNodeGate.Provider value={{ disabled: atNodeCap, reason: CAP_MESSAGE }}>
        <AiGenerateGate.Provider value={{ disabled: !!nodesMeterNote, reason: nodesMeterNote ?? '' }}>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          nodeTypes={nodeTypes}
          edgeTypes={edgeTypes}
          connectionMode={ConnectionMode.Loose}
          nodesConnectable={false}
          onEdgeClick={handleEdgeClick}
          onPaneClick={handlePaneClick}
          onPaneContextMenu={handlePaneContextMenu}
          onNodeDragStop={handleNodeDragStop}
          onInit={(instance) => { reactFlowInstanceRef.current = instance; }}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          minZoom={0.1}
          maxZoom={2}
          defaultEdgeOptions={{
            type: 'metro',
          }}
        >
          <Background variant={BackgroundVariant.Lines} gap={40} size={1} color={P.paperEdge} style={{ backgroundColor: P.paper }} />
          <Controls />

          <Flex
            position="absolute"
            top={4}
            left={4}
            zIndex={10}
            gap={2}
            display={presentationMode ? 'none' : 'flex'}
          >
            {generationPhase === 'complete' && consequences.length > 0 && (() => {
              const suggestArrange = addsSinceArrange >= ARRANGE_PROMPT_AFTER && !handLaidOut;
              const idleColor = suggestArrange ? (P.ink) : (P.inkSecondary);
              const idleBorder = suggestArrange ? P.amber500 : (P.paperEdge);
              return (
              <Tooltip content={suggestArrange
                ? `${addsSinceArrange} cards added since the last arrange. Rebuilds the whole layout — every card moves.`
                : 'Rebuild the whole layout — every card moves, hand-placed ones included'}>
              <ChakraFlexButton
                onClick={handleArrangeClick}
                data-suggested={suggestArrange || undefined}
                alignItems="center"
                gap="6px"
                px={3}
                py={2}
                backdropFilter="blur(8px)"
                rounded="lg"
                shadow="md"
                border="1px solid"
                fontSize="xs"
                fontWeight="medium"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  color: idleColor,
                  borderColor: idleBorder,
                  transition: 'background-color 0.15s, color 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.ink;
                  el.style.borderColor = '#111111';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = idleColor;
                  el.style.borderColor = idleBorder;
                }}
              >
                <LayoutGrid style={{ width: 14, height: 14, color: suggestArrange ? P.amber500 : undefined }} />
                Auto-arrange
                {suggestArrange && (
                  <Text as="span" fontSize="2xs" fontWeight="semibold" color={'#9A6A08'} ml="2px">
                    +{addsSinceArrange}
                  </Text>
                )}
              </ChakraFlexButton>
              </Tooltip>
              );
            })()}


            {(consequences.length > 0 || manualMode) && (
              <Tooltip content={simplifiedView
                ? 'Show probability, sentiment, impact, and time frame on cards'
                : 'Workshop view — just the consequence and its STEEPLE color'}>
              <ChakraFlexButton
                onClick={handleToggleSimple}
                alignItems="center"
                gap="6px"
                px={3}
                py={2}
                backdropFilter="blur(8px)"
                rounded="lg"
                shadow="md"
                border="1px solid"
                fontSize="xs"
                fontWeight="medium"
                aria-pressed={simplifiedView}
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  color: P.inkSecondary,
                  borderColor: P.paperEdge,
                  transition: 'background-color 0.15s, color 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.ink;
                  el.style.borderColor = '#111111';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.inkSecondary;
                  el.style.borderColor = P.paperEdge;
                }}
              >
                {simplifiedView
                  ? <Eye style={{ width: 14, height: 14 }} />
                  : <EyeOff style={{ width: 14, height: 14 }} />}
                {simplifiedView ? 'Detailed view' : 'Simple view'}
              </ChakraFlexButton>
              </Tooltip>
            )}

            {consequences.length > 0 && usageInfo && (
              <Tooltip content={
                mapUpgradedCap ? `Upgraded map — up to ${mapUpgradedCap} nodes`
                : freeWithSlots ? `Maps up to ${limitedCap} nodes are free. Growing this one beyond ${limitedCap} uses 1 of your ${upgradesLeft} upgraded futurescapes (bigger map, richer report).`
                : usageInfo.tier === 'anonymous' ? `Limited mode — maps up to ${limitedCap} nodes. Sign in for bigger maps.`
                : usageInfo.tier === 'unlimited' ? `Up to ${mapCap} nodes per map on your plan`
                : `Limited mode — maps up to ${limitedCap} nodes. Get more upgrades for bigger maps.`
              }>
              <Flex
                align="center"
                gap="6px"
                px={3}
                py={2}
                backdropFilter="blur(8px)"
                rounded="lg"
                shadow="md"
                border="1px solid"
                fontSize="xs"
                fontWeight="medium"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  color: atNodeCap ? P.alert
                    : realNodeCount >= mapCap - 2 ? P.amberInk
                    : (P.inkSecondary),
                  borderColor: atNodeCap ? '#F3C9AE' : (P.paperEdge),
                  fontVariantNumeric: 'tabular-nums',
                  cursor: 'default',
                }}
              >
                {realNodeCount} / {mapUpgradedCap ?? (freeWithSlots ? limitedCap : mapCap)} nodes
                {freeWithSlots && !mapUpgradedCap && (
                  <Text as="span" fontSize="10px" style={{ color: P.amberInk, fontWeight: 600 }}>
                    · beyond uses 1 of {upgradesLeft}
                  </Text>
                )}
                {mapUpgradedCap && (
                  <Text as="span" fontSize="10px" style={{ color: '#1d6b34', fontWeight: 600 }}>
                    · upgraded
                  </Text>
                )}
              </Flex>
              </Tooltip>
            )}

            {consequences.length > 0 && (
              <Tooltip content="Presentation mode — full screen, filters and panels hidden (Esc to exit)">
              <ChakraFlexButton
                onClick={enterPresentation}
                alignItems="center"
                gap="6px"
                px={3}
                py={2}
                backdropFilter="blur(8px)"
                rounded="lg"
                shadow="md"
                border="1px solid"
                fontSize="xs"
                fontWeight="medium"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  color: P.inkSecondary,
                  borderColor: P.paperEdge,
                  transition: 'background-color 0.15s, color 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.ink;
                  el.style.borderColor = '#111111';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.inkSecondary;
                  el.style.borderColor = P.paperEdge;
                }}
              >
                <Maximize2 style={{ width: 14, height: 14 }} />
                Present
              </ChakraFlexButton>
              </Tooltip>
            )}

            {featuredToolsEnabled && consequences.length > 0 && (
              <Tooltip content="Dev — download this map + report as JSON for src/data/gallery/">
              <ChakraFlexButton
                onClick={handleSaveFeatured}
                alignItems="center"
                gap="6px"
                px={3}
                py={2}
                backdropFilter="blur(8px)"
                rounded="lg"
                shadow="md"
                border="1px dashed"
                fontSize="xs"
                fontWeight="medium"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.8)',
                  color: P.inkSecondary,
                  borderColor: '#CFC8B8',
                  transition: 'background-color 0.15s, color 0.15s, border-color 0.15s',
                }}
                onMouseEnter={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.ink;
                  el.style.borderColor = '#111111';
                }}
                onMouseLeave={(e) => {
                  const el = e.currentTarget as HTMLElement;
                  el.style.color = P.inkSecondary;
                  el.style.borderColor = '#CFC8B8';
                }}
              >
                <Star style={{ width: 14, height: 14 }} />
                Save featured
              </ChakraFlexButton>
              </Tooltip>
            )}
          </Flex>

          {crossingConfirm && (
            <Flex
              position="absolute"
              inset={0}
              zIndex={80}
              align="center"
              justify="center"
              style={{ background: 'rgba(21,20,15,0.4)' }}
              onClick={() => { setCrossingConfirm(null); setCrossingError(null); }}
            >
              <Box
                onClick={(e) => e.stopPropagation()}
                rounded="14px"
                p={5}
                maxW="360px"
                borderWidth="1px"
                borderStyle="solid"
                style={{ background: P.paperCard, borderColor: P.paperEdge, boxShadow: '0 24px 60px -20px rgba(21,20,15,0.4)' }}
              >
                <Text fontSize="15px" fontWeight={800} fontFamily="heading" color="fg" mb={1.5}>
                  Grow this map beyond {limitedCap} nodes?
                </Text>
                <Text fontSize="13px" color="fg.secondary" lineHeight={1.55} mb={4}>
                  Bigger maps make richer reports. Going past {limitedCap} nodes
                  uses <b>1 of your {upgradesLeft} upgraded futurescapes</b> —
                  this map is then upgraded for good.
                </Text>
                {crossingError && (
                  <Text fontSize="12px" fontWeight={600} lineHeight={1.5} mb={3} style={{ color: '#B23B3B' }}>
                    {crossingError}
                  </Text>
                )}
                <Flex gap={2}>
                  <ChakraButton
                    flex="1"
                    py={2.5}
                    rounded="9px"
                    fontSize="13px"
                    fontWeight={700}
                    disabled={crossingBusy}
                    style={{ background: P.ink, color: '#fff', opacity: crossingBusy ? 0.6 : 1, cursor: crossingBusy ? 'wait' : 'pointer' }}
                    onClick={async () => {
                      if (crossingBusy) return;
                      setCrossingBusy(true);
                      setCrossingError(null);
                      const r = mapId ? await upgradeMapViaProxy(mapId) : null;
                      setCrossingBusy(false);
                      if (r) {
                        const p = crossingConfirm.proceed;
                        setCrossingConfirm(null);
                        setMapUpgradedCap(r.cap);
                        p();
                      } else {
                        setCrossingError('Couldn’t upgrade this map — you may be out of upgraded futurescapes, or the server couldn’t be reached.');
                        notifyUsageChanged();
                      }
                    }}
                  >
                    {crossingBusy ? 'Upgrading…' : 'Use 1 upgrade'}
                  </ChakraButton>
                  <ChakraButton
                    flex="1"
                    py={2.5}
                    rounded="9px"
                    fontSize="13px"
                    fontWeight={700}
                    style={{ background: P.paperDeep, color: P.inkSecondary }}
                    onClick={() => { setCrossingConfirm(null); setCrossingError(null); }}
                  >
                    Cancel
                  </ChakraButton>
                </Flex>
              </Box>
            </Flex>
          )}

          {presentationMode && (
            <Tooltip content="Exit presentation (Esc)">
              <ChakraFlexButton
                onClick={exitPresentation}
                position="absolute"
                top={4}
                right={4}
                zIndex={20}
                alignItems="center"
                gap="6px"
                px={3}
                py={2}
                rounded="full"
                shadow="md"
                border="1px solid"
                fontSize="xs"
                fontWeight="medium"
                aria-label="Exit presentation mode"
                style={{
                  backgroundColor: 'rgba(255, 255, 255, 0.85)',
                  color: P.inkSecondary,
                  borderColor: P.paperEdge,
                  backdropFilter: 'blur(8px)',
                }}
              >
                <Minimize2 style={{ width: 14, height: 14 }} />
                Exit
              </ChakraFlexButton>
            </Tooltip>
          )}

          {!presentationMode && showReportCard && (
            <Box position="absolute" top="64px" left={4} zIndex={10}>
              <ReportCtaCard
                state={reportCardState}
                progressMessage={progressMessage}
                collapsed={reportCardCollapsed}
                onToggleCollapse={toggleReportCard}
                blockedNote={reportBlocked?.note ?? null}
                blockedTitle={reportBlocked?.title}
                blockedPill={reportBlocked?.pill}
                blockedAction={reportBlocked?.action ?? null}
                onGenerate={handleGenerateReport}
                onView={() => { if (reportData) openReport(reportData); }}
                onRegenerate={handleGenerateReport}
                locked={!!reportData?.locked}
                thumbnail={<MapThumbnail consequences={consequences} positions={thumbnailPositions} />}
              />
            </Box>
          )}

          {!presentationMode && consequences.length > 0 && (
            <MapFilterLegend
              filters={highlightFilters}
              onToggleSentiment={toggleHighlightSentiment}
              onToggleProbability={toggleHighlightProbability}
              onToggleImportance={toggleHighlightImportance}
              onToggleIdeas={toggleShowIdeas}
              ideasCount={stats.ideasCount}
              onAll={selectAllFilters}
              onNone={selectNoneFilters}
            />
          )}

          <MiniMap
            nodeColor={(node) => {
              if (node.type === 'seed') return P.ink;
              return `var(--chakra-colors-fg-muted, ${P.inkMuted})`;
            }}
            maskColor="rgba(var(--node-overlay-inv, 0,0,0), 0.08)"
          />

          {arrangeUndo && (
            <ArrangeUndoToast
              key={layoutRevision}
              durationMs={ARRANGE_UNDO_MS}
              onUndo={undoArrange}
              onExpire={() => setArrangeUndo(null)}
            />
          )}
        </ReactFlow>
        </AiGenerateGate.Provider>
        </AddNodeGate.Provider>

        {connectModeSourceId && connectMousePos && mapContainerRef.current && (() => {
          const containerRect = mapContainerRef.current!.getBoundingClientRect();
          const rfInstance = reactFlowInstanceRef.current;
          if (!rfInstance) return null;

          const sourceNode = nodesRef.current.find(n => n.id === connectModeSourceId);
          if (!sourceNode) return null;
          const sourceFlowPos = sourceNode.position;
          const viewport = rfInstance.getViewport();
          const sourceCenterX = sourceFlowPos.x * viewport.zoom + viewport.x + 140 * viewport.zoom;
          const sourceCenterY = sourceFlowPos.y * viewport.zoom + viewport.y + 50 * viewport.zoom;

          const mouseX = connectMousePos.x - containerRect.left;
          const mouseY = connectMousePos.y - containerRect.top;
          const srcX = sourceCenterX;
          const srcY = sourceCenterY;

          const fromX = isShiftHeld ? srcX : mouseX;
          const fromY = isShiftHeld ? srcY : mouseY;
          const toX = isShiftHeld ? mouseX : srcX;
          const toY = isShiftHeld ? mouseY : srcY;

          return (
            <svg
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                width: '100%',
                height: '100%',
                pointerEvents: 'none',
                zIndex: 90,
              }}
            >
              <defs>
                <marker
                  id="connect-arrowhead"
                  markerWidth="12"
                  markerHeight="8"
                  refX="10"
                  refY="4"
                  orient="auto"
                  markerUnits="userSpaceOnUse"
                >
                  <path d="M 0 0 L 12 4 L 0 8 Z" fill={isShiftHeld ? '#a78bfa' : '#22d3ee'} />
                </marker>
              </defs>
              <line
                x1={fromX}
                y1={fromY}
                x2={toX}
                y2={toY}
                stroke={isShiftHeld ? '#a78bfa' : '#22d3ee'}
                strokeWidth={2.5}
                strokeDasharray="8 4"
                markerEnd="url(#connect-arrowhead)"
                opacity={0.85}
              />
            </svg>
          );
        })()}

        {connectModeSourceId && (
          <Flex
            position="absolute"
            top={3}
            left="50%"
            transform="translateX(-50%)"
            zIndex={91}
            bg="bg.canvas"
            border="1px solid"
            borderColor={isShiftHeld ? '#a78bfa' : '#22d3ee'}
            rounded="full"
            shadow="lg"
            px={4}
            py={2}
            align="center"
            gap={2}
            fontSize="sm"
            fontWeight="medium"
            color="fg"
          >
            <Cable style={{ width: 16, height: 16, color: isShiftHeld ? '#a78bfa' : '#22d3ee' }} />
            <Text>{isShiftHeld ? 'Click a node to make it a CHILD of this one' : 'Click a node to make it the PARENT of this one'}</Text>
            <Text fontSize="xs" color="fg.muted" ml={1}>Hold Shift to reverse direction</Text>
            <ChakraButton
              ml={2}
              px={2}
              py={0.5}
              rounded="md"
              fontSize="xs"
              color="fg.muted"
              _hover={{ bg: 'bg.hover', color: 'fg' }}
              cursor="pointer"
              onClick={handleCancelConnectMode}
              style={{ border: 'none', background: 'transparent' }}
            >
              Esc to cancel
            </ChakraButton>
          </Flex>
        )}

        {edgePopover && (
          <Portal><Box
            position="fixed"
            left={`${edgePopover.screenX}px`}
            top={`${edgePopover.screenY}px`}
            zIndex="popover"
            bg="bg.canvas"
            border="1px solid"
            borderColor="border.muted"
            rounded="lg"
            shadow="lg"
            overflow="hidden"
            minW="160px"
            style={{ transform: 'translate(-50%, -100%) translateY(-8px)' }}
          >
            <ChakraButton
              display="flex"
              alignItems="center"
              gap={2}
              w="full"
              px={3}
              py={2}
              fontSize="sm"
              color="red.500"
              bg="transparent"
              _hover={{ bg: 'red.50' }}
              cursor="pointer"
              onClick={handleDisconnect}
              style={{ border: 'none', textAlign: 'left' }}
            >
              <Unlink style={{ width: 14, height: 14 }} />
              Disconnect
            </ChakraButton>
            {edgePopover.parentId !== 'seed' && (
              <ChakraButton
                display="flex"
                alignItems="center"
                gap={2}
                w="full"
                px={3}
                py={2}
                fontSize="sm"
                color="fg"
                bg="transparent"
                _hover={{ bg: 'bg.hover' }}
                cursor="pointer"
                onClick={handleReverseEdge}
                style={{ border: 'none', textAlign: 'left' }}
              >
                <ArrowRightLeft style={{ width: 14, height: 14 }} />
                Reverse direction
              </ChakraButton>
            )}
          </Box></Portal>
        )}

        {contextMenu && (
          <Portal><Box
            position="fixed"
            left={`${contextMenu.x}px`}
            top={`${contextMenu.y}px`}
            zIndex="popover"
            bg="bg.canvas"
            border="1px solid"
            borderColor="border.muted"
            rounded="lg"
            shadow="lg"
            overflow="hidden"
            minW="160px"
          >
            <ChakraButton
              display="flex"
              alignItems="center"
              gap={2}
              w="full"
              px={3}
              py={2}
              fontSize="sm"
              color="fg"
              bg="transparent"
              _hover={{ bg: 'bg.hover' }}
              cursor="pointer"
              onClick={handleContextMenuAddNode}
              style={{ border: 'none', textAlign: 'left' }}
            >
              <Text fontSize="md">+</Text>
              Add node here
            </ChakraButton>
          </Box></Portal>
        )}

        {generationPhase !== 'complete' && generationPhase !== 'idle' && (
          <Flex position="absolute" inset={0} align="center" justify="center" pointerEvents="none" zIndex={20}>
            <Box bg="bg.muted" backdropFilter="blur(12px)" rounded="2xl" shadow="2xl" border="1px solid" borderColor="border.muted" px={8} py={6} maxW="md" textAlign="center" pointerEvents="auto">
              <Flex justify="center" mb={4}>
                <Box position="relative">
                  <Loader2 style={{ width: 40, height: 40, color: 'var(--chakra-colors-fg-spinner)' }} className="animate-spin" />
                  <Sparkles style={{ width: 20, height: 20, color: '#f59e0b', position: 'absolute', top: -4, right: -4 }} className="animate-pulse" />
                </Box>
              </Flex>
              <Text fontWeight="bold" color="fg" fontSize="lg" mb={1}>
                {generationPhase === 'first-order' ? 'Mapping Direct Consequences' :
                 generationPhase === 'second-order' ? 'Tracing Ripple Effects' :
                 generationPhase === 'third-order' ? 'Discovering Cascade Impacts' :
                 generationPhase === 'solutions' ? 'Generating Recommended Actions' :
                 'Analyzing...'}
              </Text>
              <Text fontSize="sm" color="fg.muted" mb={4}>
                {progressMessage || `Phase ${getPhaseNumber(generationPhase)} of ${totalPhases}`}
              </Text>
              <Box w="100%" bg="bg.active" rounded="full" h="10px" overflow="hidden">
                <Box
                  bg="brand"
                  h="10px"
                  rounded="full"
                  transition="all 0.7s ease-out"
                  style={{ width: `${Math.min((getPhaseNumber(generationPhase) / totalPhases) * 100, 100)}%` }}
                />
              </Box>
              <Text fontSize="xs" color="fg.muted" mt={2}>
                {consequences.length > 0 ? `${consequences.length} consequences mapped so far` : 'Starting analysis...'}
              </Text>
            </Box>
          </Flex>
        )}

        {balanceGenerating && (
          <Flex position="absolute" inset={0} align="center" justify="center" zIndex={25} bg="blackAlpha.200" backdropFilter="blur(4px)">
            <Box bg="bg.muted" backdropFilter="blur(12px)" rounded="2xl" shadow="2xl" border="1px solid" borderColor="border.muted" px={8} py={6} maxW="md" textAlign="center">
              <Flex justify="center" mb={4}>
                <Box position="relative">
                  <Loader2 style={{ width: 40, height: 40, color: 'var(--chakra-colors-fg-spinner)' }} className="animate-spin" />
                  <Sparkles style={{ width: 18, height: 18, color: '#f59e0b', position: 'absolute', top: -4, right: -4 }} className="animate-pulse" />
                </Box>
              </Flex>
              <Text fontWeight="bold" color="fg" fontSize="lg" mb={1} fontFamily="heading">
                Balancing Coverage
              </Text>
              <Text fontSize="sm" color="fg.muted" mb={4}>
                Generating consequences for {balanceDims === 1 ? 'the thin category' : `${balanceDims} thin categories`}…
              </Text>
              <Box w="100%" bg="bg.active" rounded="full" h="8px" overflow="hidden">
                <Box h="full" bg="brand" rounded="full" className="report-progress-bar" />
              </Box>
            </Box>
          </Flex>
        )}

        {reportPhase !== 'idle' && reportPhase !== 'ready' && (
          <Flex position="absolute" inset={0} align="center" justify="center" zIndex={25} bg="blackAlpha.200" backdropFilter="blur(4px)">
            <Box bg="bg.muted" backdropFilter="blur(12px)" rounded="2xl" shadow="2xl" border="1px solid" borderColor="border.muted" px={8} py={6} maxW="md" textAlign="center">
              <Flex justify="center" mb={4}>
                <Box position="relative">
                  {/* design: DR-20261128-icon-color */}
                  {/* design: DR-20261129-spinners-amber600 */}
                  <Loader2 style={{ width: 40, height: 40, color: 'var(--chakra-colors-fg-spinner)' }} className="animate-spin" />
                  <Box as={FileText} style={{ width: 18, height: 18, color: P.ink, position: 'absolute', top: -2, right: -6 }} className="animate-pulse" />
                </Box>
              </Flex>
              <Text fontWeight="bold" color="fg" fontSize="lg" mb={1} fontFamily="heading">
                {reportPhase === 'computing-stats' ? 'Analyzing Consequence Map' :
                 reportPhase === 'linking-subjects' ? 'Linking Subjects to Consequences' :
                 'Writing Futurescape Report'}
              </Text>
              <Text fontSize="sm" color="fg.muted" mb={4}>
                {reportPhase === 'computing-stats' ? 'Computing statistics and risk indicators...' :
                 reportPhase === 'linking-subjects' ? 'Identifying subject–consequence relationships...' :
                 'Synthesizing executive summary, risks, and recommendations...'}
              </Text>
              <Box w="100%" bg="bg.active" rounded="full" h="10px" overflow="hidden">
                <Box
                  bg="brand"
                  h="10px"
                  rounded="full"
                  transition="all 0.7s ease-out"
                  style={{ width: reportPhase === 'computing-stats' ? '20%' : reportPhase === 'linking-subjects' ? '50%' : '80%' }}
                />
              </Box>
              <Flex justify="center" gap={6} mt={4}>
                {(['computing-stats', 'linking-subjects', 'synthesizing'] as const).map((p, i) => {
                  const phases: ReportGenerationPhase[] = ['computing-stats', 'linking-subjects', 'synthesizing'];
                  const currentIdx = phases.indexOf(reportPhase as any);
                  const thisIdx = i;
                  const status = thisIdx < currentIdx ? 'done' : thisIdx === currentIdx ? 'active' : 'pending';
                  return (
                    <Flex key={p} align="center" gap={1.5} fontSize="xs" color={status === 'pending' ? 'fg.muted' : 'fg'}>
                      {status === 'done' ? (
                        <Box as={CheckCircle2} w={3.5} h={3.5} color="fg" />
                      ) : status === 'active' ? (
                        <Box as={Loader2} w={3.5} h={3.5} color="fg.spinner" className="animate-spin" />
                      ) : (
                        <Box w={3.5} h={3.5} rounded="full" border="1.5px solid" borderColor="fg.muted" />
                      )}
                      <Text fontWeight={status === 'active' ? 'semibold' : 'normal'}>
                        {i === 0 ? 'Statistics' : i === 1 ? 'Subjects' : 'Report'}
                      </Text>
                    </Flex>
                  );
                })}
              </Flex>
            </Box>
          </Flex>
        )}
      </Box>

      </Flex>

      {pendingDelete && (
        <Modal display="flex" alignItems="center" justifyContent="center" onClick={cancelPendingDelete}>
          <Box position="absolute" inset={0} bg="blackAlpha.500" backdropFilter="blur(8px)" />

          <Box
            position="relative"
            w={{ base: '90%', md: '420px' }}
            bg="bg.canvas"
            rounded="8px"
            shadow="xl"
            borderWidth="1px"
            borderStyle="solid"
            borderColor="border.emphasized"
            onClick={(e: React.MouseEvent) => e.stopPropagation()}
          >
            <Flex px={5} py={3} align="center" justify="space-between" borderBottom="1px solid" borderColor="border.muted">
              <Flex align="center" gap={2}>
                <AlertCircle style={{ width: 20, height: 20, color: 'var(--chakra-colors-red-500, #e53e3e)' }} />
                <Text fontSize="md" fontWeight="semibold" color="fg" fontFamily="heading">Confirm Delete</Text>
              </Flex>
              <ChakraButton
                onClick={cancelPendingDelete}
                p={1.5}
                rounded="6px"
                color="fg.muted"
                _hover={{ color: 'fg', bg: 'bg.hover' }}
                transition="all 0.2s"
              >
                <X style={{ width: 18, height: 18 }} />
              </ChakraButton>
            </Flex>

            <Box px={5} py={4}>
              {pendingDelete.descendantIds.length === 0 ? (
                <>
                  <Text fontSize="sm" color="fg" mb={4}>
                    Delete this node?
                    {pendingDelete.directChildIds.length > 0 && (
                      <Text as="span" color="fg.muted"> Its {pendingDelete.directChildIds.length} direct child{pendingDelete.directChildIds.length > 1 ? 'ren' : ''} will become unconnected.</Text>
                    )}
                  </Text>
                  <Flex gap={2} justify="flex-end">
                    <Button onClick={cancelPendingDelete} size="sm" bg="bg.hover" color="fg" rounded="lg" fontWeight="medium" _hover={{ bg: 'bg.active' }}>
                      Cancel
                    </Button>
                    <Button onClick={confirmDeleteSingle} size="sm" bg="red.500" color="white" rounded="lg" fontWeight="medium" _hover={{ bg: 'red.600' }}>
                      Delete
                    </Button>
                  </Flex>
                </>
              ) : (
                <>
                  <Text fontSize="sm" color="fg" mb={1}>
                    This node has {pendingDelete.descendantIds.length} descendant{pendingDelete.descendantIds.length > 1 ? 's' : ''} in its branch.
                  </Text>
                  <Text fontSize="xs" color="fg.muted" mb={4}>
                    {pendingDelete.directChildIds.length > 0 && `Deleting only this node will leave ${pendingDelete.directChildIds.length} direct child${pendingDelete.directChildIds.length > 1 ? 'ren' : ''} unconnected.`}
                    {(pendingDelete.orphanUpdates?.size ?? 0) > 0 && ` ${pendingDelete.orphanUpdates!.size} node${pendingDelete.orphanUpdates!.size > 1 ? 's' : ''} with other parents will keep their remaining connections.`}
                  </Text>
                  <Flex gap={2} justify="flex-end">
                    <Button onClick={cancelPendingDelete} size="sm" bg="bg.hover" color="fg" rounded="lg" fontWeight="medium" _hover={{ bg: 'bg.active' }}>
                      Cancel
                    </Button>
                    <Button onClick={confirmDeleteBranch} size="sm" bg="bg.hover" color="red.500" rounded="lg" fontWeight="medium" borderWidth="1px" borderColor="red.200" _hover={{ bg: 'red.50' }}>
                      Delete branch ({pendingDelete.descendantIds.length + 1})
                    </Button>
                    <Button onClick={confirmDeleteSingle} size="sm" bg="red.500" color="white" rounded="lg" fontWeight="medium" _hover={{ bg: 'red.600' }}>
                      Delete this node
                    </Button>
                  </Flex>
                </>
              )}
            </Box>
          </Box>
        </Modal>
      )}

      {captchaOpen && (
        <Modal bg="blackAlpha.600" display="flex" alignItems="center" justifyContent="center" onClick={(e) => {
            if (e.target === e.currentTarget) handleCaptchaCancel();
          }}>
          <Box onClick={(e) => e.stopPropagation()}>
            <Turnstile
              theme={'light'}
              onVerified={handleCaptchaVerified}
              onCancel={handleCaptchaCancel}
            />
          </Box>
        </Modal>
      )}

      {confirmArrange && (
        <ConfirmDialog
          title="Auto-arrange this map?"
          body={[
            { text: 'This rebuilds the layout from the map\u2019s structure. Every card moves, including the ones you placed by hand.' },
            { text: 'You can undo it right afterwards.' },
          ]}
          primary={{
            label: 'Auto-arrange',
            onClick: () => { setConfirmArrange(false); applyArrange(consequences, true); },
          }}
          onCancel={() => setConfirmArrange(false)}
        />
      )}
    </Flex>
  );
}

