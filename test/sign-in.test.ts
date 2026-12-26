import { execFileSync, spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
// @ts-ignore a plain JavaScript tool
import { REDIRECT, exchange, parseArgs, readCallback, remoteScript, startPkce, storageFile, waitForCode } from '../tools/sign-in.mjs';
import { SESSION_KEY, readSession } from '../src/spotify/session.js';
import { fakeFetch } from './fakes.js';

test('the sign-in page gets the challenge, not the verifier', () => {
  const { url, verifier, state } = startPkce('cid');
  const q = Object.fromEntries(new URL(url).searchParams);
  expect(q).toMatchObject({ client_id: 'cid', response_type: 'code', redirect_uri: REDIRECT, state, code_challenge_method: 'S256' });
  expect(q.code_challenge).toBe(createHash('sha256').update(verifier).digest('base64url'));
  expect(url).not.toContain(verifier);
  expect(verifier.length).toBeGreaterThanOrEqual(43);
});

test('the callback must have our state and a code', () => {
  const at = (q: string) => new URL(REDIRECT + q);
  expect(readCallback(at('?code=c&state=s'), 's')).toBe('c');
  expect(() => readCallback(at('?code=c&state=other'), 's')).toThrow('does not belong');
  expect(() => readCallback(at('?error=access_denied&state=s'), 's')).toThrow('permission');
  expect(() => readCallback(at('?state=s'), 's')).toThrow('refused');
});

test('the local server sends the browser to Spotify and returns the code', async () => {
  let local = '';
  let ready!: () => void;
  const started = new Promise<void>((r) => (ready = r));
  const code = waitForCode({ url: 'https://accounts.invalid/x', state: 's', port: 0, onReady: (u: string) => ((local = u), ready()) });
  await started;
  const first = await fetch(local, { redirect: 'manual' });
  expect([first.status, first.headers.get('location')]).toEqual([302, 'https://accounts.invalid/x']);
  expect((await fetch(local + 'favicon.ico')).status).toBe(404);
  expect((await fetch(local + 'callback?code=abc&state=s')).status).toBe(200);
  expect(await code).toBe('abc');
});

test('the exchange sends the verifier and no secret; an error shows no token', async () => {
  const net = fakeFetch({ status: 200, json: { refresh_token: 'r', access_token: 'a' } }, { status: 400, json: { error: 'invalid_grant' } });
  expect(await exchange({ clientId: 'cid', code: 'c', verifier: 'v', fetch: net.fetch })).toBe('r');
  expect(Object.fromEntries(new URLSearchParams(String(net.calls[0].body)))).toEqual({ grant_type: 'authorization_code', code: 'c', redirect_uri: REDIRECT, client_id: 'cid', code_verifier: 'v' });
  await expect(exchange({ clientId: 'cid', code: 'c', verifier: 'v', fetch: net.fetch })).rejects.toThrow('Spotify did not give the sign-in (400 invalid_grant)');
});

test('the application can read the file of the tool', () => {
  const file = JSON.parse(storageFile({ clientId: 'cid', refreshToken: 'r', now: 5 }));
  expect(readSession(file[SESSION_KEY])).toEqual({ clientId: 'cid', refreshToken: 'r', accessToken: null, expiresAt: 0, authorizedAt: 5 });
});

test('the tablet script writes the whole file with mode 0600, or nothing', () => {
  const home = mkdtempSync(join(tmpdir(), 'tocata-'));
  const run = (bytes: number, input: string) => execFileSync('sh', ['-c', remoteScript(bytes)], { env: { ...process.env, HOME: home }, input });
  const path = join(home, '.maemo-react/tocata/localStorage.json');
  run(5, 'hello');
  expect(readFileSync(path, 'utf8')).toBe('hello');
  expect(statSync(path).mode & 0o777).toBe(0o600);
  expect(statSync(join(home, '.maemo-react/tocata')).mode & 0o777).toBe(0o700);
  expect(() => run(99, 'cut')).toThrow();
  expect(readFileSync(path, 'utf8')).toBe('hello');
});

test.skipIf(process.platform !== 'linux')('the tablet script stops when Tocata runs', async () => {
  const app = spawn('sh', ['-c', 'sleep 20; :', '/opt/x/maemo-react-host', '/opt/x/apps/tocata/app.js']);
  await new Promise((r) => setTimeout(r, 100));
  try {
    expect(() => execFileSync('sh', ['-c', remoteScript(1)], { env: { ...process.env, HOME: '/nonexistent' }, input: 'x' })).toThrow(expect.objectContaining({ status: 10 }));
  } finally {
    app.kill();
  }
});

test('arguments reach ssh only when they are safe', () => {
  expect(parseArgs(['--host', '192.168.0.5'])).toEqual({ host: '192.168.0.5', port: 2222, user: 'user' });
  for (const bad of [[], ['--host', '-oProxyCommand=x'], ['--host', 'a b'], ['--host', 'a', '--port', '0'], ['--host', 'a', '--user', '-x'], ['--nope', '1']]) {
    expect(() => parseArgs(bad)).toThrow();
  }
});
