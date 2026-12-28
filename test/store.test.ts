import { expect, test, vi } from 'vitest';
import type { Api } from '../src/spotify/api.js';
import { SpotifyError } from '../src/spotify/errors.js';
import { createStore } from '../src/spotify/store.js';
import type { Playback, Track } from '../src/spotify/types.js';
import { device, fakeClock, playback, track } from './fakes.js';

function setup(signedIn = true) {
  const time = fakeClock();
  let current: Playback | null = playback(time.now());
  const ok = () => vi.fn(async (..._: any[]) => {});
  const api = {
    waitUntil: vi.fn(() => 0),
    playback: vi.fn(async () => current && { ...current, at: time.now() }),
    devices: vi.fn(async () => [device(), device({ id: 'd2', name: 'Phone', active: false })]),
    queue: vi.fn(async () => [track(2), track(3)]),
    search: vi.fn(async (_q: string, offset = 0): Promise<Track[]> => Array.from({ length: 10 }, (_, i) => track(offset + i))),
    resume: ok(), playTracks: ok(), repeatOff: ok(), pause: ok(), next: ok(), previous: ok(), seek: ok(), volume: ok(), addToQueue: ok(), transfer: ok(),
  };
  const pair = vi.fn(async (_code: string) => 'session');
  const session = { signedIn: () => signedIn, accept: vi.fn((text: string) => text === 'session'), endsAt: () => null, token: async () => 't', clear: vi.fn() };
  const banner = vi.fn();
  const store = createStore({ ...time, api: api as unknown as Api, session, banner, pair });
  return { time, api, session, banner, pair, store, get: store.getState, setPlayback: (p: Playback | null) => (current = p) };
}

test('without a sign-in there is no request', async () => {
  const { store, api, time } = setup(false);
  store.start();
  store.openView('queue');
  await store.search('x');
  await store.next();
  await time.advance(100_000);
  for (const [name, fn] of Object.entries(api)) if (name !== 'waitUntil') expect(fn).not.toHaveBeenCalled();
});

test('polls each 10 s while music plays, and each 30 s when it does not', async () => {
  const { store, api, time, setPlayback } = setup();
  store.start();
  await time.advance(29_000);
  expect(api.playback).toHaveBeenCalledTimes(3);
  setPlayback(null);
  await time.advance(1000);
  expect(store.getState().playback).toBeNull();
  await time.advance(29_000);
  expect(api.playback).toHaveBeenCalledTimes(4);
  await time.advance(1000);
  expect(api.playback).toHaveBeenCalledTimes(5);
});

test('asks for the next track just after the end of this one', async () => {
  const { store, time, setPlayback } = setup();
  setPlayback(playback(0, { progressMs: 197_000 }));
  store.start();
  await time.settle();
  expect(time.waiting()).toEqual([4500]);
});

test('no request while another window is on top; one at once when it comes back', async () => {
  const { store, api, time } = setup();
  store.start();
  await time.settle();
  store.setTopmost(false);
  await time.advance(600_000);
  expect(api.playback).toHaveBeenCalledTimes(1);
  store.setTopmost(true);
  await time.advance(0);
  expect(api.playback).toHaveBeenCalledTimes(2);
});

test('waits as long as Spotify asks', async () => {
  const { store, api, time, get } = setup();
  api.playback.mockRejectedValueOnce(new SpotifyError('limited', 'wait'));
  api.waitUntil.mockReturnValue(time.now() + 120_000);
  store.start();
  await time.settle();
  expect(get().problem).toBe('wait');
  expect(time.waiting()).toEqual([120_000]);
});

test('pause shows at once, sends the command, and asks for the state 1 s later', async () => {
  const { store, api, time, get } = setup();
  store.start();
  await time.advance(5000);
  const done = store.playPause();
  expect(get().playback).toMatchObject({ playing: false, progressMs: 55_000 });
  await done;
  expect(api.pause).toHaveBeenCalledTimes(1);
  expect(time.waiting()).toEqual([1000]);
});

test('an answer from before a command does not undo it', async () => {
  const { store, api, time, get } = setup();
  store.start();
  await time.settle();
  let answer!: (p: Playback) => void;
  api.playback.mockImplementationOnce(() => new Promise((r) => (answer = r)));
  await time.advance(10_000);
  await store.playPause();
  answer(playback(time.now()));
  await time.settle();
  expect(get().playback?.playing).toBe(false);
  expect(time.waiting()).toEqual([1000]);
});

test('a command without an active device opens the device list', async () => {
  const { store, api, time, get, banner } = setup();
  api.next.mockRejectedValueOnce(new SpotifyError('nodevice', 'Choose a device'));
  await store.next();
  await time.settle();
  expect(banner).toHaveBeenCalledWith('Choose a device');
  expect(get()).toMatchObject({ view: 'devices', devices: { busy: false, items: [{ id: 'd1' }, { id: 'd2' }] } });
});

test('transfer goes back to the playing screen; a device without an id gets no command', async () => {
  const { store, api, get } = setup();
  store.openView('devices');
  await store.transfer(device({ id: null }));
  expect(api.transfer).not.toHaveBeenCalled();
  await store.transfer(device({ id: 'd2' }));
  expect(api.transfer).toHaveBeenCalledWith('d2');
  expect(get().view).toBe('now');
});

test('the volume goes to the active device; the same value sends nothing', async () => {
  const { store, api, time, get } = setup();
  store.start();
  await time.settle();
  await store.setVolume(40);
  expect(api.volume).not.toHaveBeenCalled();
  await store.setVolume(55);
  expect(api.volume).toHaveBeenCalledWith(55);
  expect(get().playback?.device?.volume).toBe(55);
});

test('seek stays inside the episode', async () => {
  const { store, api, time } = setup();
  store.start();
  await time.settle();
  await store.seekBy(-60_000);
  expect(api.seek).toHaveBeenLastCalledWith(0);
  await store.seekBy(900_000);
  expect(api.seek).toHaveBeenLastCalledWith(200_000);
});

test('search: two pages at most, and an old answer does not replace a new one', async () => {
  const { store, api, get } = setup();
  await store.search('  a ');
  expect(api.search).toHaveBeenLastCalledWith('a', 0);
  expect(get().search).toMatchObject({ query: 'a', more: true });
  await store.searchMore();
  expect(get().search.items).toHaveLength(20);
  expect(get().search.more).toBe(false);
  await store.searchMore();
  expect(api.search).toHaveBeenCalledTimes(2);

  let slow!: (t: Track[]) => void;
  api.search.mockImplementationOnce(() => new Promise((r) => (slow = r)));
  const first = store.search('slow');
  api.search.mockResolvedValueOnce([track(7)]);
  await store.search('fast');
  slow([track(8)]);
  await first;
  expect(get().search).toMatchObject({ query: 'fast', busy: false, more: false, items: [{ uri: 'test:track:7' }] });
});

test('the queue loads again when the track changes', async () => {
  const { store, api, time, setPlayback } = setup();
  store.start();
  store.openView('queue');
  await time.advance(10_000);
  const before = api.queue.mock.calls.length;
  setPlayback(playback(0, { track: track(2) }));
  await time.advance(10_000);
  expect(api.queue).toHaveBeenCalledTimes(before + 1);
});

test('disconnect deletes the session, the screen data and the timer, also with a request on its way', async () => {
  const { store, api, session, time, get } = setup();
  store.start();
  await time.settle();
  await store.search('a');
  let late!: (t: Track[]) => void;
  api.queue.mockImplementationOnce(() => new Promise((r) => (late = r)));
  store.openView('queue');
  store.disconnect();
  late([track(9)]);
  await time.advance(100_000);
  expect(session.clear).toHaveBeenCalled();
  expect(get()).toMatchObject({ signedIn: false, playback: undefined, view: 'now', queue: { items: null }, search: { items: null, query: '' } });
  expect(api.playback).toHaveBeenCalledTimes(1);
});

test('when the sign-in ended, the first screen says so', async () => {
  const { store, api, time, get } = setup();
  api.playback.mockRejectedValueOnce(new SpotifyError('signin', 'The sign-in ended.'));
  store.start();
  await time.advance(100_000);
  expect(get()).toMatchObject({ signedIn: false, signInMessage: 'The sign-in ended.' });
  expect(api.playback).toHaveBeenCalledTimes(1);
});

test('after a skip it asks early, and once more when Spotify still gives the old track', async () => {
  const { store, api, time, get, setPlayback } = setup();
  store.start();
  await time.settle();
  await store.next();
  expect(time.waiting()).toEqual([500]);
  await time.advance(500);
  expect(api.playback).toHaveBeenCalledTimes(2);
  expect(time.waiting()).toEqual([1000]);
  setPlayback(playback(0, { track: track(2) }));
  await time.advance(1000);
  expect(get().playback?.track?.uri).toBe('test:track:2');
  expect(time.waiting()).toEqual([10_000]);

  await store.previous(); // the first track of a list starts again: no endless questions
  await time.advance(1500);
  expect(api.playback).toHaveBeenCalledTimes(5);
  expect(time.waiting()).toEqual([10_000]);
});

test('connect: the code gives the session, and the first request starts at once', async () => {
  const { store, api, time, pair, get } = setup(false);
  const done = store.connect('code');
  void store.connect('again');
  expect(get().connecting).toBe(true);
  await done;
  expect(pair).toHaveBeenCalledTimes(1);
  expect(get()).toMatchObject({ signedIn: true, connecting: false, signInMessage: null });
  await time.advance(0);
  expect(api.playback).toHaveBeenCalledTimes(1);
});

test('connect: a failure shows why, and the user can try again', async () => {
  const { store, api, pair, get } = setup(false);
  pair.mockRejectedValueOnce(new Error('No answer'));
  await store.connect('code');
  expect(get()).toMatchObject({ signedIn: false, connecting: false, signInMessage: 'No answer' });
  pair.mockResolvedValueOnce('something else');
  await store.connect('code');
  expect(get().signInMessage).toContain('something else');
  await store.connect('code');
  expect(get().signedIn).toBe(true);
  expect(api.playback).not.toHaveBeenCalled();
});

test('play song plays now and keeps the playlist: queue, then skip', async () => {
  const { store, api, get, banner } = setup();
  api.queue.mockResolvedValue([track(5), track(2)]);
  store.openView('search');
  await store.play(track(5));
  expect(api.addToQueue).toHaveBeenCalledWith('test:track:5');
  expect(api.addToQueue.mock.invocationCallOrder[0]).toBeLessThan(api.next.mock.invocationCallOrder[0]);
  for (const fn of [api.playTracks, api.resume, api.repeatOff, banner]) expect(fn).not.toHaveBeenCalled();
  expect(get().view).toBe('now');
});

test('play song waits behind the queue of the user, and never skips to another song', async () => {
  const { store, api, time, get, banner } = setup();
  store.openView('search');
  const done = store.play(track(5)); // the queue starts with track 2
  await time.advance(1000);
  await done;
  expect(api.queue).toHaveBeenCalledTimes(2);
  expect(api.next).not.toHaveBeenCalled();
  expect(banner).toHaveBeenCalledWith('In the queue, after your other songs');
  expect(get().view).toBe('search');
});

test('play song also starts paused music, and ends the repeat of one song', async () => {
  const { store, api, setPlayback } = setup();
  setPlayback(playback(0, { playing: false, repeat: 'track' }));
  api.queue.mockResolvedValue([track(5)]);
  api.resume.mockRejectedValueOnce(new SpotifyError('forbidden', 'it plays already'));
  await store.play(track(5));
  expect(api.repeatOff).toHaveBeenCalledTimes(1);
  expect(api.next).toHaveBeenCalledTimes(1);
  expect(api.resume).toHaveBeenCalledTimes(1);
});

test('when nothing plays, play song plays only this song, also when repeat fails', async () => {
  const { store, api, get, banner, setPlayback } = setup();
  setPlayback(null);
  api.repeatOff.mockRejectedValueOnce(new SpotifyError('forbidden', 'no'));
  await store.play(track(5));
  expect(api.playTracks).toHaveBeenCalledWith(['test:track:5']);
  expect(api.addToQueue).not.toHaveBeenCalled();
  expect(banner).not.toHaveBeenCalled();
  expect(get().view).toBe('now');
});

test('the artist mix starts with the song and has each other song of the artist once', async () => {
  const { store, api, time } = setup();
  store.start();
  await time.settle();
  api.search.mockImplementation(async (_q, offset = 0) =>
    offset > 0 ? [track(4)] : [track(9, { title: 'TRACK 5' }), track(2), track(3, { by: 'Band of Others', artists: ['Band of Others'] }), track(6, { by: 'Else', artists: ['Else'] }), track(2)],
  );
  await store.playMix(track(5, { artists: ['Band', 'Guest'] }));
  expect(api.search.mock.calls).toEqual([['artist:"Band"', 0], ['artist:"Band"', 10]]);
  expect(api.playTracks).toHaveBeenCalledWith(['test:track:5', 'test:track:2', 'test:track:4']);
  expect(api.repeatOff).not.toHaveBeenCalled(); // it is off
});

test('a mix may repeat as a whole, but not one song of it', async () => {
  const { store, api, time, setPlayback } = setup();
  setPlayback(playback(0, { repeat: 'context' }));
  store.start();
  await time.settle();
  await store.playMix(track(5));
  expect(api.repeatOff).not.toHaveBeenCalled();
  setPlayback(playback(0, { repeat: 'track' }));
  await time.advance(1000);
  await store.playMix(track(5));
  expect(api.repeatOff).toHaveBeenCalledTimes(1);
});

test('a device that plays already gets no command, and its music shows', async () => {
  const { store, api, time, get, setPlayback } = setup();
  setPlayback(null);
  store.start();
  await time.settle();
  store.openView('devices');
  // The music started on the device after the last answer.
  setPlayback(playback(0, { track: track(7), device: device({ id: 'd2' }) }));
  await store.transfer(device({ id: 'd2', active: false }));
  expect(api.transfer).not.toHaveBeenCalled();
  expect(api.resume).not.toHaveBeenCalled();
  expect(get()).toMatchObject({ view: 'now', playback: { track: { uri: 'test:track:7' }, device: { id: 'd2' } } });
});
