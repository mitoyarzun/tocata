// A small imitation of the Web API with invented music, for --demo. The
// covers are drawn here, so nothing in the demo comes from Spotify.
import { SESSION_KEY } from './spotify/session.js';

const MINUTE = 60_000;

const TRACKS = [
  ['Sodium Lamp', 'The Salt Flat Radios', 'Night Highway Tape', 3.4],
  ['Cassette Weather', 'Mirelle Oduya', 'Soft Machines for Rainy Days', 4.1],
  ['Four Hundred Megahertz', 'The Slow Clocks', 'Small Computers', 2.9],
  ['Paper Lighthouse', 'Ana & the Ferrymen', 'Paper Lighthouse', 3.8],
  ['Central Station, 6 a.m.', 'The Salt Flat Radios', 'Night Highway Tape', 5.2],
  ['A Very Long Goodbye to the Last Telephone Box on the Coast Road', 'Orchestra of Small Repairs, Mirelle Oduya', 'Field Notes', 6.3],
  ['Stylus', 'The Slow Clocks', 'Small Computers', 2.2],
  ['Tide Table', 'Ana & the Ferrymen', 'Paper Lighthouse', 4.6],
  ['Bakelite', 'Juno Verhaegen', 'Bakelite', 3.1],
  ['Resistor Song', 'The Slow Clocks', 'Small Computers', 3.3],
  ['South Wind', 'The Salt Flat Radios', 'Night Highway Tape', 4.4],
  ['Second Hand', 'Juno Verhaegen', 'Bakelite', 2.7],
  ['Kiosk', 'Mirelle Oduya', 'Soft Machines for Rainy Days', 3.9],
].map(([name, artist, album, minutes], i) => ({
  type: 'track',
  uri: 'demo:track:' + i,
  name,
  artists: [{ name: artist }],
  album: { name: album, images: [{ url: 'https://demo.invalid/cover/' + String(album).length, width: 300, height: 300 }] },
  duration_ms: Number(minutes) * MINUTE,
}));

const devices = [
  { id: 'demo-speaker', name: 'Kitchen speaker', type: 'Speaker', is_active: true, is_restricted: false, volume_percent: 40, supports_volume: true },
  { id: 'demo-laptop', name: 'Laptop', type: 'Computer', is_active: false, is_restricted: false, volume_percent: 70, supports_volume: true },
  { id: 'demo-phone', name: 'Phone', type: 'Smartphone', is_active: false, is_restricted: false, volume_percent: 100, supports_volume: false },
  { id: null, name: 'Old television', type: 'TV', is_active: false, is_restricted: true, volume_percent: null, supports_volume: false },
];

/** A BMP file with blocks of color: each album gets its own pattern. */
export function demoCover(seed: number): ArrayBuffer {
  const size = 100;
  const row = size * 3;
  const bytes = new Uint8Array(54 + row * size);
  const view = new DataView(bytes.buffer);
  bytes[0] = 0x42;
  bytes[1] = 0x4d;
  view.setUint32(2, bytes.length, true);
  view.setUint32(10, 54, true);
  view.setUint32(14, 40, true);
  view.setInt32(18, size, true);
  view.setInt32(22, size, true);
  view.setUint16(26, 1, true);
  view.setUint16(28, 24, true);
  const palette = [[38, 52, 74], [90, 140, 226], [196, 208, 232], [60, 88, 150]].map((c) => c.map((v, i) => (v + seed * (37 + 11 * i)) % 256));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cell = Math.floor(x / 20) * seed + Math.floor(y / 20) * 3 + (x % 20 > y % 20 ? 1 : 0);
      bytes.set(palette[cell % palette.length], 54 + y * row + x * 3);
    }
  }
  return bytes.buffer;
}

let current = 0;
let playing = true;
let progress = 48_000;
let since = Date.now();
/** The rest of the playlist. */
let queue = [1, 2, 3, 4, 5, 6];
/** The songs that the user added: they play before the rest, as in Spotify. */
let added: number[] = [];
const takeNext = () => added.shift() ?? queue.shift();

const position = () => Math.min(progress + (playing ? Date.now() - since : 0), TRACKS[current].duration_ms);

function jump(ms: number) {
  progress = ms;
  since = Date.now();
}

function play(index: number) {
  current = index;
  playing = true;
  jump(0);
}

function answer(method: string, url: URL, body: any): unknown {
  switch (method + ' ' + url.pathname.replace('/v1', '')) {
    case 'GET /me/player':
      if (position() >= TRACKS[current].duration_ms) play(takeNext() ?? 0);
      return { is_playing: playing, progress_ms: position(), item: TRACKS[current], device: devices.find((d) => d.is_active), repeat_state: 'off', actions: { disallows: {} } };
    case 'GET /me/player/devices':
      return { devices };
    case 'GET /me/player/queue':
      return { queue: [...added, ...queue].map((i) => TRACKS[i]) };
    case 'GET /search': {
      const from = Number(url.searchParams.get('offset'));
      const artist = /^artist:"(.*)"$/.exec(url.searchParams.get('q') ?? '')?.[1];
      const found = TRACKS.filter((t) => artist === undefined || t.artists[0].name === artist);
      return { tracks: { items: found.slice(from, from + 10) } };
    }
    case 'PUT /me/player/play':
      if (body.uris) {
        const [first, ...rest] = body.uris.map((uri: string) => TRACKS.findIndex((t) => t.uri === uri));
        play(first);
        if (rest.length > 0) queue = rest;
      }
      jump(position());
      playing = true;
      return null;
    case 'PUT /me/player/pause':
      jump(position());
      playing = false;
      return null;
    case 'POST /me/player/next':
      play(takeNext() ?? (current + 1) % TRACKS.length);
      return null;
    case 'POST /me/player/previous':
      play((current + TRACKS.length - 1) % TRACKS.length);
      return null;
    case 'PUT /me/player/volume':
      for (const d of devices) if (d.is_active) d.volume_percent = Number(url.searchParams.get('volume_percent'));
      return null;
    case 'POST /me/player/queue':
      added = [...added, TRACKS.findIndex((t) => t.uri === url.searchParams.get('uri'))];
      return null;
    case 'PUT /me/player':
      for (const d of devices) d.is_active = d.id === body.device_ids[0];
      return null;
  }
  throw new TypeError('demo: no answer for ' + method + ' ' + url.pathname);
}

export const demoFetch = (async (input: string, init?: { method?: string; body?: string }) => {
  const url = new URL(String(input));
  await new Promise<void>((done) => setTimeout(done, 150));
  if (url.hostname === 'demo.invalid') return new Response(demoCover(Number(url.pathname.split('/').pop())));
  const result = answer(init?.method ?? 'GET', url, init?.body ? JSON.parse(init.body) : null);
  return new Response(result === null ? null : JSON.stringify(result), { status: result === null ? 204 : 200 });
}) as unknown as typeof fetch;

/** An invented session that does not end. */
export const DEMO_SESSION = JSON.stringify({ clientId: 'demo', refreshToken: 'demo', accessToken: 'demo', expiresAt: 8.64e15, authorizedAt: Date.now() });

/** A storage in memory with the invented session. */
export function demoStorage() {
  const items = new Map([[SESSION_KEY, DEMO_SESSION]]);
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    clear: () => items.clear(),
  };
}
