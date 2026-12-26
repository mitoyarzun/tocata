#!/usr/bin/env node
// Send a generated test sound to one tocata-receiver.
//
//   node audio/send-test.mjs [--minutes 10] [--port 5810] [--listen <address>]
//
// The sound is made here, so it has no owner and no Spotify content: a quiet
// chord that changes slowly, and a short click each 10 seconds to measure the
// delay. A gap in this steady chord is easy to hear and to find in a recording.
import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';

export const RATE = 44100;
const CHORDS = [[220, 277.18, 329.63], [196, 246.94, 293.66], [174.61, 220, 261.63], [196, 246.94, 329.63]];
const CHORD_S = 5;
const CLICK_S = 10;

/** Frames `from` to `from + count` as 16-bit little-endian stereo. */
export function testSound(from, count) {
  const out = Buffer.alloc(count * 4);
  for (let i = 0; i < count; i++) {
    const frame = from + i;
    const t = frame / RATE;
    const inChord = t % CHORD_S;
    const chord = CHORDS[Math.floor(t / CHORD_S) % CHORDS.length];
    // 50 ms fades, so a change of chord makes no click of its own.
    const gain = 0.08 * Math.min(1, inChord / 0.05, (CHORD_S - inChord) / 0.05);
    let v = 0;
    for (const f of chord) v += Math.sin(2 * Math.PI * f * t);
    v *= gain;
    if (frame % (CLICK_S * RATE) < 44) v = 0.6;
    const sample = Math.round(v * 32767);
    out.writeInt16LE(sample, i * 4);
    out.writeInt16LE(sample, i * 4 + 2);
  }
  return out;
}

export function serve({ seconds, port, address, onDone = () => {} }) {
  const total = Math.round(seconds * RATE);
  const server = createServer((socket) => {
    server.close(); // one tablet, one listener
    let sent = 0;
    const more = () => {
      while (sent < total) {
        const count = Math.min(4410, total - sent);
        const ok = socket.write(testSound(sent, count));
        sent += count;
        if (!ok) return; // the receiver sets the speed
      }
      socket.end();
    };
    socket.on('drain', more);
    socket.on('error', (e) => onDone(e));
    socket.on('close', () => onDone(null, sent / RATE));
    more();
  });
  server.listen(port, address);
  return server;
}

function option(name, fallback) {
  const i = process.argv.indexOf('--' + name);
  return i > 0 ? process.argv[i + 1] : fallback;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const minutes = Number(option('minutes', 10));
  const port = Number(option('port', 5810));
  const server = serve({
    seconds: minutes * 60,
    port,
    address: option('listen', '0.0.0.0'),
    onDone: (error, seconds) => console.log(error ? 'stopped: ' + error.message : `sent ${seconds.toFixed(1)} s of sound`),
  });
  server.on('listening', () => console.log(`Waiting on port ${port}. On the tablet: tocata-receiver <address of this computer> ${port}`));
}
