import { connect } from 'node:tls';
import { expect, test } from 'vitest';
// @ts-ignore a plain JavaScript tool
import { makeCode, serveSession } from '../tools/sign-in.mjs';
import { LETTERS, PAIR_PORT, createPair, readCode } from '../src/spotify/pair.js';

test('Tocata reads the code of the tool, also with spaces and capitals', () => {
  for (const address of ['192.168.1.20', '10.0.0.1', '255.255.255.255', '0.0.0.0']) {
    const { code, secret } = makeCode(address);
    expect(code).toMatch(/^[a-hjkmnp-z]{22}$/);
    expect(readCode(` ${code.match(/.{1,4}/g).join(' ').toUpperCase()} `)).toEqual({ host: address, secret });
  }
  expect(makeCode('10.0.0.1').secret).not.toBe(makeCode('10.0.0.1').secret);
});

test('a wrong letter, two swapped letters and other texts are not a code', () => {
  const { code } = makeCode('192.168.1.20') as { code: string };
  for (let i = 0; i < code.length; i++) {
    for (const c of LETTERS) if (c !== code[i]) expect(readCode(code.slice(0, i) + c + code.slice(i + 1))).toBeNull();
    if (i > 0 && code[i] !== code[i - 1]) expect(readCode(code.slice(0, i - 1) + code[i] + code[i - 1] + code.slice(i + 1))).toBeNull();
  }
  for (const text of ['', 'hello', code + 'a', code.slice(1), 'l' + code.slice(1), 'z'.repeat(22)]) expect(readCode(text)).toBeNull();
});

test('the tablet gets the text; each failure has its own message', async () => {
  const code = makeCode('192.168.1.20');
  const answer = (...events: any[]) => {
    const calls: any[] = [];
    const pair = createPair(((opts: any, on: any) => (calls.push(opts), events.forEach(on), 1)) as any);
    return { calls, result: pair(code.code) };
  };
  const chunk = (s: string) => ({ type: 'data', chunk: new TextEncoder().encode(s).buffer });
  const ok = answer({ type: 'headers', status: 200 }, chunk('{"a"'), chunk(':1}'), { type: 'end' });
  expect(await ok.result).toBe('{"a":1}');
  expect(ok.calls).toEqual([{ url: `https://192.168.1.20:${PAIR_PORT}/session`, psk: code.secret, timeoutMs: 20_000 }]);
  await expect(answer({ type: 'headers', status: 404 }, { type: 'end' }).result).rejects.toThrow('did not send');
  await expect(answer({ type: 'error', code: 35, message: '' }).result).rejects.toThrow('did not accept the code');
  await expect(answer({ type: 'error', code: 7, message: '' }).result).rejects.toThrow('does not answer');
  await expect(createPair((() => 0) as any)('nonsense')).rejects.toThrow('not the code');
});

const SECRET = 'abcdefghjkmnp';
function serve(options = {}) {
  let port!: (p: number) => void;
  const ready = new Promise<number>((r) => (port = r));
  const done = serveSession({ address: '127.0.0.1', secret: SECRET, text: 'SESSION', port: 0, onReady: port, ...options }) as Promise<void>;
  done.catch(() => {});
  return { ready, done };
}
/** One request, as an independent client: the TLS of Node. */
const ask = (port: number, psk: string | null, options = {}) =>
  new Promise<string>((resolve) => {
    let text = '';
    const socket = connect(
      { host: '127.0.0.1', port, ciphers: psk === null ? undefined : 'PSK', rejectUnauthorized: false, checkServerIdentity: () => undefined, ...(psk === null ? {} : { pskCallback: () => ({ psk: Buffer.from(psk), identity: 'maemo-react' }) }), ...options } as any,
      () => socket.write('GET /session HTTP/1.1\r\nHost: x\r\n\r\n'),
    );
    socket.on('data', (d) => (text += d));
    socket.on('error', () => resolve('refused'));
    socket.on('close', () => resolve(text || 'refused'));
  });

test('the tool gives the session once, and only to the right secret', async () => {
  const { ready, done } = serve();
  const port = await ready;
  expect(await ask(port, 'abcdefghjkmnq')).toBe('refused');
  expect(await ask(port, null)).toBe('refused');
  const text = await ask(port, SECRET);
  expect(text).toContain('200 OK');
  expect(text).toContain('SESSION');
  await done;
  expect(await ask(port, SECRET)).toBe('refused');
});

test('five wrong secrets, or too much time, end the code', async () => {
  const wrong = serve();
  const port = await wrong.ready;
  for (let i = 0; i < 5; i++) expect(await ask(port, 'wrong secret ' + i)).toBe('refused');
  await expect(wrong.done).rejects.toThrow('Too many wrong codes');
  expect(await ask(port, SECRET)).toBe('refused');
  const slow = serve({ waitMs: 50 });
  await expect(slow.done).rejects.toThrow('in time');
});
