// Write the PNG files of assets/icons into src/assets/icons.ts: an application
// is one JavaScript file. The SVG files beside them are the source: export each
// at 24 pixels, in #c3bcae, and in #141b29 for an orange
// ground ("-on"). The player icons have 32 pixels, in #f3e9d2, and in #7f8aa0
// for a button that does nothing now ("-off"). app.png is assets/icon.svg at 128.
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = ['now', 'search', 'queue', 'devices', 'computer', 'phone', 'tablet', 'tv', 'car'];
const PLAYER = ['previous', 'play', 'pause', 'next'];
const hex = (name) => readFileSync(new URL(`../assets/icons/${name}.png`, import.meta.url)).toString('hex');

writeFileSync(
  new URL('../src/assets/icons.ts', import.meta.url),
  `// Made by tools/embed-icons.mjs from assets/icons.
const bytes = (hex: string): ArrayBuffer => Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16)).buffer;

/** The icons of the tabs and of the device types: \`on\` is for an orange ground. */
export const ICONS = {
${NAMES.map((n) => `  ${n}: {\n    off: bytes('${hex(n)}'),\n    on: bytes('${hex(n + '-on')}'),\n  },`).join('\n')}
};

/** The icons of the player buttons: \`off\` is for a button that does nothing now. */
export const PLAYER_ICONS = {
${PLAYER.map((n) => `  ${n}: {\n    on: bytes('${hex(n)}'),\n    off: bytes('${hex(n + '-off')}'),\n  },`).join('\n')}
};

/** The icon of Tocata, 128 pixels wide and high. */
export const APP_ICON = bytes('${hex('app')}');
`,
);
