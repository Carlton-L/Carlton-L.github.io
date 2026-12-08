// The demo document's network. Every request the product makes to its own backend is answered
// here, so nothing leaves the page. The product's client modules are untouched: they still call
// fetch and read the same JSON.
import { actionsFor, balanceFor, childrenOf, firstOrder } from './recording';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// What the backend tells a visitor who is not signed in, with room left to build and balance one map.
const USAGE = {
  tier: 'anonymous',
  maps_used: 0,
  maps_limit: 3,
  // No report in the demo: the day's one report reads as used, so the product shows its own
  // "limit reached" note on the report card and never calls for one.
  reports_used: 1,
  reports_limit: 1,
  nodes_used: 0,
  nodes_limit: 200,
  captcha_cleared: true,
  resets_in_seconds: 86400,
  limited: true,
  node_cap: 60,
  limited_node_cap: 60,
  can_save: false,
  can_publish: false,
  can_export: false,
  web_research: false,
};

type Handler = (request: Request) => Response | Promise<Response>;

// The backend runs slow work as a job: the POST answers at once with an address, and the result
// arrives on that address as server-sent events. The product reads it with EventSource.
type Job = { result: unknown; delay: number; last?: boolean };
const jobs = new Map<string, Job>();
let jobCount = 0;
const JOB_EVENTS = /^\/api\/futurescape\/demo-jobs\/([^/]+)\/events$/;

/** Answers a job request the way the backend does. The result is delivered `delay` ms after the product subscribes. */
export function acceptJob(result: unknown, delay = 0, last = false): Response {
  const id = `demo-${++jobCount}`;
  jobs.set(id, { result, delay, last });
  return json({ job_id: id, sse_url: `/api/futurescape/demo-jobs/${id}/events` });
}

// The build ends with its action calls. When the last of them has been answered and the cards have
// had a moment to land, anyone waiting on `onBuildDone` is told, once.
let openActionCalls = 0;
let buildDone: (() => void) | null = null;
let doneTimer: ReturnType<typeof setTimeout> | undefined;
function noteBuildCall(change: 1 | -1) {
  openActionCalls += change;
  clearTimeout(doneTimer);
  if (openActionCalls === 0 && buildDone) {
    doneTimer = setTimeout(() => {
      const tell = buildDone;
      buildDone = null;
      tell?.();
    }, 1500);
  }
}
/** Calls `fn` once, after the recorded build has delivered its last card. */
export function onBuildDone(fn: () => void) {
  buildDone = fn;
}

// 600, 800, 1000 ms in turn. Calls in one batch of three land one after another, as they did live.
let calls = 0;
const pause = () => 600 + (calls++ % 3) * 200;

const routes: Array<[method: string, path: RegExp, handler: Handler]> = [
  ['GET', /^\/api\/auth\/me$/, () => json({ user: null })],
  ['GET', /^\/api\/futurescape\/usage$/, () => json(USAGE)],
  // The build and Balance. One call is one recorded batch; the pause stands in for the model's
  // time, so the whole build takes about as long as the recording did (8 seconds).
  ['POST', /^\/api\/futurescape\/generate$/, async (request) => {
    const body = await request.json();
    return acceptJob(firstOrder(body.count), pause());
  }],
  ['POST', /^\/api\/futurescape\/expand$/, async (request) => {
    const body = await request.json();
    const dimension = Array.isArray(body.dimensions) ? body.dimensions[0] : undefined;
    const result = dimension
      ? balanceFor(body.parent.id, dimension, body.count ?? 3)
      : childrenOf(body.parent.id, body.count ?? 3);
    return acceptJob(result, pause());
  }],
  ['POST', /^\/api\/futurescape\/ideas$/, async (request) => {
    const body = await request.json();
    noteBuildCall(1);
    return acceptJob(actionsFor(body.target.id, body.count ?? 1), pause(), true);
  }],
  // No catalog in the demo (shims/subjects.ts), so no related subjects.
  ['POST', /^\/api\/futurescape\/classify-subjects$/, () => acceptJob({ subjects: [] })],
];

// EventSource for the job addresses above. It delivers one "complete" message, then closes.
class JobEvents extends EventTarget {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  readonly CONNECTING = 0;
  readonly OPEN = 1;
  readonly CLOSED = 2;
  readyState = 1;
  onmessage: ((event: MessageEvent<string>) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onopen: ((event: Event) => void) | null = null;
  readonly withCredentials = true;
  private timer: ReturnType<typeof setTimeout>;

  constructor(readonly url: string) {
    super();
    const id = new URL(url, window.location.origin).pathname.match(JOB_EVENTS)?.[1] ?? '';
    const job = jobs.get(id);
    jobs.delete(id);
    this.timer = setTimeout(() => {
      if (this.readyState === 2) {
        return;
      }
      if (!job) {
        this.readyState = 2;
        this.onerror?.(new Event('error'));
        return;
      }
      const data = JSON.stringify({ status: 'complete', job_id: id, result: job.result });
      const event = new MessageEvent('message', { data });
      this.onmessage?.(event);
      this.dispatchEvent(event);
      if (job.last) {
        noteBuildCall(-1);
      }
    }, job?.delay ?? 0);
  }

  close() {
    this.readyState = 2;
    clearTimeout(this.timer);
  }
}

let installed = false;

/** Routes the product's backend calls to this module. Call once, before the product renders. */
export function installApi() {
  if (installed || typeof window === 'undefined') {
    return;
  }
  installed = true;
  const NetworkEvents = window.EventSource;
  window.EventSource = new Proxy(NetworkEvents, {
    construct(target, args: [string | URL, EventSourceInit?]) {
      const path = new URL(String(args[0]), window.location.origin).pathname;
      return JOB_EVENTS.test(path) ? new JobEvents(String(args[0])) : new target(...args);
    },
  });
  const network = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init);
    const url = new URL(request.url);
    if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) {
      return network(input, init);
    }
    const route = routes.find(([method, path]) => method === request.method && path.test(url.pathname));
    // An endpoint the demo doesn't answer reads as the backend being away, which the product handles.
    return route ? route[2](request) : json({ detail: { error: 'not_in_demo' } }, 503);
  };
}
