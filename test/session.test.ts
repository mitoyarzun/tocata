import { expect, test } from 'vitest';
import { SESSION_KEY, createSession } from '../src/spotify/session.js';
import { fakeFetch, fakeStorage } from './fakes.js';

const NOW = 1_700_000_000_000;
const saved = (patch = {}) => fakeStorage({
  [SESSION_KEY]: JSON.stringify({ clientId: 'cid', refreshToken: 'r1', accessToken: 'a1', expiresAt: NOW + 3_600_000, authorizedAt: NOW, ...patch }),
  other: 'x',
});
const read = (s: ReturnType<typeof fakeStorage>) => JSON.parse(s.getItem(SESSION_KEY)!);
const ok = (json: object) => ({ status: 200, json });
const setup = (storage: ReturnType<typeof fakeStorage>, ...answers: any[]) => {
  const net = fakeFetch(...answers);
  return { ...net, session: createSession({ fetch: net.fetch, storage, now: () => NOW }) };
};

test('without a session, or with a broken one, the user is not signed in', async () => {
  for (const text of [undefined, 'not json', 'null', '{"clientId":"x"}']) {
    const { session } = setup(fakeStorage(text === undefined ? {} : { [SESSION_KEY]: text }));
    expect(session.signedIn()).toBe(false);
    await expect(session.token()).rejects.toMatchObject({ code: 'signin' });
  }
});

test('a valid access token needs no request', async () => {
  const { session, calls } = setup(saved());
  expect(await session.token()).toBe('a1');
  expect(calls).toHaveLength(0);
});

test('the file of the sign-in command gets its first access token; no secret is sent', async () => {
  const storage = saved({ accessToken: null, expiresAt: 0 });
  const { session, calls } = setup(storage, ok({ access_token: 'a2', expires_in: 3600 }));
  expect(await session.token()).toBe('a2');
  expect(Object.fromEntries(new URLSearchParams(calls[0].body))).toEqual({ grant_type: 'refresh_token', refresh_token: 'r1', client_id: 'cid' });
  expect(read(storage)).toMatchObject({ accessToken: 'a2', refreshToken: 'r1', expiresAt: NOW + 3_600_000, authorizedAt: NOW });
});

test('a new refresh token replaces the old one', async () => {
  const storage = saved({ expiresAt: NOW + 1000 });
  const { session } = setup(storage, ok({ access_token: 'a2', refresh_token: 'r2', expires_in: 3600 }));
  await session.token();
  expect(read(storage).refreshToken).toBe('r2');
});

test('requests at the same time share one renewal', async () => {
  const { session, calls } = setup(saved(), ok({ access_token: 'a2', expires_in: 3600 }));
  expect(await Promise.all([session.token('a1'), session.token('a1')])).toEqual(['a2', 'a2']);
  expect(calls).toHaveLength(1);
  expect(await session.token('a1')).toBe('a2'); // a late 401 for the old token
  expect(calls).toHaveLength(1);
});

test('invalid_grant deletes everything', async () => {
  const storage = saved({ expiresAt: 0 });
  const { session } = setup(storage, { status: 400, json: { error: 'invalid_grant' } });
  await expect(session.token()).rejects.toMatchObject({ code: 'signin' });
  expect(session.signedIn()).toBe(false);
  expect(storage.all()).toEqual({});
});

test('a temporary fault keeps the session, and the next try works', async () => {
  const storage = saved({ expiresAt: 0 });
  const { session } = setup(storage, new Error('offline'), { status: 503, json: {} }, { status: 400, json: { error: 'invalid_request' } }, ok({ access_token: 'a2' }));
  await expect(session.token()).rejects.toMatchObject({ code: 'network' });
  await expect(session.token()).rejects.toMatchObject({ code: 'server' });
  await expect(session.token()).rejects.toMatchObject({ code: 'server' });
  expect(read(storage).refreshToken).toBe('r1');
  expect(await session.token()).toBe('a2');
});

test('a renewal that ends after the disconnect does not bring the session back', async () => {
  const storage = saved({ expiresAt: 0 });
  const { session } = setup(storage, ok({ access_token: 'a2', refresh_token: 'r2' }));
  const token = session.token();
  session.clear();
  await expect(token).rejects.toMatchObject({ code: 'signin' });
  expect(storage.all()).toEqual({});
});

test('the sign-in ends 180 days after it was made', () => {
  expect(setup(saved()).session.endsAt()).toBe(NOW + 180 * 86_400_000);
});

test('accept takes a new sign-in, and refuses other texts', async () => {
  const storage = fakeStorage();
  const { session } = setup(storage, ok({ access_token: 'a2', expires_in: 3600 }));
  for (const text of ['', 'no', '{}', '{"clientId":"cid"}']) expect(session.accept(text)).toBe(false);
  expect(session.signedIn()).toBe(false);
  expect(session.accept(JSON.stringify({ clientId: 'cid', refreshToken: 'r1', accessToken: null, expiresAt: 0, authorizedAt: NOW }))).toBe(true);
  expect(read(storage)).toMatchObject({ clientId: 'cid', refreshToken: 'r1' });
  expect(await session.token()).toBe('a2');
});
