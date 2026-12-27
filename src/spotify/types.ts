// The small shapes that the application uses. model.ts makes them from the
// answers of the Spotify Web API.

export interface Track {
  uri: string;
  kind: 'track' | 'episode';
  title: string;
  /** The artists of a track, or the name of the show of an episode. */
  by: string;
  /** The artists of a track, one by one. */
  artists: string[];
  /** The album of a track; '' for an episode. */
  album: string;
  cover: string | null;
  durationMs: number;
}

export interface Device {
  /** null when Spotify gives no id: the device cannot take commands. */
  id: string | null;
  name: string;
  type: string;
  active: boolean;
  /** Spotify accepts no Web API command for this device. */
  restricted: boolean;
  /** 0 to 100, or null when it is not known. */
  volume: number | null;
  canSetVolume: boolean;
}

/** Commands that Spotify does not permit now, for example skip during an ad. */
export type Blocked = 'pausing' | 'resuming' | 'skipping_next' | 'skipping_prev' | 'seeking';

export type Repeat = 'off' | 'context' | 'track';

export interface Playback {
  track: Track | null;
  playing: boolean;
  /** The position at the time `at`. */
  progressMs: number;
  /** The clock of the tablet when the answer came. */
  at: number;
  device: Device | null;
  /** null when it is not known. */
  repeat: Repeat | null;
  blocked: ReadonlySet<Blocked>;
}
