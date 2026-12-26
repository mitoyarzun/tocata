// Write the PNG files of assets/icons into src/assets/icons.ts: an application
// is one JavaScript file. The SVG files beside them are the source: export each
// at 24 pixels, in #c3bcae, and in #141b29 for an orange
// ground ("-on").
import { readFileSync, writeFileSync } from 'node:fs';

const NAMES = ['now', 'search', 'queue', 'devices', 'computer', 'phone', 'tablet', 'tv', 'car'];
const hex = (name) => readFileSync(new URL(`../assets/icons/${name}.png`, import.meta.url)).toString('hex');

writeFileSync(
  new URL('../src/assets/icons.ts', import.meta.url),
  `// Made by tools/embed-icons.mjs from assets/icons.
const bytes = (hex: string): ArrayBuffer => Uint8Array.from(hex.match(/../g)!, (h) => parseInt(h, 16)).buffer;

/** The icons of the tabs and of the device types: \`on\` is for an orange ground. */
export const ICONS = {
${NAMES.map((n) => `  ${n}: {\n    off: bytes('${hex(n)}'),\n    on: bytes('${hex(n + '-on')}'),\n  },`).join('\n')}
};
`,
);
