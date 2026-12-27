import { useState } from 'react';
import { Box, Entry, Label } from '@maemo-react/widgets';
import { Key } from './Key.js';
import type { State, Store } from '../spotify/store.js';
import { TrackList, trackAt } from './TrackList.js';

export function Search({ search, store }: { search: State['search']; store: Store }) {
  const [text, setText] = useState(search.query);
  const [selected, setSelected] = useState<string | null>(null);
  const tracks = search.items ?? [];
  const track = trackAt(tracks, selected);
  const go = () => {
    setSelected(null);
    void store.search(text);
  };
  return (
    <Box vertical spacing={6} expand fill>
      <Box spacing={6}>
        <Entry expand fill heightRequest={44} value={text} onChangeText={setText} onActivate={go} />
        <Key width={140} disabled={!(text.trim() !== '' && !search.busy)} onClick={go}>
          Search
        </Key>
      </Box>
      {tracks.length > 0 ? (
        <TrackList tracks={tracks} selected={selected} onSelect={setSelected} hint="Tap a track, then choose what to play.">
          <Key disabled={track === null} onClick={() => track && store.play(track)}>
            Play song
          </Key>
          <Key disabled={track === null} onClick={() => track && store.playMix(track)}>
            Artist mix
          </Key>
          <Key disabled={track === null} onClick={() => track && store.addToQueue(track)}>
            Add to queue
          </Key>
          <Key disabled={!search.more} onClick={store.searchMore}>
            More results
          </Key>
        </TrackList>
      ) : (
        <Label expand fill>
          {search.error ?? (search.busy ? 'Searching...' : search.items ? 'No tracks found.' : 'Type a track, an artist or an album.')}
        </Label>
      )}
      {tracks.length > 0 && search.error !== null && <Label>{search.error}</Label>}
    </Box>
  );
}
