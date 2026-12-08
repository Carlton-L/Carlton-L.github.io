// The demo document's network. Every request the product makes to its own backend is answered
// here, so nothing leaves the page. The product's client modules are untouched: they still call
// fetch and read the same JSON.
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

// What the backend tells a visitor who is not signed in, with room left to build and balance one map.
const USAGE = {
  tier: 'anonymous',
  maps_used: 0,
  maps_limit: 3,
  reports_used: 0,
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
type Job = { result: unknown; delay: number };
const jobs = new Map<string, Job>();
let jobCount = 0;
const JOB_EVENTS = /^\/api\/futurescape\/demo-jobs\/([^/]+)\/events$/;

/** Answers a job request the way the backend does. The result is delivered `delay` ms after the product subscribes. */
export function acceptJob(result: unknown, delay = 0): Response {
  const id = `demo-${++jobCount}`;
  jobs.set(id, { result, delay });
  return json({ job_id: id, sse_url: `/api/futurescape/demo-jobs/${id}/events` });
}

const routes: Array<[method: string, path: RegExp, handler: Handler]> = [
  ['GET', /^\/api\/auth\/me$/, () => json({ user: null })],
  ['GET', /^\/api\/futurescape\/usage$/, () => json(USAGE)],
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
