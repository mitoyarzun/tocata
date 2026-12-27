import { memo, useEffect, useState } from 'react';
import { openUrl } from 'maemo:app';
import { Box, Image, Label, Scale } from '@maemo-react/widgets';
import { deviceIcon } from './deviceIcon.js';
import { Key } from './Key.js';
import { COVER_SIZE, clock, positionAt } from '../spotify/model.js';
import { SEEK_STEP_MS, type State, type Store } from '../spotify/store.js';
import type { Playback, Track } from '../spotify/types.js';
import { escape, titleLines } from './text.js';

/** The width of the text beside the cover: 364 pixels are free on the N810. A GTK label needs it to wrap. */
const TEXT_WIDTH = 360;
/** In full screen the cover takes all of the new space, and the text beside it keeps its width. */
const FULL_COVER_SIZE = 400;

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
  // At most two lines of title and one of the rest: more would cover the controls.
  return (
    <Box vertical spacing={4}>
      <Box vertical>
        {titleLines(track.title).map(
          (line, i) =>
            line !== '' && (
              <Label key={i} useMarkup ellipsize="end" xalign={0} widthRequest={TEXT_WIDTH}>
                {`<span size="x-large" weight="bold">${escape(line)}</span>`}
              </Label>
            ),
        )}
      </Box>
      <Label ellipsize="end" xalign={0} widthRequest={TEXT_WIDTH}>{track.by}</Label>
      {track.album !== '' && (
        <Label useMarkup ellipsize="end" xalign={0} widthRequest={TEXT_WIDTH}>{`<small>${escape(track.album)}</small>`}</Label>
      )}
    </Box>
  );
});

export function NowPlaying({ state, store, visible, running, full }: { state: State; store: Store; visible: boolean; running: boolean; full: boolean }) {
  const p = state.playback;
  const track = p?.track ?? null;
  const device = p?.device ?? null;
  const can = (what: 'skipping_next' | 'skipping_prev' | 'seeking') => p != null && !p.blocked.has(what);
  const canToggle = p !== undefined && !p?.blocked.has(p.playing ? 'pausing' : 'resuming');
  const link = track?.link ?? null;
  const cover = full ? FULL_COVER_SIZE : COVER_SIZE;
  return (
    <Box visible={visible} spacing={16} expand fill>
      <Image src={track?.cover} width={cover} height={cover} radius={4} yalign={0} />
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
              <Key height={44} width={190} onClick={() => openUrl(link)}>
                OPEN SPOTIFY
              </Key>
            )}
          </Box>
        )}
        {state.problem !== null && <Label wrap xalign={0} widthRequest={TEXT_WIDTH}>{state.problem}</Label>}
        {track?.kind === 'episode' && state.problem === null && (
          <Box spacing={6}>
            <Key height={44} disabled={!can('seeking')} onClick={() => store.seekBy(-SEEK_STEP_MS)}>
              Back 15 s
            </Key>
            <Key height={44} disabled={!can('seeking')} onClick={() => store.seekBy(SEEK_STEP_MS)}>
              Forward 15 s
            </Key>
          </Box>
        )}
        <Box spacing={6}>
          <Key height={60} disabled={!can('skipping_prev')} onClick={store.previous}>
            Previous
          </Key>
          <Key height={60} disabled={!canToggle} onClick={store.playPause}>
            {p?.playing ? 'Pause' : 'Play'}
          </Key>
          <Key height={60} disabled={!can('skipping_next')} onClick={store.next}>
            Next
          </Key>
        </Box>
        <Box spacing={8}>
          {device !== null && <Image data={deviceIcon(device.type).off} width={24} height={24} />}
          <Label xalign={0} ellipsize="end" widthRequest={device ? 158 : 190}>{device?.name ?? 'No device'}</Label>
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
