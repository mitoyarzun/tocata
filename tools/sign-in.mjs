#!/usr/bin/env node
// Sign in to Spotify on this computer, and give the sign-in to the tablet.
//
//   npm run sign-in -- --host <tablet address> [--port <SSH port>] [--user user]
//
// The browser of the tablet is from 2007, so the sign-in happens here: OAuth
// with PKCE, without a client secret. The refresh token goes to the tablet
// through the standard input of ssh. It is never printed, never on a command
// line and never in a file on this computer.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { pathToFileURL } from 'node:url';

export const PORT = 8000;
export const REDIRECT = `http://127.0.0.1:${PORT}/callback`;
export const SCOPES = 'user-read-playback-state user-modify-playback-state user-read-currently-playing';
const AUTHORIZE_URL = 'https://accounts.spotify.com/authorize';
const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const WAIT_MS = 5 * 60_000;

/** The address of the sign-in page, and the two secrets that prove that the answer is ours. */
export function startPkce(clientId) {
  const verifier = randomBytes(48).toString('base64url');
  const state = randomBytes(16).toString('base64url');
  const url = new URL(AUTHORIZE_URL);
  url.search = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    redirect_uri: REDIRECT,
    scope: SCOPES,
    state,
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  }).toString();
  return { url: url.href, verifier, state };
}

/** The code from the callback address. Throws when it is not the answer to our request. */
export function readCallback(url, state) {
  if (url.searchParams.get('state') !== state) throw new Error('The answer does not belong to this sign-in. Run the command again.');
  const error = url.searchParams.get('error');
  if (error === 'access_denied') throw new Error('You did not give permission in the browser.');
  const code = url.searchParams.get('code');
  if (error || !code) throw new Error('Spotify refused the sign-in.');
  return code;
}

/**
 * Wait for the browser. "/" sends it to the sign-in page, so the terminal
 * shows only a local address and not the client ID.
 */
export function waitForCode({ url, state, port = PORT, onReady }) {
  return new Promise((resolve, reject) => {
    const finish = (fn, value) => {
      clearTimeout(timer);
      server.close();
      server.closeAllConnections();
      fn(value);
    };
    const server = createServer((req, res) => {
      const at = new URL(req.url, 'http://127.0.0.1');
      if (at.pathname === '/') {
        res.writeHead(302, { Location: url, 'Cache-Control': 'no-store' }).end();
        return;
      }
      if (at.pathname !== '/callback') {
        res.writeHead(404).end();
        return;
      }
      let code;
      let error;
      try {
        code = readCallback(at, state);
      } catch (e) {
        error = e;
      }
      res.writeHead(error ? 400 : 200, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', Connection: 'close' });
      res.end(error ? error.message : 'Done. Close this page and go back to the terminal.', () => (error ? finish(reject, error) : finish(resolve, code)));
    });
    const timer = setTimeout(() => finish(reject, new Error('No answer from the browser in 5 minutes. Run the command again.')), WAIT_MS);
    server.on('error', (e) => finish(reject, e.code === 'EADDRINUSE' ? new Error(`Port ${port} is in use. Close the program that uses it, then run the command again.`) : e));
    // Only this computer can connect.
    server.listen(port, '127.0.0.1', () => onReady(`http://127.0.0.1:${server.address().port}/`));
  });
}

/** Exchange the code for the refresh token. Errors show the reason of Spotify, never a token. */
export async function exchange({ clientId, code, verifier, fetch = globalThis.fetch }) {
  const r = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: REDIRECT, client_id: clientId, code_verifier: verifier }),
  });
  const body = await r.json().catch(() => ({}));
  if (!r.ok || typeof body.refresh_token !== 'string') throw new Error(`Spotify did not give the sign-in (${r.status} ${body.error ?? ''})`.trim());
  return body.refresh_token;
}

/** The text of localStorage.json: an object of strings. The tablet gets its own access token at its first start. */
export function storageFile({ clientId, refreshToken, now = Date.now() }) {
  return JSON.stringify({ 'spotify.session': JSON.stringify({ clientId, refreshToken, accessToken: null, expiresAt: 0, authorizedAt: now }) });
}

/**
 * The shell script for the tablet (busybox sh). It holds no secret: the file
 * comes on the standard input. A running Tocata would write its old state over
 * the file, so the script stops when it finds one. The [t] keeps grep from
 * finding this script itself.
 */
export function remoteScript(bytes) {
  return [
    'for f in /proc/[0-9]*/cmdline; do',
    "  if cat $f 2>/dev/null | tr '\\0' ' ' | grep -q 'maemo-react-host.*/[t]ocata/app.js'; then exit 10; fi",
    'done',
    'umask 077',
    'd=$HOME/.maemo-react/tocata',
    'mkdir -p $d && chmod 700 $d && cat > $d/new.tmp || exit 11',
    `if [ $(wc -c < $d/new.tmp) -ne ${bytes} ]; then rm -f $d/new.tmp; exit 11; fi`,
    'chmod 600 $d/new.tmp && mv $d/new.tmp $d/localStorage.json || exit 11',
  ].join('\n');
}

const FAILURES = {
  10: 'Tocata is open on the tablet. Close it, then run the command again.',
  11: 'The tablet could not write the file.',
  255: 'The tablet did not accept the SSH connection. The reason is in the line above. For "Permission denied", put your SSH key on the tablet first.',
};

/** n810-modern-ssh uses port 2222 when the SSH server of Diablo has port 22, and port 22 on a fresh tablet. */
const PORTS = [2222, 22];

const answers = (host, port, ms) =>
  new Promise((resolve) => {
    const socket = connect({ host, port });
    const end = (ok) => {
      clearTimeout(timer);
      socket.destroy();
      resolve(ok);
    };
    const timer = setTimeout(() => end(false), ms);
    socket.on('connect', () => end(true));
    socket.on('error', () => end(false));
  });

/** The first port that answers. The tablet can sleep, so give it some seconds. */
export async function findPort(host, ports = PORTS, ms = 8000) {
  const open = await Promise.all(ports.map((port) => answers(host, port, ms)));
  const port = ports.find((_, i) => open[i]);
  if (port === undefined) throw new Error(`Nothing answers at ${host}, port ${ports.join(' or ')}. Check that the tablet is awake and on Wi-Fi, that the address is right, and that n810-modern-ssh is installed.`);
  return port;
}

function ssh(target, script, input) {
  return new Promise((resolve, reject) => {
    // accept-new: BatchMode cannot ask about a tablet that this computer does not know. A changed key is still refused.
    const child = spawn('ssh', ['-p', String(target.port), '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=15', '-o', 'StrictHostKeyChecking=accept-new', '--', `${target.user}@${target.host}`, script], {
      stdio: ['pipe', 'inherit', 'inherit'],
    });
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(FAILURES[code] ?? `ssh stopped with ${code}`))));
    child.stdin.on('error', () => {}); // the script can stop before it reads
    child.stdin.end(input);
  });
}

export function parseArgs(argv) {
  const target = { host: '', port: '', user: 'user' };
  for (let i = 0; i < argv.length; i += 2) {
    const name = argv[i].replace(/^--/, '');
    const value = argv[i + 1];
    if (!argv[i].startsWith('--') || !(name in target) || value === undefined) throw new Error('usage: npm run sign-in -- --host <tablet address> [--port <SSH port>] [--user user]');
    target[name] = value;
  }
  // Without a port, the tool looks for it.
  target.port = target.port === '' ? null : Number(target.port);
  if (!/^[A-Za-z0-9.:]+$/.test(target.host)) throw new Error('Give the address of the tablet: npm run sign-in -- --host <tablet address>');
  if (!/^[A-Za-z0-9._][A-Za-z0-9._-]*$/.test(target.user)) throw new Error('The user name is not valid');
  if (target.port !== null && (!Number.isInteger(target.port) || target.port < 1 || target.port > 65535)) throw new Error('The port is not valid');
  return target;
}

/** Ask for the client ID. The terminal does not show it, so it is not in a recording of the screen. */
function askHidden(question) {
  const output = new Writable({ write: (_chunk, _encoding, done) => done() });
  const rl = createInterface({ input: process.stdin, output, terminal: true });
  process.stdout.write(question);
  return new Promise((resolve, reject) => {
    rl.on('SIGINT', () => {
      rl.close();
      process.stdout.write('\n');
      reject(new Error('Stopped.'));
    });
    rl.question('', (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer.trim());
    });
  });
}

function openBrowser(url) {
  const child = spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { stdio: 'ignore' });
  child.on('error', () => {}); // the address is also in the terminal
}

async function main() {
  const target = parseArgs(process.argv.slice(2));
  // Check the tablet first, so a sign-in is not lost at the last step.
  console.log(`Looking for the tablet at ${target.host}...`);
  target.port = await findPort(target.host, target.port === null ? PORTS : [target.port]);
  await ssh(target, remoteScript(0).split('\n').slice(0, 3).join('\n'), '');
  const clientId = await askHidden('Client ID of your Spotify app (the text stays hidden): ');
  if (!/^[0-9a-f]{32}$/i.test(clientId)) throw new Error('A client ID has 32 characters: 0-9 and a-f. Copy it from developer.spotify.com/dashboard.');
  const { url, verifier, state } = startPkce(clientId);
  const code = await waitForCode({
    url,
    state,
    onReady: (local) => {
      console.log(`Sign in with your browser. If it does not open, go to ${local}`);
      openBrowser(local);
    },
  });
  const refreshToken = await exchange({ clientId, code, verifier });
  const text = storageFile({ clientId, refreshToken });
  await ssh(target, remoteScript(Buffer.byteLength(text)), text);
  console.log('The tablet is signed in for 180 days. Open Tocata on the N810.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error('sign-in: ' + e.message);
    process.exitCode = 1;
  });
}
