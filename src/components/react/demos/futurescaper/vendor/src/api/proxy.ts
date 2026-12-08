import {
  type Consequence,
  type ConsequenceOrder,
  type FutureInput,
  type GenerationConfig,
  type GenerationParams,
  type STEEPCategory,
  type Imagination,
  type GraphStatistics,
  type StructuralInsights,
  type InsightCard,
  type IdeaRecommendation,
  type NextScenario,
  type ReportRedaction,
  type StrategicShift,
  DEFAULT_GENERATION_CONFIG,
} from '../types';
import type { RelevantSubject } from './subjects';
import { resolveGenerationParams } from './generationStrategy';
import { notifyUsageChanged, fetchUsage } from './usage';
import { attachCitationNotes, notesToReportWire } from '../utils/citations';
import { migrateConsequenceNodeTypes } from '../utils/normalizeNodeType';

/** How deep an expand call explores its parent. */
export type BranchMode = 'deep' | 'light' | 'normal';

// The backend rejects a consequence with empty text.
function withText(cs?: Consequence[]): Consequence[] {
  return (cs ?? []).filter(c => typeof c.text === 'string' && c.text.trim().length > 0);
}

// The backend's FutureInputBody in routes/futurescapes_ai.py answers 422 to any field over these bounds.
/** Longest `sourceText` sent to the backend. */
export const INPUT_WIRE_MAX_SOURCE_TEXT = 200_000;
const INPUT_WIRE_MAX_TITLE = 500;
const INPUT_WIRE_MAX_DESCRIPTION = 8_000;
const INPUT_WIRE_MAX_PERSPECTIVE = 200;
const INPUT_WIRE_MAX_SOURCE_URL = 2_000;

const CONTEXT_CLAMP_MARKER = '\n\n[Context truncated to fit the request limit.]';

function clampText(value: string | undefined, max: number): string | undefined {
  if (value === undefined) return undefined;
  return value.length <= max ? value : value.slice(0, max);
}

/** A copy of the input cut to the backend's field bounds. A cut `sourceText` ends with a note saying so. */
export function clampInputForWire(input: FutureInput): FutureInput {
  const source = input.sourceText;
  const clampedSource =
    source !== undefined && source.length > INPUT_WIRE_MAX_SOURCE_TEXT
      ? source.slice(0, INPUT_WIRE_MAX_SOURCE_TEXT - CONTEXT_CLAMP_MARKER.length) +
        CONTEXT_CLAMP_MARKER
      : source;

  return {
    ...input,
    title: clampText(input.title, INPUT_WIRE_MAX_TITLE) as string,
    description: clampText(input.description, INPUT_WIRE_MAX_DESCRIPTION) as string,
    ...(clampedSource !== undefined ? { sourceText: clampedSource } : {}),
    ...(input.perspective !== undefined
      ? { perspective: clampText(input.perspective, INPUT_WIRE_MAX_PERSPECTIVE) }
      : {}),
    ...(input.sourceUrl !== undefined
      ? { sourceUrl: clampText(input.sourceUrl, INPUT_WIRE_MAX_SOURCE_URL) }
      : {}),
  };
}

/** A user-facing message for a 422 validation body from the backend. */
export function describeValidationError(body: string): string {
  interface Detail { type?: string; loc?: unknown[]; msg?: string }
  let details: Detail[] = [];
  try {
    const parsed = JSON.parse(body) as { detail?: Detail[] };
    if (Array.isArray(parsed.detail)) details = parsed.detail;
  } catch {
    /* the body may not be JSON */
  }

  const tooLong = details.find(
    (d) => d.type === 'string_too_long' || d.type === 'too_long',
  );
  if (tooLong) {
    const field = String(tooLong.loc?.[tooLong.loc.length - 1] ?? '');
    if (field === 'sourceText') {
      return (
        `The context attached to this scenario is too large to send in one ` +
        `generation. Remove a document, or shorten your notes, and try again.`
      );
    }
    if (field === 'description') {
      return `The scenario description is too long — shorten it and try again.`;
    }
    return `"${field}" is too long for this request — shorten it and try again.`;
  }

  return (
    `The server rejected this request before generation started. If you just ` +
    `added context documents or notes, try removing the largest one.`
  );
}

interface GenerationSteerWire {
  dimensions?: string[];
  imagination?: Imagination;
  sentiment_steer?: 'positive' | 'negative' | 'neutral';
}

function steerToWire(params?: GenerationParams): GenerationSteerWire {
  const wire: GenerationSteerWire = {};
  if (params?.dimensions && params.dimensions.length > 0) wire.dimensions = params.dimensions;
  if (params?.imagination) wire.imagination = params.imagination;
  if (params?.sentimentSteer) wire.sentiment_steer = params.sentimentSteer;
  return wire;
}

function getBackendUrl(): string {
  const raw = (import.meta.env.VITE_FUTURITY_API_URL as string | undefined) || '';
  return raw === 'same-origin' ? '' : raw;
}

// Cloudflare Turnstile tokens are single-use.
let pendingCaptchaToken: string | null = null;

/** Sets the captcha token that the next proxy job request sends, once. */
export function setPendingCaptchaToken(token: string | null): void {
  pendingCaptchaToken = token;
}

function consumePendingCaptchaToken(): string | undefined {
  const t = pendingCaptchaToken;
  pendingCaptchaToken = null;
  return t || undefined;
}

/** Thrown for a failed proxy request. `status` is 0 for a network or stream failure. */
export class ProxyHttpError extends Error {
  // erasableSyntaxOnly in tsconfig rules out constructor parameter properties.
  public readonly status: number;
  public readonly detail?: unknown;
  constructor(message: string, status: number, detail?: unknown) {
    super(message);
    this.name = 'ProxyHttpError';
    this.status = status;
    this.detail = detail;
  }
}

export interface CaptchaRequiredDetail {
  threshold: number;
  current_count: number;
  hard_cap: number;
}

/** Thrown on a 403 `captcha_required`: the user must solve a captcha before the next request. */
export class CaptchaRequiredError extends Error {
  public readonly detail: CaptchaRequiredDetail;
  constructor(detail: CaptchaRequiredDetail) {
    super(`Captcha required (${detail.current_count}/${detail.hard_cap} requests today)`);
    this.name = 'CaptchaRequiredError';
    this.detail = detail;
  }
}

export interface CaptchaInvalidDetail {
  error_codes: string[];
}

/** Thrown on a 403 `captcha_invalid`: Cloudflare rejected the token. */
export class CaptchaInvalidError extends Error {
  public readonly errorCodes: string[];
  constructor(detail: CaptchaInvalidDetail) {
    super(`Captcha rejected by Cloudflare: ${detail.error_codes.join(', ')}`);
    this.name = 'CaptchaInvalidError';
    this.errorCodes = detail.error_codes;
  }
}

export interface RateLimitedDetail {
  limit: string;
  current_count: number;
  retry_after_seconds: number;
  meter?: 'map' | 'report' | 'nodes' | string;
}

/** Thrown on a 429 with the backend's rate-limit detail. `detail` may be partial. */
export class RateLimitedError extends Error {
  public readonly detail: RateLimitedDetail;
  constructor(detail?: Partial<RateLimitedDetail>) {
    const limit = detail?.limit ?? 'the daily limit';
    const retry = detail?.retry_after_seconds;
    const retryHint =
      typeof retry === 'number' && retry > 0 ? ` Retry in ${Math.ceil(retry / 3600)}h.` : '';
    super(`Rate limit exceeded (${limit}).${retryHint}`);
    this.name = 'RateLimitedError';
    this.detail = (detail ?? {}) as RateLimitedDetail;
  }
}

export interface ServiceBusyDetail {
  scope: 'daily' | 'hourly';
  retry_after_seconds: number;
}

/** Thrown on a 503 `service_busy`: the service-wide hourly or daily generation ceiling is reached. */
export class ServiceBusyError extends Error {
  public readonly detail: ServiceBusyDetail;
  constructor(detail: ServiceBusyDetail) {
    super("Futurescaper is experiencing high demand right now. Please try again in a little while.");
    this.name = 'ServiceBusyError';
    this.detail = detail;
  }
}

/** Thrown when an error response looks like a browser ad or content blocker's page. */
export class AdblockInterferenceError extends Error {
  public readonly status: number;
  constructor(status: number) {
    super(
      'A browser ad or content blocker (e.g. AdGuard, uBlock, or Brave Shields) ' +
        'appears to be blocking requests to the server, so this action could not ' +
        'complete. Please pause the blocker for this site (or add it to the ' +
        'allowlist) and try again.',
    );
    this.name = 'AdblockInterferenceError';
    this.status = status;
  }
}

/** True when a response body names a known ad or content blocker. */
export function looksLikeAdblockInterference(body: string | null | undefined): boolean {
  if (!body) return false;
  const lower = body.toLowerCase();
  return (
    lower.includes('adguard') ||
    lower.includes('local.adguard.org') ||
    lower.includes('adblock') ||
    lower.includes('ublock') ||
    lower.includes('content-script')
  );
}

/** True when a response body is an HTML page rather than JSON. */
export function responseLooksLikeHtmlPage(body: string | null | undefined): boolean {
  if (!body) return false;
  const t = body.trimStart().toLowerCase();
  return (
    t.startsWith('<!doctype html') ||
    t.startsWith('<html') ||
    t.includes('<title>405') ||
    (t.startsWith('<') && t.includes('</html>'))
  );
}


interface JobAcceptedResponse {
  job_id: string;
  // The backend adds the map_ fields and upgrade_consumed only to generate, expand and ideas acceptances.
  map_cap?: number | null;
  map_upgraded?: boolean | null;
  upgrade_consumed?: 'allowance' | 'credit' | null;
  sse_url: string;
}

interface SsePayload {
  status: 'pending' | 'processing' | 'complete' | 'error' | 'progress';
  job_id?: string;
  message?: string;
  step?: number;
  total_steps?: number;
  result?: unknown;
  error?: string;
  // The backend sets upgrade_released on an error event when it gave back the map's upgraded slot.
  upgrade_released?: boolean;
}

let activeMapContext: { mapId?: string; nodeCount?: number; baseline?: number } = {};
/** Sets the map id, node count and inherited baseline sent with each generate, expand, ideas and report call. */
export function setActiveMapContext(ctx: { mapId?: string; nodeCount?: number; baseline?: number }): void {
  activeMapContext = ctx;
}
/** Updates only the node count sent with the next calls. */
export function setActiveMapNodeCount(nodeCount: number): void {
  activeMapContext = { ...activeMapContext, nodeCount };
}
function mapIdentityWire(): Record<string, unknown> {
  const w: Record<string, unknown> = {};
  if (activeMapContext.mapId) w.map_id = activeMapContext.mapId;
  if (typeof activeMapContext.nodeCount === 'number') w.map_node_count = activeMapContext.nodeCount;
  // The backend leaves map_baseline nodes, inherited from a branch, share or import, out of the cap.
  if (typeof activeMapContext.baseline === 'number' && activeMapContext.baseline > 0) {
    w.map_baseline = activeMapContext.baseline;
  }
  return w;
}

/** True for a 403 `node_cap`: the map is at its node cap. */
export function isNodeCapError(e: unknown): boolean {
  if (!(e instanceof ProxyHttpError) || e.status !== 403) return false;
  const d = e.detail as { detail?: { error?: string } } | undefined;
  return d?.detail?.error === 'node_cap';
}

/**
 * Spends one upgraded-map slot on a map. Returns the new cap, or null on any failure.
 * On success, refreshes usage and dispatches `MAP_CAPACITY_EVENT`.
 */
export async function upgradeMapViaProxy(mapId: string): Promise<{ cap: number; consumed: 'allowance' | 'credit' | null } | null> {
  try {
    const resp = await fetch(`${getBackendUrl()}/api/futurescape/upgrade-map`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ map_id: mapId }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { cap?: number; consumed?: 'allowance' | 'credit' | null };
    notifyUsageChanged();
    if (typeof data.cap === 'number' && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent<MapCapacityDetail>(MAP_CAPACITY_EVENT, {
        detail: { mapId, cap: data.cap, upgraded: true, consumed: data.consumed ?? null },
      }));
    }
    return typeof data.cap === 'number' ? { cap: data.cap, consumed: data.consumed ?? null } : null;
  } catch {
    return null;
  }
}

/** Window event dispatched with a `MapCapacityDetail` when the backend reports a map's capacity. */
export const MAP_CAPACITY_EVENT = 'futurescape:map-capacity';
/** A map's node cap, whether it is upgraded, and what the request spent. */
export interface MapCapacityDetail {
  mapId?: string;
  cap: number;
  upgraded: boolean;
  consumed: 'allowance' | 'credit' | null;
  /** True when a failed job gave back the map's upgraded slot. */
  reverted?: boolean;
}

async function runProxyJob<T>(
  endpoint: string,
  body: unknown,
  extract: (result: unknown) => T,
  onProgress?: (msg: string) => void,
): Promise<T> {
  try {
  const baseUrl = getBackendUrl();
  const captchaToken = consumePendingCaptchaToken();
  const requestBody = captchaToken
    ? { ...(body as object), captcha_token: captchaToken }
    : body;

  let resp: Response;
  try {
    resp = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      credentials: 'include',
      body: JSON.stringify(requestBody),
    });
  } catch (e) {
    const msg = (e as Error).message || '';
    const networkish = /failed to fetch|networkerror|load failed|blocked/i.test(msg);
    throw new ProxyHttpError(
      networkish
        ? `Couldn't reach the server. If you use a browser ad or content blocker ` +
            `(AdGuard, uBlock, Brave Shields…), try pausing it for this site — it can ` +
            `block these requests. Otherwise the server may be unavailable.`
        : `Network error contacting backend: ${msg}`,
      0,
      e,
    );
  }

  if (resp.status === 403 || resp.status === 429 || resp.status === 503) {
    let parsed: { detail?: { error?: string } & Record<string, unknown> } = {};
    try {
      parsed = await resp.json();
    } catch {
      /* the body may not be JSON */
    }
    const errCode = parsed.detail?.error;
    if (resp.status === 403 && errCode === 'captcha_required') {
      throw new CaptchaRequiredError(parsed.detail as unknown as CaptchaRequiredDetail);
    }
    if (resp.status === 403 && errCode === 'captcha_invalid') {
      throw new CaptchaInvalidError(parsed.detail as unknown as CaptchaInvalidDetail);
    }
    if (resp.status === 429) {
      if (parsed.detail && (errCode === 'rate_limit_exceeded' || 'limit' in parsed.detail)) {
        throw new RateLimitedError(parsed.detail as unknown as RateLimitedDetail);
      }
      throw new ProxyHttpError(
        'Too many requests right now — please wait a moment and try again.',
        429,
        parsed,
      );
    }
    if (resp.status === 503 && errCode === 'service_busy') {
      throw new ServiceBusyError(parsed.detail as unknown as ServiceBusyDetail);
    }
    throw new ProxyHttpError(`HTTP ${resp.status}`, resp.status, parsed);
  }

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    if (resp.status === 422) {
      throw new ProxyHttpError(describeValidationError(text), 422, text);
    }
    if (looksLikeAdblockInterference(text)) {
      throw new AdblockInterferenceError(resp.status);
    }
    if (responseLooksLikeHtmlPage(text)) {
      throw new ProxyHttpError(
        `The server returned a web page instead of data (HTTP ${resp.status}), so ` +
          `this request didn't reach the API. This is usually a server/deployment ` +
          `issue — a proxy, CDN, or security layer in front of the app intercepted ` +
          `the request, or the domain is routed to the static frontend rather than ` +
          `the API. (If you use a browser ad/content blocker, also try pausing it.)`,
        resp.status,
        text,
      );
    }
    throw new ProxyHttpError(
      `Proxy returned HTTP ${resp.status}${text ? `: ${text.slice(0, 200)}` : ''}`,
      resp.status,
      text,
    );
  }

  const accepted = (await resp.json()) as JobAcceptedResponse;
  if (typeof accepted.map_cap === 'number' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<MapCapacityDetail>(MAP_CAPACITY_EVENT, {
      detail: {
        mapId: activeMapContext.mapId,
        cap: accepted.map_cap,
        upgraded: !!accepted.map_upgraded,
        consumed: accepted.upgrade_consumed ?? null,
      },
    }));
  }
  return await subscribeJob(baseUrl, accepted, extract, onProgress);
  } finally {
    if (/\/(generate|report|expand|ideas)$/.test(endpoint)) notifyUsageChanged();
  }
}

function subscribeJob<T>(
  baseUrl: string,
  accepted: JobAcceptedResponse,
  extract: (result: unknown) => T,
  onProgress?: (msg: string) => void,
): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    let settled = false;
    let idle: ReturnType<typeof setTimeout> | undefined;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      clearTimeout(idle);
      try {
        es.close();
      } catch {
        /* ignored */
      }
      fn();
    };

    const url = accepted.sse_url.startsWith('http')
      ? accepted.sse_url
      : `${baseUrl}${accepted.sse_url}`;

    const es = new EventSource(url, { withCredentials: true });

    const bump = () => {
      clearTimeout(idle);
      idle = setTimeout(
        () => finish(() => reject(new ProxyHttpError('Generation timed out. Please try again.', 0))),
        120_000,
      );
    };
    bump();

    es.onmessage = (ev: MessageEvent<string>) => {
      bump();
      let payload: SsePayload;
      try {
        payload = JSON.parse(ev.data) as SsePayload;
      } catch (e) {
        finish(() =>
          reject(new ProxyHttpError(`Malformed SSE payload: ${ev.data}`, 0, e)),
        );
        return;
      }

      if (payload.status === 'complete') {
        finish(() => {
          try {
            resolve(extract(payload.result));
          } catch (e) {
            reject(e as Error);
          }
        });
      } else if (payload.status === 'error') {
        if (payload.upgrade_released && typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent<MapCapacityDetail>(MAP_CAPACITY_EVENT, {
            detail: { mapId: activeMapContext.mapId, cap: 0, upgraded: false, consumed: null, reverted: true },
          }));
        }
        finish(() => reject(new ProxyHttpError(payload.error || 'Job failed', 0, payload)));
      } else if (payload.status === 'progress' && payload.message && onProgress) {
        onProgress(payload.message);
      }
    };

    es.onerror = () => {
      // EventSource fires onerror on a transient drop and then reconnects; only CLOSED is final.
      if (es.readyState === EventSource.CLOSED) {
        finish(() =>
          reject(new ProxyHttpError(`SSE connection closed (job ${accepted.job_id})`, 0)),
        );
      }
    };
  });
}

interface GenerateResult {
  order: ConsequenceOrder;
  consequences: Consequence[];
  raw_text_length?: number;
}

/** Generates consequences of one order, 1 to 3, with citation notes attached. */
export async function generateConsequencesWithAI(
  input: FutureInput,
  order: ConsequenceOrder,
  existingConsequences: Consequence[],
  count?: number,
  params?: GenerationParams,
): Promise<Consequence[]> {
  if (order > 3) {
    // The backend's /generate accepts orders 1 to 3; /expand goes to 5.
    throw new Error(`generateConsequencesWithAI only supports orders 1-3, got ${order}`);
  }

  const result = await runProxyJob<GenerateResult>(
    '/api/futurescape/generate',
    {
      input: clampInputForWire(input),
      order,
      count,
      existing_consequences: withText(existingConsequences),
      ...steerToWire(params),
      ...mapIdentityWire(),
    },
    (raw) => raw as GenerateResult,
  );
  return attachCitationNotes(result.consequences);
}

interface ExpandResult {
  order: ConsequenceOrder;
  parent_id: string;
  consequences: Consequence[];
}

/** Longest `context_query` the backend's ExpandRequest accepts. */
export const CONTEXT_QUERY_MAX = 8_000;

/** The passage-selection query for one auto-build level: each parent's text on its own line, cut to `CONTEXT_QUERY_MAX`. */
export function levelContextQuery(parents: Consequence[]): string {
  const lines = parents.map((p) => p.text.replace(/\s+/g, ' ').trim()).filter(Boolean);
  return lines.join('\n').slice(0, CONTEXT_QUERY_MAX);
}

function perBranchContextForEval(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem('fs.eval.perBranchContext') === '1';
  } catch {
    return false;
  }
}

/**
 * Generates child consequences of a parent, with citation notes attached.
 * @param contextQuery The level's `levelContextQuery`. Omit it for a single added node.
 * Not sent when `localStorage['fs.eval.perBranchContext']` is `'1'`.
 */
export async function generateChildConsequencesWithAI(
  input: FutureInput,
  parentConsequence: Consequence,
  count: number = 3,
  existingSiblings?: Consequence[],
  branchMode: BranchMode = 'normal',
  params?: GenerationParams,
  contextQuery?: string,
): Promise<Consequence[]> {
  const result = await runProxyJob<ExpandResult>(
    '/api/futurescape/expand',
    {
      input: clampInputForWire(input),
      parent: parentConsequence,
      count,
      existing_siblings: withText(existingSiblings),
      branch_mode: branchMode,
      ...steerToWire(params),
      ...mapIdentityWire(),
      ...(contextQuery && !perBranchContextForEval()
        ? { context_query: contextQuery.slice(0, CONTEXT_QUERY_MAX) }
        : {}),
    },
    (raw) => raw as ExpandResult,
  );
  return attachCitationNotes(result.consequences);
}

interface IdeasResult {
  target_id: string | null;
  ideas: Consequence[];
}

/** Generates action nodes for a target node. */
export async function generateSolutionIdeas(
  input: FutureInput,
  targetNode: Consequence,
  existingConsequences: Consequence[],
  count: number = 2,
  imagination?: Imagination,
): Promise<Consequence[]> {
  const result = await runProxyJob<IdeasResult>(
    '/api/futurescape/ideas',
    {
      input: clampInputForWire(input),
      target: targetNode,
      count,
      existing_consequences: withText(existingConsequences),
      ...mapIdentityWire(),
      ...(imagination ? { imagination } : {}),
    },
    (raw) => raw as IdeasResult,
  );
  return migrateConsequenceNodeTypes(result.ideas);
}

/** A stage of `generateComprehensiveFuturescape`. */
export type GenerationPhase =
  | 'analyzing'
  | 'first-order'
  | 'second-order'
  | 'third-order'
  | 'fourth-order'
  | 'fifth-order'
  | 'solutions';

async function runInBatches<T>(
  tasks: (() => Promise<T>)[],
  batchSize: number = 3,
): Promise<T[]> {
  const results: T[] = [];
  for (let i = 0; i < tasks.length; i += batchSize) {
    const batch = tasks.slice(i, i + batchSize);
    const batchResults = await Promise.allSettled(batch.map((fn) => fn()));
    for (const r of batchResults) {
      if (r.status === 'fulfilled') {
        results.push(r.value);
      } else {
        const reason = r.reason;
        if (
          reason instanceof CaptchaRequiredError ||
          reason instanceof CaptchaInvalidError ||
          reason instanceof RateLimitedError ||
          reason instanceof ServiceBusyError
        ) {
          throw reason;
        }
        console.error('Batch task failed:', reason);
      }
    }
  }
  return results;
}

/**
 * Builds a whole map order by order, then actions, within the plan's node cap.
 * Captcha, rate-limit and service-busy errors stop the build; other failed branches are skipped.
 * @param opts.maxNodes A node ceiling below the plan's cap.
 * @param opts.seedFirstOrder First-order consequences to start from; the build adds more around them.
 */
export async function generateComprehensiveFuturescape(
  input: FutureInput,
  callbacks: {
    onPhaseStart: (phase: GenerationPhase) => void;
    onPhaseComplete: (phase: GenerationPhase, consequences: Consequence[]) => void;
    onProgress: (message: string) => void;
    onError: (error: Error, phase: string) => void;
  },
  config: GenerationConfig = DEFAULT_GENERATION_CONFIG,
  opts: {
    maxNodes?: number;
    seedFirstOrder?: Consequence[];
  } = {},
): Promise<{ consequences: Consequence[] }> {
  const params = resolveGenerationParams(config, input.verbosity);
  const imagination: Imagination = config.imagination ?? 'balanced';
  const steer: GenerationParams = { imagination };
  let allConsequences: Consequence[] = [];
  let mapCap = Number.POSITIVE_INFINITY;
  try {
    const u = await fetchUsage();
    if (u && typeof u.node_cap === 'number' && u.node_cap > 0) mapCap = u.node_cap;
  } catch { /* the backend enforces the cap too */ }
  if (typeof opts.maxNodes === 'number' && opts.maxNodes > 0) {
    mapCap = Math.min(mapCap, opts.maxNodes);
  }
  let planned = 0;
  const wantsActions = params.ideas.leafCount > 0 && params.ideas.ideasPer > 0;
  // design: DR-20261130-build-ends-with-action
  let actionHoldback = wantsActions && Number.isFinite(mapCap) && mapCap > 1 ? 1 : 0;
  let capNotified = false;
  const reserve = (want: number): number => {
    const grant = Math.max(0, Math.min(want, mapCap - actionHoldback - planned));
    planned += grant;
    if (grant < want) {
      if (!capNotified) {
        capNotified = true;
        callbacks.onProgress('Reached your plan’s map-size limit — finishing here.');
      }
    }
    return grant;
  };
  const expandSafe = async (
    ...args: Parameters<typeof generateChildConsequencesWithAI>
  ): Promise<Consequence[]> => {
    const want = args[2] ?? 3;
    const grant = reserve(want);
    if (grant === 0) return [];
    const patched = [...args] as Parameters<typeof generateChildConsequencesWithAI>;
    patched[2] = grant;
    setActiveMapNodeCount(planned - grant);
    try {
      const out = await generateChildConsequencesWithAI(...patched);
      planned += out.length - grant;
      return out;
    } catch (e) {
      planned -= grant;
      if (isNodeCapError(e)) {
        if (!capNotified) {
          capNotified = true;
          callbacks.onProgress('Reached your plan’s map-size limit — finishing here.');
        }
        return [];
      }
      throw e;
    }
  };
  const importanceScore = (c: Consequence) =>
    ({ critical: 0, high: 1, medium: 2, low: 3 }[c.importance || 'medium']);

  try {
    callbacks.onPhaseStart('first-order');
    let firstOrder: Consequence[];
    // design: DR-20260708-preflight-hard-seeds
    if (opts.seedFirstOrder && opts.seedFirstOrder.length > 0) {
      const seeds = opts.seedFirstOrder.slice(0, Math.max(1, mapCap));
      reserve(seeds.length);
      callbacks.onProgress(`Starting from your ${seeds.length} chosen consequence${seeds.length === 1 ? '' : 's'}...`);
      let extra: Consequence[] = [];
      let want = Math.max(0, params.firstOrderCount - seeds.length);
      if (config.strategy === 'asymmetric' || config.strategy === 'balanced') {
        const STEEPLE = ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'];
        const covered = new Set<string>(seeds.map((s) => s.category));
        const missingCats = STEEPLE.filter((c) => !covered.has(c)).length;
        want = Math.max(want, missingCats);
      }
      if (want > 0) {
        const ask = reserve(want);
        if (ask > 0) {
          callbacks.onProgress(`Rounding out the first order with ${ask} more...`);
          extra = await generateConsequencesWithAI(input, 1, seeds, ask, steer);
          planned += extra.length - ask;
        }
      }
      firstOrder = [...seeds, ...extra];
    } else {
      const firstAsk = Math.max(1, reserve(params.firstOrderCount));
      callbacks.onProgress(`Identifying ${firstAsk} direct, first-order consequences...`);
      firstOrder = await generateConsequencesWithAI(input, 1, [], firstAsk, steer);
      planned += firstOrder.length - firstAsk;
    }
    allConsequences = [...firstOrder];
    callbacks.onPhaseComplete('first-order', firstOrder);
    callbacks.onProgress(`Found ${firstOrder.length} first-order consequences`);

    callbacks.onPhaseStart('second-order');
    const { mode, deepChildCount, priorityCount, lightChildCount } = params.secondOrder;

    if (mode === 'priority') {
      callbacks.onProgress('Prioritizing branches for asymmetric exploration...');
      const sortedFirst = [...firstOrder].sort((a, b) => importanceScore(a) - importanceScore(b));
      const priorityIds = new Set(sortedFirst.slice(0, priorityCount ?? 2).map((c) => c.id));
      const secondLevelQuery = levelContextQuery(
        firstOrder.filter((c) => priorityIds.has(c.id) || (lightChildCount ?? 0) > 0),
      );

      const secondOrderTasks = firstOrder.map((parent) => async () => {
        const isPriority = priorityIds.has(parent.id);
        const cnt = isPriority ? deepChildCount : lightChildCount ?? 0;
        if (cnt === 0) return [] as Consequence[];
        const branchMode: BranchMode = isPriority ? 'deep' : 'light';
        callbacks.onProgress(
          isPriority
            ? `Deep dive: "${parent.text.slice(0, 40)}..." → ${cnt} ripple effects`
            : `Light touch: "${parent.text.slice(0, 40)}..." → ${cnt} effect`,
        );
        const children = await expandSafe(input, parent, cnt, undefined, branchMode, steer, secondLevelQuery);
        callbacks.onPhaseComplete('second-order', children);
        return children;
      });

      const secondOrderBatches = await runInBatches(secondOrderTasks, 3);
      const secondOrder = secondOrderBatches.flat();
      allConsequences = [...allConsequences, ...secondOrder];
      callbacks.onProgress(`Found ${secondOrder.length} second-order consequences`);
    } else {
      callbacks.onProgress(`Generating ${deepChildCount} children per first-order node...`);
      const secondLevelQuery = levelContextQuery(firstOrder);
      const secondOrderTasks = firstOrder.map((parent) => async () => {
        callbacks.onProgress(`Exploring "${parent.text.slice(0, 40)}..." → ${deepChildCount} effects`);
        const children = await expandSafe(input, parent, deepChildCount, undefined, 'normal', steer, secondLevelQuery);
        callbacks.onPhaseComplete('second-order', children);
        return children;
      });

      const secondOrderBatches = await runInBatches(secondOrderTasks, 3);
      const secondOrder = secondOrderBatches.flat();
      allConsequences = [...allConsequences, ...secondOrder];
      callbacks.onProgress(`Found ${secondOrder.length} second-order consequences`);
    }

    if (params.thirdOrder.expandCount > 0 && params.thirdOrder.childrenPer > 0) {
      callbacks.onPhaseStart('third-order');
      callbacks.onProgress('Exploring third-order cascade effects...');
      const secondOrderNodes = allConsequences.filter((c) => c.order === 2);
      const sortedSecond = [...secondOrderNodes].sort((a, b) => importanceScore(a) - importanceScore(b));
      const toExpand = sortedSecond.slice(0, params.thirdOrder.expandCount);
      const levelQuery = levelContextQuery(toExpand);

      const thirdOrderTasks = toExpand.map((parent) => async () => {
        callbacks.onProgress(`Cascading "${parent.text.slice(0, 40)}..." → ${params.thirdOrder.childrenPer} effects`);
        const children = await expandSafe(input, parent, params.thirdOrder.childrenPer, undefined, 'deep', steer, levelQuery);
        callbacks.onPhaseComplete('third-order', children);
        return children;
      });

      const thirdOrderBatches = await runInBatches(thirdOrderTasks, 3);
      const thirdOrder = thirdOrderBatches.flat();
      allConsequences = [...allConsequences, ...thirdOrder];
      callbacks.onProgress(`Found ${thirdOrder.length} third-order consequences`);
    }

    if (params.fourthOrder && params.fourthOrder.expandCount > 0 && params.fourthOrder.childrenPer > 0) {
      callbacks.onPhaseStart('fourth-order');
      callbacks.onProgress('Exploring fourth-order systemic effects...');
      const thirdOrderNodes = allConsequences.filter((c) => c.order === 3);
      const sortedThird = [...thirdOrderNodes].sort((a, b) => importanceScore(a) - importanceScore(b));
      const toExpand = sortedThird.slice(0, params.fourthOrder.expandCount);
      const levelQuery = levelContextQuery(toExpand);

      const fourthOrderTasks = toExpand.map((parent) => async () => {
        callbacks.onProgress(`Deep cascade "${parent.text.slice(0, 40)}..." → ${params.fourthOrder!.childrenPer} effects`);
        const children = await expandSafe(input, parent, params.fourthOrder!.childrenPer, undefined, 'deep', steer, levelQuery);
        callbacks.onPhaseComplete('fourth-order', children);
        return children;
      });

      const fourthOrderBatches = await runInBatches(fourthOrderTasks, 3);
      const fourthOrder = fourthOrderBatches.flat();
      allConsequences = [...allConsequences, ...fourthOrder];
      callbacks.onProgress(`Found ${fourthOrder.length} fourth-order consequences`);
    }

    if (params.fifthOrder && params.fifthOrder.expandCount > 0 && params.fifthOrder.childrenPer > 0) {
      callbacks.onPhaseStart('fifth-order');
      callbacks.onProgress('Exploring fifth-order emergent effects...');
      const fourthOrderNodes = allConsequences.filter((c) => c.order === 4);
      const sortedFourth = [...fourthOrderNodes].sort((a, b) => importanceScore(a) - importanceScore(b));
      const toExpand = sortedFourth.slice(0, params.fifthOrder.expandCount);
      const levelQuery = levelContextQuery(toExpand);

      const fifthOrderTasks = toExpand.map((parent) => async () => {
        callbacks.onProgress(`Emergent cascade "${parent.text.slice(0, 40)}..." → ${params.fifthOrder!.childrenPer} effects`);
        const children = await expandSafe(input, parent, params.fifthOrder!.childrenPer, undefined, 'deep', steer, levelQuery);
        callbacks.onPhaseComplete('fifth-order', children);
        return children;
      });

      const fifthOrderBatches = await runInBatches(fifthOrderTasks, 3);
      const fifthOrder = fifthOrderBatches.flat();
      allConsequences = [...allConsequences, ...fifthOrder];
      callbacks.onProgress(`Found ${fifthOrder.length} fifth-order consequences`);
    }

    callbacks.onPhaseStart('solutions');
    callbacks.onProgress('Drafting actions across the map...');
    actionHoldback = 0;

    const consequenceNodes = allConsequences.filter((c) => c.nodeType !== 'action');
    const childParentIds = new Set(allConsequences.flatMap((c) => c.parentIds).filter(Boolean));
    const byImpact = [...consequenceNodes].sort((a, b) => importanceScore(a) - importanceScore(b));
    const leavesByImpact = byImpact.filter((c) => !childParentIds.has(c.id));

    const budget = params.ideas.leafCount;
    const picked = new Map<string, Consequence>();
    for (const c of byImpact.slice(0, Math.ceil(budget / 2))) picked.set(c.id, c);
    for (const c of leavesByImpact) { if (picked.size >= budget) break; picked.set(c.id, c); }
    for (const c of byImpact) { if (picked.size >= budget) break; picked.set(c.id, c); }
    const keyConsequences = Array.from(picked.values());

    const ideaTasks = keyConsequences.map((node, i) => async () => {
      callbacks.onProgress(`Actions (${i + 1}/${keyConsequences.length}): "${node.text.slice(0, 40)}..."`);
      let ideas: Consequence[] = [];
      const ideaGrant = reserve(params.ideas.ideasPer);
      if (ideaGrant > 0) {
        setActiveMapNodeCount(planned - ideaGrant);
        try {
          ideas = await generateSolutionIdeas(input, node, allConsequences, ideaGrant, imagination);
          planned += ideas.length - ideaGrant;
        } catch (e) {
          planned -= ideaGrant;
          if (!isNodeCapError(e)) throw e;
        }
      }
      callbacks.onPhaseComplete('solutions', ideas);
      return ideas;
    });

    const ideaBatches = await runInBatches(ideaTasks, 3);
    const allSolutionIdeas = ideaBatches.flat();
    allConsequences = [...allConsequences, ...allSolutionIdeas];
    callbacks.onProgress(`Generated ${allSolutionIdeas.length} recommended actions`);

    return { consequences: allConsequences };
  } catch (error) {
    callbacks.onError(error as Error, 'generation');
    throw error;
  }
}

/** The report synthesis payload from the backend's `/report` job. */
export interface ReportProxyResult {
  /** Code of the language the report was written in. */
  language?: string;
  executiveSummary: string;
  insightCards: InsightCard[];
  ideaRecommendations: IdeaRecommendation[];
  riskNarrative: string;
  riskHighlightIds: string[];
  opportunityNarrative: string;
  opportunityHighlightIds: string[];
  strategicShifts?: StrategicShift[];
  nextScenarios?: NextScenario[];
  /** True for a preview, whose hidden sections the server sends empty. */
  locked?: boolean;
  reportId?: string;
  /** Present only for reports generated while signed out. */
  claimToken?: string;
  report_mode?: 'full' | 'preview';
  redaction?: ReportRedaction;
}

// The backend answers 422 to lists over _MAX_NODE_ID_LIST, _MAX_STRUCTURAL_LIST and _MAX_REPORT_SUBJECTS in routes/futurescapes_ai.py.
const REPORT_WIRE_MAX_NODE_IDS = 200;
const REPORT_WIRE_MAX_STRUCTURAL = 200;
const REPORT_WIRE_MAX_SUBJECTS = 60;

function clampStatsForWire(stats: GraphStatistics): GraphStatistics {
  return {
    ...stats,
    unsolvedConsequenceIds: stats.unsolvedConsequenceIds.slice(0, REPORT_WIRE_MAX_NODE_IDS),
    highRiskIds: stats.highRiskIds.slice(0, REPORT_WIRE_MAX_NODE_IDS),
    cascadingRiskChains: stats.cascadingRiskChains.slice(0, REPORT_WIRE_MAX_STRUCTURAL),
  };
}

function clampInsightsForWire(insights: StructuralInsights): StructuralInsights {
  return {
    ...insights,
    convergencePoints: insights.convergencePoints.slice(0, REPORT_WIRE_MAX_STRUCTURAL),
    leveragePoints: insights.leveragePoints.slice(0, REPORT_WIRE_MAX_STRUCTURAL),
    sentimentInversions: insights.sentimentInversions.slice(0, REPORT_WIRE_MAX_STRUCTURAL),
    crossDomainBridges: insights.crossDomainBridges.slice(0, REPORT_WIRE_MAX_STRUCTURAL),
  };
}

/** Requests a report synthesis. Lists past the backend bounds are cut on the wire copy only. */
export async function generateReportViaProxy(
  input: FutureInput,
  consequences: Consequence[],
  subjects: RelevantSubject[],
  stats: GraphStatistics,
  insights: StructuralInsights,
  onProgress?: (msg: string) => void,
): Promise<ReportProxyResult> {
  return runProxyJob<ReportProxyResult>(
    '/api/futurescape/report',
    {
      input: {
        title: input.title,
        description: input.description,
        horizon: input.horizon,
        perspective: input.perspective,
        language: input.language,
      },
      consequences: consequences.map(c => ({
        id: c.id,
        text: c.text,
        title: c.title,
        category: c.category,
        sentiment: c.sentiment,
        order: c.order,
        nodeType: c.nodeType,
        importance: c.importance,
        probability: c.probability,
        timeFrame: c.timeFrame,
        notes: notesToReportWire(c.notes),
      })),
      subjects: subjects.slice(0, REPORT_WIRE_MAX_SUBJECTS).map(s => ({
        name: s.name,
        relevance: s.relevance,
        reason: s.reason,
        relatedConsequenceIds: s.relatedConsequenceIds.slice(0, REPORT_WIRE_MAX_NODE_IDS),
      })),
      stats: clampStatsForWire(stats),
      structuralInsights: clampInsightsForWire(insights),
      ...mapIdentityWire(),
    },
    (result) => result as ReportProxyResult,
    onProgress,
  );
}

/** Thrown when a preview report cannot be unlocked. `reason` is the backend's error code. */
export class ReportUnlockError extends Error {
  public readonly reason: 'sign_in_required' | 'no_report_credits' | 'not_owner' | 'claim_invalid' | 'report_not_found' | 'unknown';
  constructor(reason: ReportUnlockError['reason'], message: string) {
    super(message);
    this.name = 'ReportUnlockError';
    this.reason = reason;
  }
}

/**
 * Unlocks a stored preview report, spending one full-report slot, and returns the full payload.
 * @param claimToken Moves a report generated while signed out into the signed-in account first.
 * @throws ReportUnlockError on any failure.
 */
export async function unlockReportViaProxy(reportId: string, claimToken?: string | null): Promise<ReportProxyResult> {
  let resp: Response;
  try {
    resp = await fetch(`${getBackendUrl()}/api/futurescape/report/${encodeURIComponent(reportId)}/unlock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify(claimToken ? { claim_token: claimToken } : {}),
    });
  } catch (e) {
    throw new ReportUnlockError('unknown', `Couldn't reach the server to unlock the report: ${(e as Error).message}`);
  }
  if (!resp.ok) {
    let detail: { detail?: { error?: string; message?: string } } = {};
    try { detail = await resp.json(); } catch { /* the response may have no JSON body */ }
    const reason = (detail.detail?.error ?? 'unknown') as ReportUnlockError['reason'];
    throw new ReportUnlockError(reason, detail.detail?.message ?? `Unlock failed (HTTP ${resp.status}).`);
  }
  const data = (await resp.json()) as { report: ReportProxyResult };
  notifyUsageChanged();
  return data.report;
}

/** Moves a report generated while signed out into the signed-in account without unlocking it. True when the caller now owns it; false on any failure. */
export async function claimReportViaProxy(reportId: string, claimToken: string): Promise<boolean> {
  try {
    const resp = await fetch(`${getBackendUrl()}/api/futurescape/report/${encodeURIComponent(reportId)}/claim`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ claim_token: claimToken }),
    });
    if (!resp.ok) return false;
    const data = (await resp.json()) as { owner?: boolean };
    return data.owner === true;
  } catch {
    return false;
  }
}

interface ClassifySubjectsResult {
  subjects: RelevantSubject[];
}

/** Has the backend pick and classify the subjects relevant to the map from `candidates`. */
export async function classifySubjectsViaProxy(
  input: FutureInput,
  consequences: Consequence[],
  candidates: string[],
  onProgress?: (msg: string) => void,
): Promise<RelevantSubject[]> {
  const result = await runProxyJob<ClassifySubjectsResult>(
    '/api/futurescape/classify-subjects',
    {
      input: {
        title: input.title,
        description: input.description,
        horizon: input.horizon,
        perspective: input.perspective,
        language: input.language,
      },
      consequences: consequences.map(c => ({
        id: c.id,
        text: c.text,
        category: c.category,
        sentiment: c.sentiment,
        order: c.order,
        nodeType: c.nodeType,
      })),
      candidates,
    },
    (result) => result as ClassifySubjectsResult,
    onProgress,
  );
  return result.subjects;
}


const STEEP_CATEGORY_SET = new Set([
  'social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical',
]);

/** The STEEPLE category of one node's text, from an unmetered backend call. Null on any failure or an unknown category. */
export async function classifyCategoryViaProxy(text: string): Promise<STEEPCategory | null> {
  try {
    const resp = await fetch(`${getBackendUrl()}/api/futurescape/classify-category`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ text }),
    });
    if (!resp.ok) return null;
    const data = (await resp.json()) as { category?: string | null };
    return data.category && STEEP_CATEGORY_SET.has(data.category)
      ? (data.category as STEEPCategory)
      : null;
  } catch {
    return null;
  }
}
