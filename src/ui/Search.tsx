import { useState } from 'react';
import { Box, Button, Entry, Label } from '@maemo-react/widgets';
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
        <Button widthRequest={140} sensitive={text.trim() !== '' && !search.busy} onClick={go}>
          Search
        </Button>
      </Box>
      {tracks.length > 0 ? (
        <TrackList tracks={tracks} selected={selected} onSelect={setSelected}>
          <Button expand fill heightRequest={48} sensitive={track !== null} onClick={() => track && store.play(track)}>
            Play
          </Button>
          <Button expand fill heightRequest={48} sensitive={track !== null} onClick={() => track && store.addToQueue(track)}>
            Add to queue
          </Button>
          <Button expand fill heightRequest={48} sensitive={search.more} onClick={store.searchMore}>
            More results
          </Button>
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
