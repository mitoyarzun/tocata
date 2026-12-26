// Write assets/spotify-logo.png into src/assets/logo.ts: an application is
// one JavaScript file. Run it again after a change of the PNG file.
import { readFileSync, writeFileSync } from 'node:fs';

const png = readFileSync(new URL('../assets/spotify-logo.png', import.meta.url));
writeFileSync(
  new URL('../src/assets/logo.ts', import.meta.url),
  `// Made by tools/embed-logo.mjs from assets/spotify-logo.png. The Spotify logo
// is a trademark of Spotify AB. Spotify's design rules ask for it beside its
// content.
const HEX = '${png.toString('hex')}';

export const SPOTIFY_LOGO: ArrayBuffer = Uint8Array.from(HEX.match(/../g)!, (h) => parseInt(h, 16)).buffer;
`,
);
