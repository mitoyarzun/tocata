// The sign-in of this tablet. tools/sign-in.mjs on the computer does the
// browser part (OAuth with PKCE, no client secret) and writes the session to
// localStorage. Here the application only renews the access token.
import { SpotifyError } from './errors.js';

export const SESSION_KEY = 'spotify.session';
export const TOKEN_URL = 'https://accounts.spotify.com/api/token';
/** Spotify ends a sign-in 180 days after it was made. A renewal does not extend it. */
export const SIGNIN_DAYS = 180;
/** Renew this long before the end, so a request does not start with an old token. */
const EARLY_MS = 60_000;
const DAY_MS = 86_400_000;

export interface Session {
  clientId: string;
  refreshToken: string;
  accessToken: string | null;
  /** The clock of the tablet when the access token ends. */
  expiresAt: number;
  /** When the user signed in. */
  authorizedAt: number;
}

export interface SessionDeps {
  fetch: typeof fetch;
  storage: Pick<Storage, 'getItem' | 'setItem' | 'clear'>;
  now: () => number;
}

export interface SessionStore {
  signedIn(): boolean;
  /** The day when the user must sign in again, or null. */
  endsAt(): number | null;
  /** A valid access token. Give the token that Spotify refused to renew it. */
  token(refused?: string): Promise<string>;
  /** Take a new sign-in, as tools/sign-in.mjs makes it. Returns false when the text is not one. */
  accept(text: string): boolean;
  /** Delete everything that the application stored. */
  clear(): void;
}

export function readSession(text: string | null): Session | null {
  if (text === null) return null;
  try {
    const s = JSON.parse(text) as Partial<Session> | null;
    if (!s || typeof s.clientId !== 'string' || typeof s.refreshToken !== 'string' || !s.clientId || !s.refreshToken) return null;
    return {
      clientId: s.clientId,
      refreshToken: s.refreshToken,
      accessToken: typeof s.accessToken === 'string' ? s.accessToken : null,
      expiresAt: Number(s.expiresAt) || 0,
      authorizedAt: Number(s.authorizedAt) || 0,
    };
  } catch {
    return null;
  }
}

export function createSession({ fetch, storage, now }: SessionDeps): SessionStore {
  let session = readSession(storage.getItem(SESSION_KEY));
  let renewal: Promise<string> | null = null;

  function clear() {
    session = null;
    storage.clear();
  }

  async function renew(old: Session): Promise<string> {
    let r: Response;
    let body: Record<string, unknown> = {};
    try {
      r = await fetch(TOKEN_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: old.refreshToken, client_id: old.clientId }).toString(),
        redirect: 'manual',
      });
      body = ((await r.json().catch(() => null)) ?? {}) as Record<string, unknown>;
    } catch {
      throw new SpotifyError('network', 'No connection to Spotify');
    }
    // The user disconnected or signed in again during the request.
    if (session !== old) throw new SpotifyError('signin', 'Sign in again');
    if (r.status === 400 && body.error === 'invalid_grant') {
      clear();
      throw new SpotifyError('signin', 'The sign-in ended. Sign in again from your computer.');
    }
    if (r.status !== 200 || typeof body.access_token !== 'string') {
      // Keep the session: the fault can be temporary.
      throw new SpotifyError('server', `Spotify could not renew the sign-in (${r.status})`);
    }
    session = {
      ...old,
      accessToken: body.access_token,
      expiresAt: now() + (Number(body.expires_in) || 3600) * 1000,
      // When Spotify sends a new refresh token, the old one stops working.
      refreshToken: typeof body.refresh_token === 'string' && body.refresh_token ? body.refresh_token : old.refreshToken,
    };
    storage.setItem(SESSION_KEY, JSON.stringify(session));
    return body.access_token;
  }

  return {
    signedIn: () => session !== null,
    endsAt: () => (session && session.authorizedAt > 0 ? session.authorizedAt + SIGNIN_DAYS * DAY_MS : null),
    clear,
    accept(text) {
      const next = readSession(text);
      if (next === null) return false;
      session = next;
      storage.setItem(SESSION_KEY, JSON.stringify(next));
      return true;
    },
    async token(refused) {
      if (session === null) throw new SpotifyError('signin', 'Sign in from your computer');
      if (session.accessToken !== null && session.accessToken !== refused && now() < session.expiresAt - EARLY_MS) return session.accessToken;
      // One renewal for all waiting requests: a refresh token can work only once.
      renewal ??= renew(session).finally(() => {
        renewal = null;
      });
      return renewal;
    },
  };
}
