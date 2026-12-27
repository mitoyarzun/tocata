import { useEffect, useState, useSyncExternalStore } from 'react';
import { quit } from 'maemo:app';
import { Box, Menu, MenuItem, MenuSeparator, Window } from '@maemo-react/widgets';
import type { Store } from './spotify/store.js';
import { Account, SignedOut } from './ui/Account.js';
import { Devices } from './ui/Devices.js';
import { Header } from './ui/Header.js';
import { NowPlaying } from './ui/NowPlaying.js';
import { Queue } from './ui/Queue.js';
import { Search } from './ui/Search.js';

/** The full screen button on the top edge of the N810. */
const FULL_SCREEN_KEY = 'F6';

export function App({ store, title }: { store: Store; title: string }) {
  const state = useSyncExternalStore(store.subscribe, store.getState);
  const [topmost, setTopmost] = useState(true);
  const [full, setFull] = useState(false);
  const { view, signedIn } = state;

  useEffect(() => store.start(), [store]);

  return (
    <Window
      title={title}
      onTopmostChange={(on) => {
        setTopmost(on);
        store.setTopmost(on);
      }}
      fullscreen={full}
      onKeyPress={({ key, repeat }) => {
        if (key !== FULL_SCREEN_KEY) return false;
        if (!repeat) setFull((on) => !on);
        return true;
      }}
    >
      <Menu>
        <MenuItem sensitive={signedIn} onActivate={() => store.openView('account')}>
          Spotify account
        </MenuItem>
        {/* Full screen hides the title bar, so there is a second way back beside the key. */}
        <MenuItem onActivate={() => setFull(!full)}>{full ? 'Leave full screen' : 'Full screen'}</MenuItem>
        <MenuSeparator />
        <MenuItem onActivate={() => quit(0)}>Quit</MenuItem>
      </Menu>
      {signedIn ? (
        <Box vertical spacing={8} borderWidth={8}>
          <Header view={view} onOpen={store.openView} />
          {/* Hidden, not removed, so the cover is not downloaded again. */}
          <NowPlaying state={state} store={store} visible={view === 'now'} running={topmost} full={full} />
          {view === 'search' && <Search search={state.search} store={store} />}
          {view === 'queue' && <Queue queue={state.queue} store={store} />}
          {view === 'devices' && <Devices devices={state.devices} store={store} />}
          {view === 'account' && <Account store={store} onDisconnect={store.disconnect} />}
        </Box>
      ) : (
        <Box vertical borderWidth={16}>
          <SignedOut message={state.signInMessage} busy={state.connecting} onConnect={store.connect} />
        </Box>
      )}
    </Window>
  );
}
