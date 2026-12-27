import { useState } from 'react';
import { Box, Label } from '@maemo-react/widgets';
import { Key } from './Key.js';
import type { State, Store } from '../spotify/store.js';
import { TrackList } from './TrackList.js';

export function Queue({ queue, store }: { queue: State['queue']; store: Store }) {
  const [selected, setSelected] = useState<string | null>(null);
  const refresh = (
    <Key disabled={queue.busy} onClick={store.loadQueue}>
      Refresh
    </Key>
  );
  if (queue.items && queue.items.length > 0 && queue.error === null) {
    return (
      <TrackList tracks={queue.items} selected={selected} onSelect={setSelected} hint="Tap a track to see all of its details.">
        {refresh}
      </TrackList>
    );
  }
  return (
    <Box vertical spacing={6} expand fill>
      <Label expand fill>{queue.error ?? (queue.items ? 'The queue is empty.' : 'Asking Spotify...')}</Label>
      <Box>{refresh}</Box>
    </Box>
  );
}
