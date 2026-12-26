import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
// @ts-ignore a plain JavaScript tool
import { RATE, serve, testSound } from '../audio/send-test.mjs';

test('the test sound is the same in one piece and in parts, and never loud', () => {
  const whole = testSound(0, RATE);
  expect(Buffer.concat([testSound(0, 1000), testSound(1000, RATE - 1000)]).equals(whole)).toBe(true);
  let peak = 0;
  for (let i = 44 * 4; i < whole.length; i += 2) peak = Math.max(peak, Math.abs(whole.readInt16LE(i)));
  expect(peak).toBeLessThan(0.25 * 32767);
});

// The receiver is C for Linux. --null plays nothing, so this needs no sound card.
const hasCompiler = process.platform === 'linux' && spawnSync('gcc', ['--version']).status === 0;
describe.skipIf(!hasCompiler)('tocata-receiver', () => {
  const bin = join(mkdtempSync(join(tmpdir(), 'tocata-')), 'receiver');
  if (hasCompiler) execFileSync('gcc', ['-Wall', '-Wextra', '-Werror', '-O2', '-o', bin, 'audio/receiver.c']);

  const listen = (port: Promise<number>) =>
    port.then(
      (p) =>
        new Promise<{ code: number | null; err: string }>((done) => {
          const child = spawn(bin, ['127.0.0.1', String(p), '--null'], { stdio: ['ignore', 'ignore', 'pipe'] });
          let err = '';
          child.stderr.on('data', (d) => (err += d));
          child.on('close', (code) => done({ code, err }));
        }),
    );
  const portOf = (server: any) => new Promise<number>((r) => server.on('listening', () => r(server.address().port)));

  test('plays all of a steady stream without a dropout', async () => {
    const r = await listen(portOf(serve({ seconds: 2.5, port: 0, address: '127.0.0.1' })));
    expect(r).toMatchObject({ code: 0, err: expect.stringContaining('received 2.5 s of sound, played 2.5 s') });
  }, 10_000);

  test('counts a dropout when the sender stops for longer than the buffer', async () => {
    const second = Buffer.alloc(RATE * 4);
    const server = createServer((s) => {
      s.write(Buffer.concat([second, second]));
      setTimeout(() => s.end(second), 2500);
    }).listen(0, '127.0.0.1');
    const r = await listen(portOf(server));
    server.close();
    expect(r).toMatchObject({ code: 3, err: expect.stringContaining('1 dropouts') });
  }, 10_000);
});
