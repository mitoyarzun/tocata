import { memo, useEffect, useState } from 'react';
import { openUrl } from 'maemo:app';
import { Box, Button, Image, Label, Scale } from '@maemo-react/widgets';
import { COVER_SIZE, clock, positionAt } from '../spotify/model.js';
import { SEEK_STEP_MS, type State, type Store } from '../spotify/store.js';
import type { Playback, Track } from '../spotify/types.js';
import { escape } from './text.js';

/** The width of the text beside the cover. A GTK label needs it to wrap. */
const TEXT_WIDTH = 380;

/** Shows the time. Only this label changes each second, not the screen. */
function Position({ playback, running }: { playback: Playback; running: boolean }) {
  const [now, setNow] = useState(() => Date.now());
  const ticks = running && playback.playing;
  useEffect(() => {
    setNow(Date.now());
    if (!ticks) return undefined;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [ticks, playback]);
  return (
    <Label xalign={0} expand fill>
      {clock(positionAt(playback, Math.max(now, playback.at))) + ' / ' + clock(playback.track?.durationMs ?? 0)}
    </Label>
  );
}

const About = memo(function About({ track }: { track: Track }) {
  return (
    <Box vertical spacing={4}>
      <Label useMarkup wrap xalign={0} widthRequest={TEXT_WIDTH}>{`<big><b>${escape(track.title)}</b></big>`}</Label>
      <Label wrap xalign={0} widthRequest={TEXT_WIDTH}>{track.by}</Label>
      {track.album !== '' && <Label useMarkup wrap xalign={0} widthRequest={TEXT_WIDTH}>{`<small>${escape(track.album)}</small>`}</Label>}
    </Box>
  );
});

export function NowPlaying({ state, store, visible, running }: { state: State; store: Store; visible: boolean; running: boolean }) {
  const p = state.playback;
  const track = p?.track ?? null;
  const device = p?.device ?? null;
  const can = (what: 'skipping_next' | 'skipping_prev' | 'seeking') => p != null && !p.blocked.has(what);
  const canToggle = p !== undefined && !p?.blocked.has(p.playing ? 'pausing' : 'resuming');
  const link = track?.link ?? null;
  return (
    <Box visible={visible} spacing={16} expand fill>
      <Image src={track?.cover} width={COVER_SIZE} height={COVER_SIZE} radius={4} yalign={0} />
      <Box vertical spacing={6} expand fill>
        {track ? (
          <About track={track} />
        ) : (
          <Label wrap xalign={0} widthRequest={TEXT_WIDTH}>
            {p === undefined ? 'Asking Spotify...' : p === null ? 'Nothing is playing. Start music on a device, or choose one in Devices.' : 'No details for this item.'}
          </Label>
        )}
        <Box vertical expand fill />
        {track && p && (
          <Box spacing={6}>
            <Position playback={p} running={running && visible} />
            {link !== null && (
              <Button heightRequest={44} widthRequest={190} onClick={() => openUrl(link)}>
                OPEN SPOTIFY
              </Button>
            )}
          </Box>
        )}
        {state.problem !== null && <Label wrap xalign={0} widthRequest={TEXT_WIDTH}>{state.problem}</Label>}
        {track?.kind === 'episode' && (
          <Box spacing={6}>
            <Button expand fill heightRequest={44} sensitive={can('seeking')} onClick={() => store.seekBy(-SEEK_STEP_MS)}>
              Back 15 s
            </Button>
            <Button expand fill heightRequest={44} sensitive={can('seeking')} onClick={() => store.seekBy(SEEK_STEP_MS)}>
              Forward 15 s
            </Button>
          </Box>
        )}
        <Box spacing={6}>
          <Button expand fill heightRequest={60} sensitive={can('skipping_prev')} onClick={store.previous}>
            Previous
          </Button>
          <Button expand fill heightRequest={60} sensitive={canToggle} onClick={store.playPause}>
            {p?.playing ? 'Pause' : 'Play'}
          </Button>
          <Button expand fill heightRequest={60} sensitive={can('skipping_next')} onClick={store.next}>
            Next
          </Button>
        </Box>
        <Box spacing={8}>
          <Label xalign={0} ellipsize="end" widthRequest={150}>{device?.name ?? 'No device'}</Label>
          <Scale
            expand
            fill
            heightRequest={44}
            drawValue={false}
            min={0}
            max={100}
            value={device?.volume ?? 0}
            sensitive={device !== null && device.canSetVolume && device.volume !== null}
            onChangeValue={store.setVolume}
          />
        </Box>
      </Box>
    </Box>
  );
}
