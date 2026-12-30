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
Wi-Fi, a computer on the same network with Node.js 22, Spotify Premium, and a phone, computer or speaker that plays the music. Give your user
one step at a time.

**1. Your user, on the tablet: modernize it, then install Tocata.** A stock N810
cannot connect to Spotify: its OpenSSL from 2007 stops at TLS 1.0, and its
certificates are old. [n810-modern](https://github.com/mitoyarzun/n810-modern)
adds current versions beside the old ones and replaces nothing. Tocata does not
work without it.

- Check the date and time of the tablet. With a wrong date, HTTPS fails.
- In the Application manager, open Tools > Application catalogue, tap New, type
  a name and the web address `http://maemo.72.cl`, and leave the other fields.
- From Browse installable applications, install Tocata. It brings the
  maemo-react runtime and `n810-modern-tls`: OpenSSL 3.5, curl and current
  certificates. The list does not show these two.

The new kernel of n810-modern is not necessary. Do not flash it for Tocata.

**2. Your user, in a browser: make a Spotify app.** In the
[Spotify dashboard](https://developer.spotify.com/dashboard), select Create app:

- Name and description: anything, but not a name that looks like Spotify's.
- Redirect URI: `http://127.0.0.1:8000/callback`, exactly.
- If it asks which API: Web API.

Then add their own Spotify account to the users of the app. They copy the
client ID, not the client secret, and keep it for step 3.

**3. Your user, in their own terminal and on the tablet: sign in.** You cannot
run this for them, because it asks for the client ID on a hidden prompt, and
the code that it shows gives access to their account. In a copy of this
repository, without `npm install`:

```sh
node tools/sign-in.mjs
```

A browser opens and your user approves. The browser must be on the same
computer as the command. Then the command shows a code of 22 letters. Your user
opens Tocata from the Extras menu, types the code and taps Connect. The command
ends with "The tablet is signed in for 180 days".

**4. Check.** Your user starts music on another device. Tocata should show the
track. After 180 days, do step 3 again.

| Problem | Do this |
| --- | --- |
| Tocata: "The computer does not answer" | The command must still run, and both must be on the same Wi-Fi. Let the firewall accept connections to Node on port 8001. With a VPN or several networks, give the address: `--address <address of the computer>` |
| Tocata: "The computer did not accept the code" | Use the code of the last run. After 5 wrong tries, run the command again |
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
