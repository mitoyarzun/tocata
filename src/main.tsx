import { addStyle, args } from 'maemo:app';
import { request } from 'maemo:http';
import { banner, render } from '@maemo-react/core';
import { App } from './App.js';
import { DEMO_SESSION, demoFetch, demoStorage } from './demo.js';
import { THEME } from './ui/theme.js';
import { createApi } from './spotify/api.js';
import { createPair } from './spotify/pair.js';
import { createSession } from './spotify/session.js';
import { createStore, type View } from './spotify/store.js';

// --demo: invented music and devices, no network, and the real sign-in is not
// read. For screenshots and for work on the screens.
const demo = args.includes('--demo');
// The Image widget uses the global fetch for the covers.
if (demo) globalThis.fetch = demoFetch;

const now = Date.now;
const session = createSession({ fetch, storage: demo ? demoStorage() : localStorage, now });
const api = createApi({ fetch, session, now, setTimeout, clearTimeout });
const store = createStore({ api, session, now, setTimeout, clearTimeout, banner, pair: demo ? async () => DEMO_SESSION : createPair(request) });

// --demo --view=queue: start at another screen, for a picture of it.
const view = demo ? args.find((a) => a.startsWith('--view='))?.slice(7) : undefined;
if (view === 'signed-out') store.disconnect();
else if (view) store.openView(view as View);
if (view === 'search') void store.search('demo');

addStyle(THEME);
render(<App store={store} title={demo ? 'Tocata (demo)' : 'Tocata'} />);
