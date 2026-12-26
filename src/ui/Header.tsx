import { Box, Button, Image, Label } from '@maemo-react/widgets';
import type { View } from '../spotify/store.js';
import { ICONS } from '../assets/icons.js';
import { SPOTIFY_LOGO } from '../assets/logo.js';

const TABS: [View & keyof typeof ICONS, string][] = [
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
        // The new key makes a new button, as in Key: GTK reads the style of the text only once.
        <Button
          key={view === key ? key + '-on' : key}
          name={view === key ? 'tocata-on' : undefined}
          expand
          fill
          heightRequest={48}
          onClick={() => onOpen(key)}
        >
          <Box spacing={8}>
            <Box expand fill />
            <Image data={ICONS[key][view === key ? 'on' : 'off']} width={24} height={24} />
            <Label>{title}</Label>
            <Box expand fill />
          </Box>
        </Button>
      ))}
      <Image data={SPOTIFY_LOGO} width={128} height={48} />
    </Box>
  );
}
