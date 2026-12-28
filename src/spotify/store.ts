// The state of the application: one object and listeners for
// useSyncExternalStore. No React and no GTK here, so the tests run in Node.
//
// The Web API has no push channel, so the store asks for the playback. It
// asks rarely: every 10 s while music plays, at the end of a track, just after a
// command, and never while another window is on top.
import { MAX_ITEMS, SEARCH_PAGE, type Api } from './api.js';
import { SpotifyError } from './errors.js';
import { positionAt } from './model.js';
import type { SessionStore } from './session.js';
import type { Device, Playback, Track } from './types.js';

export const POLL_PLAYING_MS = 10_000;
export const POLL_IDLE_MS = 30_000;
/** Spotify needs a moment before its state shows a command. */
export const AFTER_COMMAND_MS = 1000;
/** After a skip, ask this early. If the old track is still there, ask once more. */
export const AFTER_SKIP_MS = 500;
/** Ask this long after the end of a track for the next one. */
const TRACK_END_MS = 1500;
/** The seek buttons of an episode, as Spotify's design rules ask. */
export const SEEK_STEP_MS = 15_000;

export type View = 'now' | 'search' | 'queue' | 'devices' | 'account';

/** A list that comes from Spotify. items is null before the first answer. */
export interface Remote<T> {
  items: T[] | null;
  busy: boolean;
  error: string | null;
}

export interface State {
  signedIn: boolean;
  /** Why the user must sign in again, or null. */
  signInMessage: string | null;
  /** The tablet gets the sign-in from the computer now. */
  connecting: boolean;
  view: View;
  /** undefined before the first answer; null when nothing plays. */
  playback: Playback | null | undefined;
  /** The last request failed. The screen shows the old state and this text. */
  problem: string | null;
  devices: Remote<Device>;
  queue: Remote<Track>;
  search: Remote<Track> & { query: string; more: boolean };
}

export interface StoreDeps {
  api: Api;
  session: SessionStore;
  now: () => number;
  setTimeout: (fn: () => void, ms: number) => number;
  clearTimeout: (id: number) => void;
  /** Show a short message on the screen. */
  banner: (text: string) => void;
  /** Get the sign-in from the computer that shows this code. */
  pair: (code: string) => Promise<string>;
}

const empty = <T>(): Remote<T> => ({ items: null, busy: false, error: null });

const initial = (signedIn: boolean, signInMessage: string | null = null): State => ({
  signedIn,
  signInMessage,
  connecting: false,
  view: 'now',
  playback: undefined,
  problem: null,
  devices: empty(),
  queue: empty(),
  search: { ...empty<Track>(), query: '', more: false },
});

export type Store = ReturnType<typeof createStore>;

export function createStore({ api, session, now, setTimeout, clearTimeout, banner, pair }: StoreDeps) {
  let state = initial(session.signedIn());
  let topmost = true;
  let timer: number | null = null;
  let polling = false;
  /** A command makes older answers useless: they show the state before it. */
  let epoch = 0;
  let searchId = 0;
  /** The uri of the track that the user skipped, until the next answer. */
  let skipped: string | null = null;
  const listeners = new Set<() => void>();

  function set(patch: Partial<State>) {
    state = { ...state, ...patch };
    for (const fn of [...listeners]) fn();
  }

  function stopTimer() {
    if (timer !== null) clearTimeout(timer);
    timer = null;
  }

  function schedule(ms: number) {
    stopTimer();
    if (!topmost || !state.signedIn) return;
    timer = setTimeout(() => {
      timer = null;
      void poll();
    }, Math.max(ms, api.waitUntil() - now()));
  }

  function nextPoll(): number {
    const p = state.playback;
    if (!p || !p.playing || state.problem !== null) return POLL_IDLE_MS;
    if (!p.track || p.track.durationMs === 0) return POLL_PLAYING_MS;
    return Math.min(POLL_PLAYING_MS, p.track.durationMs - positionAt(p, now()) + TRACK_END_MS);
  }

  /** The text of an error. When the sign-in ended, go back to the first screen. */
  function explain(e: unknown): string {
    const text = e instanceof SpotifyError ? e.message : 'Something went wrong';
    if (!(e instanceof SpotifyError)) console.error('tocata:', e instanceof Error ? e.message : e);
    if (e instanceof SpotifyError && e.code === 'signin' && state.signedIn) {
      stopTimer();
      session.clear();
      epoch++;
      searchId++;
      set(initial(false, text));
    }
    return text;
  }

  async function poll(): Promise<void> {
    if (polling || !state.signedIn) return;
    polling = true;
    const mine = epoch;
    let again = false;
    try {
      const playback = await api.playback();
      if (mine === epoch) {
        again = skipped !== null && playback?.track?.uri === skipped;
        skipped = null;
        const before = state.playback?.track?.uri;
        set({ playback, problem: null });
        if (state.view === 'queue' && playback?.track?.uri !== before) void loadQueue();
      }
    } catch (e) {
      const text = explain(e);
      if (mine === epoch && state.signedIn) set({ problem: text });
    } finally {
      polling = false;
      // After a command, run() has set its own earlier time.
      if (mine === epoch) schedule(again ? AFTER_COMMAND_MS : nextPoll());
      else if (timer === null) schedule(AFTER_COMMAND_MS);
    }
  }

  /** Show the result now, send the command, then ask Spotify for the truth. */
  async function run(guess: Partial<Playback> | null, send: () => Promise<void>, done?: string): Promise<boolean> {
    if (!state.signedIn) return false;
    const mine = ++epoch;
    skipped = null;
    stopTimer();
    if (guess && state.playback) set({ playback: { ...state.playback, ...guess } });
    try {
      await send();
      if (done) banner(done);
      return true;
    } catch (e) {
      const text = explain(e);
      if (state.signedIn) {
        if (e instanceof SpotifyError && e.code === 'nodevice') openView('devices');
        banner(text);
      }
      return false;
    } finally {
      if (mine === epoch) schedule(skipped === null ? AFTER_COMMAND_MS : AFTER_SKIP_MS);
    }
  }

  async function load<K extends 'devices' | 'queue'>(key: K, get: () => Promise<State[K]['items']>): Promise<void> {
    if (state[key].busy || !state.signedIn) return;
    set({ [key]: { ...state[key], busy: true, error: null } } as Partial<State>);
    try {
      const items = await get();
      if (state.signedIn) set({ [key]: { items, busy: false, error: null } } as Partial<State>);
    } catch (e) {
      const error = explain(e);
      if (state.signedIn) set({ [key]: { ...state[key], busy: false, error } } as Partial<State>);
    }
  }

  const loadDevices = () => load('devices', api.devices);
  const loadQueue = () => load('queue', api.queue);

  function openView(view: View) {
    if (view === state.view) return;
    set({ view });
    if (view === 'devices') void loadDevices();
    if (view === 'queue') void loadQueue();
  }

  async function searchPage(query: string, old: Track[]) {
    const mine = ++searchId;
    set({ search: { query, items: old.length > 0 ? old : null, busy: true, error: null, more: false } });
    try {
      const found = await api.search(query, old.length);
      if (mine !== searchId) return;
      const items = [...old, ...found];
      set({ search: { query, items, busy: false, error: null, more: found.length === SEARCH_PAGE && items.length < MAX_ITEMS } });
    } catch (e) {
      const error = explain(e);
      if (mine === searchId) set({ search: { ...state.search, busy: false, error, more: old.length > 0 } });
    }
  }

  const skip = (send: () => Promise<void>) => {
    const uri = state.playback?.track?.uri ?? null;
    return run(null, async () => {
      await send();
      skipped = uri;
    });
  };

  /**
   * Play these tracks from the first one. Repeat would play one song again and
   * again, so it goes off first. The music matters more: an error of repeat is
   * not shown.
   */
  async function start(uris: string[], keepsRepeat: boolean) {
    const repeat = state.playback?.repeat;
    if (repeat !== 'off' && !keepsRepeat) await api.repeatOff().catch(() => {});
    await api.playTracks(uris);
  }

  /** Is this the next song? Spotify needs a moment to show a new one, so ask twice. */
  async function isNext(uri: string): Promise<boolean> {
    if ((await api.queue())[0]?.uri === uri) return true;
    await new Promise<void>((done) => setTimeout(done, AFTER_COMMAND_MS));
    return (await api.queue())[0]?.uri === uri;
  }

  /** Remove both flags: the guess changes which of the two is permitted. */
  const unblocked = (p: Playback) => new Set([...p.blocked].filter((b) => b !== 'pausing' && b !== 'resuming'));

  return {
    subscribe(fn: () => void): () => void {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getState: () => state,
    endsAt: () => session.endsAt(),
    start() {
      if (state.signedIn) void poll();
    },
    setTopmost(on: boolean) {
      if (on === topmost) return;
      topmost = on;
      if (on) schedule(0);
      else stopTimer();
    },
    openView,
    loadDevices,
    loadQueue,
    async playPause() {
      const p = state.playback;
      if (!p) return void (await run(null, api.resume));
      const at = now();
      const guess = { playing: !p.playing, progressMs: positionAt(p, at), at, blocked: unblocked(p) };
      await run(guess, p.playing ? api.pause : api.resume);
    },
    next: () => skip(api.next),
    previous: () => skip(api.previous),
    async seekBy(ms: number) {
      const p = state.playback;
      if (!p?.track) return;
      const at = now();
      const progressMs = Math.min(Math.max(0, positionAt(p, at) + ms), p.track.durationMs);
      await run({ progressMs, at }, () => api.seek(progressMs));
    },
    async setVolume(volume: number) {
      const device = state.playback?.device;
      if (!device || device.volume === volume) return;
      await run({ device: { ...device, volume } }, () => api.volume(volume));
    },
    async transfer(device: Device) {
      const { id } = device;
      if (id === null) return;
      // A remote follows the music of a device. So ask what plays now: a device
      // that is active already gets no command, which could change its songs.
      const send = async () => {
        const playback = await api.playback();
        if (playback?.device?.id === id) set({ playback });
        else await api.transfer(id);
      };
      // No banner: Now playing shows the device, and a banner covers the Devices tab.
      if (await run(null, send)) openView('now');
    },
    async play(track: Track) {
      let plays = true;
      const send = async () => {
        const p = await api.playback();
        if (!p?.track) return start([track.uri], false);
        // Something is there: put the song in the queue and skip to it, so the playlist goes on after it.
        if (p.repeat === 'track') await api.repeatOff().catch(() => {});
        await api.addToQueue(track.uri);
        plays = !p.blocked.has('skipping_next') && (await isNext(track.uri));
        if (!plays) return;
        await api.next();
        skipped = p.track.uri;
        // A skip can leave paused music paused. Spotify refuses this command when it plays already.
        if (!p.playing) await api.resume().catch(() => {});
      };
      if (!(await run(null, send))) return;
      if (plays) openView('now');
      else banner('In the queue, after your other songs');
    },
    /**
     * Play this track and then more of its artist. The Web API has no radio and
     * no recommendations for new apps, so the songs come from the search.
     */
    async playMix(track: Track) {
      const send = async () => {
        const artist = track.artists[0] ?? '';
        const query = `artist:"${artist.replaceAll('"', '')}"`;
        const pages = artist === '' ? [] : await Promise.all([0, SEARCH_PAGE].map((offset) => api.search(query, offset)));
        // The search also finds similar names. A song can be there twice, as a single and on an album.
        const songs = [track, ...pages.flat().filter((t) => t.artists.includes(artist))];
        const titles = songs.map((t) => t.title.toLowerCase());
        const uris = songs.filter((t, i) => titles.indexOf(titles[i]) === i).map((t) => t.uri);
        // To repeat the whole mix is fine; to repeat one song is not.
        await start(uris, uris.length > 1 && state.playback?.repeat === 'context');
      };
      if (await run(null, send)) openView('now');
    },
    async addToQueue(track: Track) {
      await run(null, () => api.addToQueue(track.uri), 'Added to the queue');
    },
    async search(text: string) {
      const query = text.trim();
      if (query !== '' && state.signedIn) await searchPage(query, []);
    },
    async searchMore() {
      const { query, items, busy, more } = state.search;
      if (more && !busy) await searchPage(query, items ?? []);
    },
    /** Sign in with the code that the computer shows. */
    async connect(code: string) {
      if (state.signedIn || state.connecting) return;
      set({ connecting: true, signInMessage: null });
      let problem: string | null = null;
      try {
        if (!session.accept(await pair(code))) problem = 'The computer sent something else. Run the command again.';
      } catch (e) {
        problem = e instanceof Error ? e.message : 'Something went wrong';
      }
      set(initial(problem === null, problem));
      if (problem === null) schedule(0);
    },
    /** Delete the sign-in and everything else that the application stored. */
    disconnect() {
      stopTimer();
      session.clear();
      epoch++;
      searchId++;
      set(initial(false, 'Disconnected. The sign-in is deleted from this tablet.'));
    },
  };
}
