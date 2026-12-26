# Tocata

A music remote for the Nokia N810, a Linux tablet from 2007. It controls the
Spotify devices of your home: album art, play, pause, skip, volume, search and
queue. The screens are React 19 components that become native GTK widgets,
through [maemo-react](https://github.com/mitoyarzun/maemo-react).

![Now playing, with invented music](docs/now-playing-demo.png)

![Search, with invented music](docs/search-demo.png)

The pictures show `--demo` in the desktop host: the music, the devices and the
cover are invented.

- The music plays on your other devices. In this version no sound comes from
  the N810.
- The tablet talks to the Spotify Web API directly, without a relay server.
- Playback control needs Spotify Premium.
- Tocata is not affiliated with Spotify or Nokia. The Spotify logo is a
  trademark of Spotify AB. It is here because Spotify's design rules ask for
  it beside its content.

## Set up

You need Node 22, a checkout of maemo-react in `../maemo-react`, and
`maemo-react-runtime` 0.6.0 on the tablet.

1. In the [Spotify dashboard](https://developer.spotify.com/dashboard), make
   an app with the Web API and the redirect address
   `http://127.0.0.1:8000/callback`. Add your account to its users.
2. Install Tocata on the tablet:

   ```sh
   npm install
   npm run deploy -- --host <tablet address>
   ```

3. Close Tocata on the tablet, and sign in from your computer:

   ```sh
   npm run sign-in -- --host <tablet address>
   ```

   It asks for the client ID of your app. There is no client secret.

Spotify ends each sign-in after 180 days. Then run step 3 again.

## Measured on the N810

Version 0.2.0 with `--demo`, on a real N810 on 2026-12-26:

- From start to the first cover: 3.58, 3.84 and 3.89 s.
- Peak memory: 9,156 kB (VmHWM, the same in 3 runs).
- From a tap on a tab to the complete screen: 391 to 949 ms. The taps were
  simulated, and Devices and Queue include the 150 ms network delay of the demo.

Not measured yet: the real Spotify service, and taps with a finger.

## Where the sign-in is

The browser of the N810 cannot show the sign-in page of today, so the computer
does the OAuth flow with PKCE. It sends the refresh token to the tablet
through SSH, on the standard input. The token is not printed and not saved on
the computer. On the tablet it is in
`/home/user/.maemo-react/tocata/localStorage.json` with mode 0600. The file is
not encrypted. **Spotify account > Disconnect Spotify** deletes it.

Do not commit your client ID or a token.

## Develop

```sh
npm test            # the logic, with invented data and a fake clock
npm run typecheck
npm run build
<maemo-react>/runtime/build/desktop/bin/maemo-react-host dist/app.js --demo
```

`--demo --view=search` starts at another screen: `search`, `queue`, `devices`,
`account` or `signed-out`.

`src/spotify` has the logic without React or GTK: the session, the API client,
the store and the parsers. `src/ui` has the screens; `theme.ts` is the look, in
the style language of GTK 2. `src/demo.ts` imitates
the Web API for `--demo`.

The Web API cannot push changes, so Tocata asks every 10 seconds while music
plays, every 30 seconds when it does not, and never while another window is on
top. After HTTP 429 it waits as long as Spotify asks.
