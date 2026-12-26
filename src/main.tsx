import { args } from 'maemo:app';
import { banner, render } from '@maemo-react/core';
import { App } from './App.js';
import { demoFetch, demoStorage } from './demo.js';
import { createApi } from './spotify/api.js';
import { createSession } from './spotify/session.js';
import { createStore } from './spotify/store.js';

// --demo: invented music and devices, no network, and the real sign-in is not
// read. For screenshots and for work on the screens.
const demo = args.includes('--demo');
// The Image widget uses the global fetch for the covers.
if (demo) globalThis.fetch = demoFetch;

const now = Date.now;
const session = createSession({ fetch, storage: demo ? demoStorage() : localStorage, now });
const api = createApi({ fetch, session, now, setTimeout, clearTimeout });
const store = createStore({ api, session, now, setTimeout, clearTimeout, banner });

render(<App store={store} title={demo ? 'Tocata (demo)' : 'Tocata'} />);
