import { Box, Button, Label } from '@maemo-react/widgets';
import type { Store } from '../spotify/store.js';

const NOTICE = 'Tocata is not affiliated with Spotify or Nokia. The music plays on your other devices, not on this tablet.';

export function Account({ store, onDisconnect }: { store: Store; onDisconnect: () => void }) {
  const end = store.endsAt();
  return (
    <Box vertical spacing={16} expand fill>
      <Label wrap xalign={0} widthRequest={680}>
        {'This tablet is connected to your Spotify account.' + (end === null ? '' : ` Sign in again before ${new Date(end).toISOString().slice(0, 10)}.`)}
      </Label>
      <Label wrap xalign={0} widthRequest={680}>
        Disconnect deletes the sign-in from this tablet. To connect again, run the sign-in command on your computer. To also remove the permission from your account, open spotify.com/account/apps.
      </Label>
      <Box spacing={6}>
        <Button heightRequest={60} widthRequest={260} onClick={onDisconnect}>
          Disconnect Spotify
        </Button>
        <Button heightRequest={60} widthRequest={160} onClick={() => store.openView('now')}>
          Back
        </Button>
      </Box>
      <Label wrap xalign={0} widthRequest={680}>{NOTICE}</Label>
    </Box>
  );
}

export function SignedOut({ message }: { message: string | null }) {
  return (
    <Box vertical spacing={16} expand fill>
      <Label useMarkup xalign={0}>{'<big><b>Tocata, a music remote for the Nokia N810</b></big>'}</Label>
      {message !== null && <Label wrap xalign={0} widthRequest={680}>{message}</Label>}
      <Label wrap xalign={0} widthRequest={680}>
        {'To connect your Spotify account:\n1. Close Tocata.\n2. On your computer, open the tocata folder and run:\n    npm run sign-in -- --host <address of this tablet>\n3. Open Tocata again.'}
      </Label>
      <Label wrap xalign={0} widthRequest={680}>{NOTICE}</Label>
    </Box>
  );
}
