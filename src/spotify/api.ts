// The Web API calls of the application. Every request goes through
// request(): token, one retry after 401, rate limit and error texts.
import { SpotifyError } from './errors.js';
import { parseDevices, parsePlayback, parseTracks } from './model.js';
import type { SessionStore } from './session.js';
import type { Device, Playback, Track } from './types.js';

export const API = 'https://api.spotify.com/v1';
export const TIMEOUT_MS = 20_000;
/** Spotify permits 10 results per search request. */
export const SEARCH_PAGE = 10;
/** Spotify's design rules permit 20 items in one list. */
export const MAX_ITEMS = 20;
const MAX_QUERY = 250;

export interface ApiDeps {
  fetch: typeof fetch;
  session: SessionStore;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
}

type Method = 'GET' | 'PUT' | 'POST';

export interface Api {
  /** null when nothing plays on any device. */
  playback(): Promise<Playback | null>;
  devices(): Promise<Device[]>;
  queue(): Promise<Track[]>;
  search(q: string, offset?: number): Promise<Track[]>;
  resume(): Promise<void>;
  /** Play these tracks and nothing after them. */
  playTracks(uris: string[]): Promise<void>;
  repeatOff(): Promise<void>;
  pause(): Promise<void>;
  next(): Promise<void>;
  previous(): Promise<void>;
  seek(ms: number): Promise<void>;
  volume(percent: number): Promise<void>;
  addToQueue(uri: string): Promise<void>;
  /** Move the playback to this device. What plays goes on, and what is paused stays paused. */
  transfer(deviceId: string): Promise<void>;
  /** No request before this time: Spotify asked us to wait. */
  waitUntil(): number;
}

function waitText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return s < 90 ? `${s} seconds` : s < 5400 ? `${Math.ceil(s / 60)} minutes` : `${Math.ceil(s / 3600)} hours`;
}

export function createApi({ fetch, session, now, setTimeout, clearTimeout }: ApiDeps): Api {
  let waitUntil = 0;
  let waitReason = '';

  const limited = () => new SpotifyError('limited', `${waitReason} Try again in ${waitText(waitUntil - now())}.`);

  async function send(method: Method, path: string, token: string, body: unknown): Promise<{ r: Response; json: Record<string, any> }> {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(API + path, {
        method,
        headers: { Authorization: 'Bearer ' + token, ...(method === 'GET' ? {} : { 'Content-Type': 'application/json' }) },
        // An empty object, not an empty body: a PUT needs a Content-Length.
        body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
        redirect: 'manual', // a redirect would send the token to another address
        signal: stop.signal,
      });
      const text = r.status === 204 ? '' : await r.text();
      let json: Record<string, any> = {};
      try {
        json = JSON.parse(text) ?? {};
      } catch {
        // Some commands answer with text that is not JSON.
      }
      return { r, json };
    } catch {
      throw new SpotifyError('network', 'No connection to Spotify');
    } finally {
      clearTimeout(timer);
    }
  }

  async function request(method: Method, path: string, body?: unknown): Promise<Record<string, any> | null> {
    if (now() < waitUntil) throw limited();
    let token = await session.token();
    let { r, json } = await send(method, path, token, body);
    if (r.status === 401) {
      token = await session.token(token);
      ({ r, json } = await send(method, path, token, body));
    }
    if (r.status === 204) return null;
    if (r.ok) return json;
    const reason = String(json.error?.reason ?? json.reason ?? '');
    switch (r.status) {
      case 401:
        throw new SpotifyError('server', 'Spotify did not accept the sign-in');
      case 403:
        if (reason === 'PREMIUM_REQUIRED') throw new SpotifyError('forbidden', 'Spotify Premium is necessary for this');
        throw new SpotifyError('forbidden', method === 'GET' ? 'Spotify did not permit this request' : 'Spotify does not permit this now');
      case 404:
        throw new SpotifyError('nodevice', 'No active device. Choose a device.');
      case 429: {
        const seconds = Number(r.headers.get('Retry-After'));
        waitUntil = now() + (seconds > 0 ? seconds : 30) * 1000;
        waitReason = reason === 'QUOTA_EXCEEDED' ? 'Spotify is temporarily unavailable: the app used its quota.' : 'Too many requests.';
        throw limited();
      }
      default:
        throw new SpotifyError('server', `Spotify has a problem (${r.status})`);
    }
  }

  const command = async (method: 'PUT' | 'POST', path: string, body?: unknown) => {
    await request(method, path, body);
  };

  return {
    waitUntil: () => waitUntil,
    async playback() {
      const json = await request('GET', '/me/player?additional_types=track,episode');
      return json && parsePlayback(json, now());
    },
    async devices() {
      return parseDevices(await request('GET', '/me/player/devices'));
    },
    async queue() {
      return parseTracks((await request('GET', '/me/player/queue'))?.queue, MAX_ITEMS);
    },
    async search(q, offset = 0) {
      const params = new URLSearchParams({ q: q.slice(0, MAX_QUERY), type: 'track', limit: String(SEARCH_PAGE), offset: String(offset) });
      return parseTracks((await request('GET', '/search?' + params))?.tracks?.items, SEARCH_PAGE);
    },
    resume: () => command('PUT', '/me/player/play'),
    playTracks: (uris) => command('PUT', '/me/player/play', { uris }),
    repeatOff: () => command('PUT', '/me/player/repeat?state=off'),
    pause: () => command('PUT', '/me/player/pause'),
    next: () => command('POST', '/me/player/next'),
    previous: () => command('POST', '/me/player/previous'),
    seek: (ms) => command('PUT', '/me/player/seek?position_ms=' + Math.max(0, Math.round(ms))),
    volume: (percent) => command('PUT', '/me/player/volume?volume_percent=' + Math.min(100, Math.max(0, Math.round(percent)))),
    addToQueue: (uri) => command('POST', '/me/player/queue?uri=' + encodeURIComponent(uri)),
    transfer: (id) => command('PUT', '/me/player', { device_ids: [id] }),
  };
}
