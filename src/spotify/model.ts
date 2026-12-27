// Pure functions: Web API JSON in, the types of the application out. The
// input is unknown JSON, so each field is checked. Titles and names are kept
// as Spotify sends them.
import type { Blocked, Device, Playback, Repeat, Track } from './types.js';

/** The cover on the screen is this many pixels wide and high. */
export const COVER_SIZE = 300;

type Json = Record<string, unknown>;

const obj = (v: unknown): Json => (v !== null && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const str = (v: unknown): string => (typeof v === 'string' ? v : '');
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** The smallest image that fills the screen size: less to download and decode. */
export function pickCover(images: unknown, size = COVER_SIZE): string | null {
  let best: { url: string; width: number } | null = null;
  for (const item of arr(images)) {
    const url = str(obj(item).url);
    const width = num(obj(item).width);
    if (!url.startsWith('https://') && !url.startsWith('http://')) continue;
    if (best === null || (best.width < size ? width > best.width : width >= size && width < best.width)) best = { url, width };
  }
  return best?.url ?? null;
}

/** null for an unknown type of item, or for one without a uri. */
export function parseTrack(value: unknown): Track | null {
  const t = obj(value);
  const uri = str(t.uri);
  if (uri === '' || (t.type !== 'track' && t.type !== 'episode')) return null;
  const album = obj(t.album);
  const show = obj(t.show);
  const episode = t.type === 'episode';
  const artists = arr(t.artists).map((a) => str(obj(a).name)).filter((n) => n !== '');
  return {
    uri,
    kind: episode ? 'episode' : 'track',
    title: str(t.name),
    by: episode ? str(show.name) : artists.join(', '),
    artists,
    album: episode ? '' : str(album.name),
    cover: pickCover(episode ? (arr(t.images).length > 0 ? t.images : show.images) : album.images),
    durationMs: num(t.duration_ms),
  };
}

export function parseTracks(values: unknown, max: number): Track[] {
  return arr(values).map(parseTrack).filter((t) => t !== null).slice(0, max);
}

export function parseDevice(value: unknown): Device | null {
  const d = obj(value);
  if (typeof d.name !== 'string') return null;
  return {
    id: str(d.id) || null,
    name: d.name,
    type: str(d.type),
    active: d.is_active === true,
    restricted: d.is_restricted === true,
    volume: typeof d.volume_percent === 'number' ? d.volume_percent : null,
    canSetVolume: d.supports_volume === true,
  };
}

export function parseDevices(value: unknown): Device[] {
  return arr(obj(value).devices).map(parseDevice).filter((d) => d !== null);
}

const REPEATS: Repeat[] = ['off', 'context', 'track'];
const BLOCKABLE: Blocked[] = ['pausing', 'resuming', 'skipping_next', 'skipping_prev', 'seeking'];

export function parsePlayback(value: unknown, now: number): Playback {
  const p = obj(value);
  const disallows = obj(obj(p.actions).disallows);
  return {
    track: parseTrack(p.item),
    playing: p.is_playing === true,
    progressMs: num(p.progress_ms),
    at: now,
    device: parseDevice(p.device),
    repeat: REPEATS.find((r) => r === p.repeat_state) ?? null,
    blocked: new Set(BLOCKABLE.filter((k) => disallows[k] === true)),
  };
}

/** The position now. Between two answers the tablet counts by itself. */
export function positionAt(p: Playback, now: number): number {
  const ms = p.playing ? p.progressMs + Math.max(0, now - p.at) : p.progressMs;
  return p.track ? Math.min(ms, p.track.durationMs) : ms;
}

/** 65000 -> "1:05", 3665000 -> "1:01:05". */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const two = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  const m = Math.floor(s / 60) % 60;
  return h > 0 ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
}
