import { useState } from 'react';
import { Box, Entry, Image, Label } from '@maemo-react/widgets';
import { APP_ICON } from '../assets/icons.js';
import { Key } from './Key.js';
import type { Store } from '../spotify/store.js';

const NOTICE = 'Tocata is not affiliated with Spotify or Nokia. The music plays on your other devices, not on this tablet.';

export function Account({ store, onDisconnect }: { store: Store; onDisconnect: () => void }) {
  const end = store.endsAt();
  return (
    <Box vertical spacing={16} expand fill>
      <Label wrap xalign={0} widthRequest={650}>
        {'This tablet is connected to your Spotify account.' + (end === null ? '' : ` Sign in again before ${new Date(end).toISOString().slice(0, 10)}.`)}
      </Label>
      <Label wrap xalign={0} widthRequest={650}>
        Disconnect deletes the sign-in from this tablet. To connect again, run the sign-in command on your computer. To also remove the permission from your account, open spotify.com/account/apps.
      </Label>
      <Box spacing={6}>
        <Key height={60} width={260} onClick={onDisconnect}>
          Disconnect Spotify
        </Key>
        <Key height={60} width={160} onClick={() => store.openView('now')}>
          Back
        </Key>
      </Box>
      <Label wrap xalign={0} widthRequest={650}>{NOTICE}</Label>
    </Box>
  );
}

export function SignedOut({ message, busy, onConnect }: { message: string | null; busy: boolean; onConnect: (code: string) => void }) {
  const [code, setCode] = useState('');
  const ready = code.trim() !== '' && !busy;
  return (
    <Box vertical spacing={12} expand fill>
      <Box spacing={20}>
        <Image data={APP_ICON} width={128} height={128} />
        <Box vertical spacing={12} expand fill>
          <Label useMarkup xalign={0}>{'<big><b>Tocata, a music remote for the Nokia N810</b></big>'}</Label>
          <Label wrap xalign={0} widthRequest={520}>
            {'To connect your Spotify account, open the tocata folder on your computer and run:\n    node tools/sign-in.mjs\nThen type the code that it shows:'}
          </Label>
        </Box>
      </Box>
      <Box spacing={6}>
        <Entry expand fill heightRequest={52} value={code} onChangeText={setCode} onActivate={() => ready && onConnect(code)} />
        <Key height={52} width={160} disabled={!ready} onClick={() => onConnect(code)}>
          Connect
        </Key>
      </Box>
      <Label wrap xalign={0} widthRequest={650}>{busy ? 'Asking the computer...' : (message ?? '')}</Label>
      <Box vertical expand fill />
      <Label wrap xalign={0} widthRequest={650}>{NOTICE}</Label>
    </Box>
  );
}
