import { Box, Image, ToggleButton } from '@maemo-react/widgets';
import type { View } from '../spotify/store.js';
import { SPOTIFY_LOGO } from '../assets/logo.js';

const TABS: [View, string][] = [
  ['now', 'Now playing'],
  ['search', 'Search'],
  ['queue', 'Queue'],
  ['devices', 'Devices'],
];

/**
 * The tabs, and the Spotify logo beside everything that comes from Spotify.
 * The logo file has a black ground and its free space, so it obeys the logo
 * rules on every Maemo theme.
 */
export function Header({ view, onOpen }: { view: View; onOpen: (view: View) => void }) {
  return (
    <Box spacing={4}>
      {TABS.map(([key, title]) => (
        <ToggleButton key={key} active={view === key} onToggle={() => onOpen(key)} expand fill heightRequest={48}>
          {title}
        </ToggleButton>
      ))}
      <Image data={SPOTIFY_LOGO} width={128} height={48} />
    </Box>
  );
}
