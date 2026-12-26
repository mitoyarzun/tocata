import type { ReactNode } from 'react';
import { openUrl } from 'maemo:app';
import { Box, Label, List, type ListColumn } from '@maemo-react/widgets';
import { Key } from './Key.js';
import { LINE } from './theme.js';
import type { Track } from '../spotify/types.js';

const COLUMNS: ListColumn[] = [{ field: 'title', expand: true }, { field: 'by' }];
/** Longer text is cut in the list. The line under the list shows all of it. */
const TITLE_CHARS = 32;
const BY_CHARS = 20;

const cut = (text: string, max: number) => (text.length > max ? text.slice(0, max - 1) + '…' : text);

/** The place in the list is part of the key: the queue can hold a track twice. */
const keyOf = (track: Track, i: number) => i + ' ' + track.uri;

export function TrackList({ tracks, selected, onSelect, children }: {
  tracks: Track[];
  selected: string | null;
  onSelect: (key: string | null) => void;
  /** Buttons for the selected track. */
  children?: ReactNode;
}) {
  const track = tracks.find((t, i) => keyOf(t, i) === selected) ?? null;
  const link = track?.link ?? null;
  return (
    <Box vertical spacing={6} expand fill>
      <List
        expand
        fill
        columns={COLUMNS}
        rowLines={LINE}
        selected={selected}
        onSelect={onSelect}
        data={tracks.map((t, i) => ({ key: keyOf(t, i), title: cut(t.title, TITLE_CHARS), by: cut(t.by, BY_CHARS) }))}
      />
      <Label wrap xalign={0} widthRequest={650}>
        {track ? track.title + '\n' + [track.by, track.album].filter((s) => s !== '').join(' · ') : 'Tap a track to see all of its details.\n'}
      </Label>
      <Box spacing={6}>
        {children}
        <Key disabled={link === null} onClick={() => link !== null && openUrl(link)}>
          OPEN SPOTIFY
        </Key>
      </Box>
    </Box>
  );
}

/** The selected track of a list, for the buttons. */
export function trackAt(tracks: Track[], key: string | null): Track | null {
  return tracks.find((t, i) => keyOf(t, i) === key) ?? null;
}
