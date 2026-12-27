import { expect, test } from 'vitest';
import { API, TIMEOUT_MS, createApi } from '../src/spotify/api.js';
import type { SessionStore } from '../src/spotify/session.js';
import { fakeClock, fakeFetch } from './fakes.js';

function setup(...answers: any[]) {
  const net = fakeFetch(...answers);
  const time = fakeClock();
  const refused: (string | undefined)[] = [];
  const session = { token: async (r?: string) => (refused.push(r), r ? 'new' : 'old') } as unknown as SessionStore;
  return { ...net, time, refused, api: createApi({ ...time, fetch: net.fetch, session }) };
}
const done = { status: 204 };

test('the commands match the Web API reference', async () => {
  const { api, calls } = setup(...Array(10).fill(done));
  await api.resume();
  await api.playTracks(['spotify:track:1', 'spotify:track:2']);
  await api.repeatOff();
  await api.pause();
  await api.next();
  await api.previous();
  await api.seek(1234.6);
  await api.volume(130);
  await api.addToQueue('spotify:track:1');
  await api.transfer('d1');
  expect(calls.map((c) => [c.method, c.url.replace(API, ''), c.body])).toEqual([
    ['PUT', '/me/player/play', '{}'],
    ['PUT', '/me/player/play', '{"uris":["spotify:track:1","spotify:track:2"]}'],
    ['PUT', '/me/player/repeat?state=off', '{}'],
    ['PUT', '/me/player/pause', '{}'],
    ['POST', '/me/player/next', '{}'],
    ['POST', '/me/player/previous', '{}'],
    ['PUT', '/me/player/seek?position_ms=1235', '{}'],
    ['PUT', '/me/player/volume?volume_percent=100', '{}'],
    ['POST', '/me/player/queue?uri=spotify%3Atrack%3A1', '{}'],
    ['PUT', '/me/player', '{"device_ids":["d1"],"play":true}'],
  ]);
  expect(calls[0].headers.Authorization).toBe('Bearer old');
});

test('204 means that nothing plays', async () => {
  expect(await setup(done).api.playback()).toBeNull();
});

test('search asks for tracks, 10 at a time', async () => {
  const { api, calls } = setup({ status: 200, json: { tracks: { items: [{ type: 'track', uri: 'u', name: 'n' }] } } });
  expect(await api.search('a&b ü', 10)).toHaveLength(1);
  const url = new URL(calls[0].url);
  expect(Object.fromEntries(url.searchParams)).toEqual({ q: 'a&b ü', type: 'track', limit: '10', offset: '10' });
});

test('after 401 the request runs once more with a new token', async () => {
  const { api, calls, refused } = setup({ status: 401 }, done);
  await api.next();
  expect(calls.map((c) => c.headers.Authorization)).toEqual(['Bearer old', 'Bearer new']);
  expect(refused).toEqual([undefined, 'old']);
  const second = setup({ status: 401 }, { status: 401 });
  await expect(second.api.next()).rejects.toMatchObject({ code: 'server' });
  expect(second.calls).toHaveLength(2);
});

test('after 429 no request goes out before the time of Spotify', async () => {
  const { api, calls, time } = setup({ status: 429, headers: { 'Retry-After': '120' }, json: {} }, done);
  await expect(api.next()).rejects.toMatchObject({ code: 'limited', message: 'Too many requests. Try again in 2 minutes.' });
  await time.advance(119_000);
  await expect(api.playback()).rejects.toMatchObject({ code: 'limited' });
  expect(calls).toHaveLength(1);
  await time.advance(1000);
  await api.next();
  expect(calls).toHaveLength(2);
});

test('a used quota has its own text', async () => {
  const { api } = setup({ status: 429, headers: { 'Retry-After': '7200' }, json: { error: { reason: 'QUOTA_EXCEEDED' } } });
  await expect(api.next()).rejects.toThrow('Spotify is temporarily unavailable: the app used its quota. Try again in 2 hours.');
});

test('the other errors', async () => {
  const { api } = setup(
    { status: 404, json: { error: { reason: 'NO_ACTIVE_DEVICE' } } },
    { status: 403, json: { error: { reason: 'PREMIUM_REQUIRED' } } },
    { status: 403 }, { status: 500 }, new Error('Bearer old'),
  );
  await expect(api.next()).rejects.toMatchObject({ code: 'nodevice' });
  await expect(api.next()).rejects.toThrow('Premium');
  await expect(api.next()).rejects.toMatchObject({ code: 'forbidden' });
  await expect(api.next()).rejects.toMatchObject({ code: 'server' });
  await expect(api.next()).rejects.toMatchObject({ code: 'network', message: 'No connection to Spotify' });
});

test('a request without an answer stops', async () => {
  const time = fakeClock();
  const fetch = ((_: string, init: any) => new Promise((_ok, fail) => init.signal.addEventListener('abort', () => fail(new Error('abort'))))) as any;
  const api = createApi({ ...time, fetch, session: { token: async () => 't' } as any });
  const result = expect(api.playback()).rejects.toMatchObject({ code: 'network' });
  await time.advance(TIMEOUT_MS);
  await result;
});
