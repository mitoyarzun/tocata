# Instructions for agents: Tocata

A Spotify remote for the Nokia N810. Your user probably wants one of these:

- **Tocata on their N810:** [Set it up](#set-it-up). There is nothing to build.
- **A look at it, or a change, without a tablet:** [Run it on a computer](#run-it-on-a-computer).

## Rules

- Never ask for the Spotify client ID or a token in the chat, and never put
  them in a file, a log, a screenshot or git. Your user types the client ID in
  their own terminal.
- On the tablet, do not print `localStorage.json`: it holds the sign-in.
- Use `--demo` for every screenshot. It has invented music and no account.
- Do not flash the tablet or change its kernel. Tocata needs the n810-modern
  packages, but not its kernel.

## Set it up

Before you start, check with your user: an N810 with Maemo 4.1 (Diablo) on
Wi-Fi, a computer on the same network with `ssh` and Node.js 22, Spotify
Premium, and a phone, computer or speaker that plays the music. Give your user
one step at a time.

**1. Your user, on the tablet: modernize it, then install Tocata.** A stock N810
cannot connect to Spotify: its OpenSSL from 2007 stops at TLS 1.0, and its
certificates are old. [n810-modern](https://github.com/mitoyarzun/n810-modern)
adds current versions beside the old ones and replaces nothing. Tocata does not
work without it.

- Check the date and time of the tablet. With a wrong date, HTTPS fails.
- In the Application manager, open Tools > Application catalogue, tap New, type
  a name and the web address `http://maemo.72.cl`, and leave the other fields.
- From Browse installable applications, install `n810-modern-ssh`. It brings
  `n810-modern-tls`: OpenSSL 3.5, curl and current certificates.
- Then install Tocata. It brings the maemo-react runtime.

The new kernel of n810-modern is not necessary. Do not flash it for Tocata.

**2. You and your user: SSH access.** Do the steps under "Then get SSH access"
in the [n810-modern instructions](https://github.com/mitoyarzun/n810-modern/blob/main/AGENTS.md#install-on-a-tablet).
Your user types four lines on the tablet; you do the rest. Skip this step if
this command already works:

```sh
ssh -o BatchMode=yes -p 22 user@<tablet> true
```

If port 22 refuses, try 2222.

**3. Your user, in a browser: make a Spotify app.** In the
[Spotify dashboard](https://developer.spotify.com/dashboard), select Create app:

- Name and description: anything, but not a name that looks like Spotify's.
- Redirect URI: `http://127.0.0.1:8000/callback`, exactly.
- If it asks which API: Web API.

Then add their own Spotify account to the users of the app. They copy the
client ID, not the client secret, and keep it for step 4.

**4. Your user, in their own terminal: sign in.** You cannot run this for them,
because it asks for the client ID on a hidden prompt. Close Tocata on the
tablet first, with the X. Then, in a copy of this repository, without
`npm install`:

```sh
node tools/sign-in.mjs --host <tablet>
```

A browser opens and your user approves. The browser must be on the same
computer as the command. It ends with "The tablet is signed in for 180 days".

**5. Check.** Your user starts music on another device and opens Tocata from
the Extras menu. It should show the track. After 180 days, do
step 4 again.

| Problem | Do this |
| --- | --- |
| "Nothing answers at ..." | The tablet sleeps or is not on Wi-Fi, the address is wrong, or `n810-modern-ssh` is not installed |
| "The tablet did not accept the SSH connection" | The line above it has the reason. "Permission denied": the SSH key is not on the tablet, so do step 2 |
| "Tocata is open on the tablet" | Close it with the X. The button beside the X only hides it |
| "Port 8000 is in use" | Stop the program that uses it. The redirect address needs this port |
| "Spotify did not give the sign-in" | Check the redirect URI and the client ID in the dashboard |
| Certificate or HTTPS errors on the tablet | Check that `n810-modern-tls` is installed, and the date of the tablet. An empty backup battery sets it to 1970 |
| Tocata shows no device | Open Spotify on another device and play something |

## Run it on a computer

You need Node.js 22 and Docker. Tocata uses maemo-react from `../maemo-react`:

```sh
git clone https://github.com/mitoyarzun/maemo-react ../maemo-react
(cd ../maemo-react && npm ci && npm run build:prelude && npm run build:cli)
npm ci
npm test && npm run typecheck && npm run build
../maemo-react/devhost/preview.sh . /tmp/tocata.png --demo --view=queue
```

The last command saves a screenshot; look at it. `--view` is `search`, `queue`,
`devices`, `account` or `signed-out`. Without it, you see Now playing. To
install your own build on the tablet, see "Install on a tablet" in the
AGENTS.md of maemo-react.

`src/spotify` has the logic, without React or GTK. `src/ui` has the screens.
`src/demo.ts` imitates the Web API. Keep it small: no playlist editing, no
lyrics, no accounts for other people. More: [docs/notes.md](docs/notes.md).
