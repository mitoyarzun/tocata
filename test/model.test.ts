import { expect, test } from 'vitest';
import { clock, parseDevices, parsePlayback, parseTrack, parseTracks, pickCover, positionAt } from '../src/spotify/model.js';
import { playback, track } from './fakes.js';

const image = (width: number | null) => ({ url: 'https://img.invalid/' + width, width, height: width });

const song = {
  type: 'track', uri: 'test:track:1', name: 'Tom & <Jerry>', artists: [{ name: 'A' }, { name: 'B' }],
  album: { name: 'Album', images: [image(640), image(300), image(64)] }, duration_ms: 1000,
};

test('the cover is the smallest image that fills the screen size', () => {
  expect(pickCover([image(640), image(300), image(64)])).toBe('https://img.invalid/300');
  expect(pickCover([image(640), image(64)])).toBe('https://img.invalid/640');
  expect(pickCover([image(64), image(200)])).toBe('https://img.invalid/200');
  expect(pickCover([image(null)])).toBe('https://img.invalid/null');
  expect(pickCover([{ url: 'file:///etc/passwd', width: 300 }])).toBeNull();
  expect(pickCover(undefined)).toBeNull();
});

test('a track keeps the text of Spotify', () => {
  expect(parseTrack(song)).toEqual({
    uri: 'test:track:1', kind: 'track', title: 'Tom & <Jerry>', by: 'A, B', artists: ['A', 'B'], album: 'Album', cover: 'https://img.invalid/300', durationMs: 1000,
  });
});

test('an episode shows its show', () => {
  const t = parseTrack({ type: 'episode', uri: 'test:episode:1', name: 'One', show: { name: 'Show', images: [image(300)] }, duration_ms: 5 });
  expect(t).toMatchObject({ kind: 'episode', by: 'Show', album: '', cover: 'https://img.invalid/300' });
});

test('unknown and broken items are left out', () => {
  expect(parseTracks([song, null, { type: 'ad', uri: 'x' }, { type: 'track' }, song], 20)).toHaveLength(2);
  expect(parseTracks([song, song, song], 2)).toHaveLength(2);
  expect(parseTracks('no', 20)).toEqual([]);
});

test('devices: the id and the volume can be null', () => {
  const [a, b] = parseDevices({ devices: [
    { id: 'x', name: 'Phone', type: 'Smartphone', is_active: true, is_restricted: false, volume_percent: 0, supports_volume: true },
    { id: null, name: 'TV', type: 'TV', is_active: false, is_restricted: true, volume_percent: null, supports_volume: false },
  ] });
  expect(a).toMatchObject({ id: 'x', volume: 0, active: true, canSetVolume: true });
  expect(b).toMatchObject({ id: null, volume: null, restricted: true });
});

test('playback: a null item, and the commands that are not permitted', () => {
  const p = parsePlayback({ item: null, is_playing: true, actions: { disallows: { skipping_prev: true, seeking: false } } }, 7);
  expect(p).toMatchObject({ track: null, playing: true, at: 7, device: null });
  expect([...p.blocked]).toEqual(['skipping_prev']);
  expect([undefined, 'track', 'new'].map((r) => parsePlayback({ repeat_state: r }, 0).repeat)).toEqual([null, 'track', null]);
});

test('the position moves only while music plays, and stops at the end', () => {
  const p = playback(1000, { progressMs: 5000, track: track(1, { durationMs: 8000 }) });
  expect(positionAt(p, 3000)).toBe(7000);
  expect(positionAt(p, 9000)).toBe(8000);
  expect(positionAt(p, 0)).toBe(5000); // the clock went back
  expect(positionAt({ ...p, playing: false }, 9000)).toBe(5000);
});

test('clock', () => {
  expect([0, 65_000, 599_999, 3_665_000, -5].map(clock)).toEqual(['0:00', '1:05', '9:59', '1:01:05', '0:00']);
});
