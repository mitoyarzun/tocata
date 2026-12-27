import type { Track, Device, Playback } from '../src/spotify/types.js';

/** Timers that run when the test moves the clock. */
export function fakeClock(start = 1_000_000) {
  let now = start;
  let id = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const settle = () => new Promise<void>((done) => setImmediate(done));
  return {
    now: () => now,
    setTimeout: (fn: () => void, ms: number) => {
      timers.set(++id, { at: now + ms, fn });
      return id;
    },
    clearTimeout: (n: number) => void timers.delete(n),
    /** The delays of the waiting timers. */
    waiting: () => [...timers.values()].map((t) => t.at - now),
    settle,
    async advance(ms: number) {
      const end = now + ms;
      for (;;) {
        await settle();
        const due = [...timers].filter(([, t]) => t.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        timers.delete(due[0]);
        now = Math.max(now, due[1].at);
        due[1].fn();
      }
      now = end;
      await settle();
    },
  };
}

export function fakeStorage(init: Record<string, string> = {}) {
  const map = new Map(Object.entries(init));
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    clear: () => map.clear(),
    all: () => Object.fromEntries(map),
  };
}

export interface Call {
  method: string;
  url: string;
  headers: Record<string, string>;
  body: string | undefined;
}

type Answer = { status: number; json?: unknown; headers?: Record<string, string> } | Error;

/** A fetch that gives the answers in order and keeps the requests. */
export function fakeFetch(...answers: Answer[]) {
  const calls: Call[] = [];
  const fetch = (async (url: string, init: any = {}) => {
    calls.push({ method: init.method ?? 'GET', url: String(url), headers: init.headers ?? {}, body: init.body });
    const a = answers.shift();
    if (!a) throw new Error('no answer left for ' + url);
    if (a instanceof Error) throw a;
    return new Response(a.json === undefined ? null : JSON.stringify(a.json), { status: a.status, headers: a.headers });
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls, answers };
}

export const track = (n: number, patch: Partial<Track> = {}): Track => ({
  uri: 'test:track:' + n, kind: 'track', title: 'Track ' + n, by: 'Band', artists: ['Band'], album: 'Album', cover: null, durationMs: 200_000, ...patch,
});

export const device = (patch: Partial<Device> = {}): Device => ({
  id: 'd1', name: 'Speaker', type: 'Speaker', active: true, restricted: false, volume: 40, canSetVolume: true, ...patch,
});

export const playback = (at: number, patch: Partial<Playback> = {}): Playback => ({
  track: track(1), playing: true, progressMs: 50_000, at, device: device(), repeat: 'off', blocked: new Set(), ...patch,
});
