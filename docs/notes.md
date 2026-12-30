# Notes

The details behind the [README](../README.md).

## Measured on the N810

With `--demo`, on a real N810 at 400 MHz, on 2026-12-26 and 27:

- From start to the first cover: 2.36 and 2.39 s with version 0.2.2, and 3.05 s
  for the first start after the install. An earlier session measured 3.58 to
  3.89 s with 0.2.0, and we do not know the full cause of the difference.
- Peak memory (VmHWM): 9.2 MB after the start (0.2.2), and 12.1 to 12.2 MB after
  several screens (0.2.1). 14.1 MB with 0.3.1, after more steps: several
  searches, three covers and full screen.
- From a tap on a tab to the complete screen: 391 to 949 ms (0.2.0).
- From a tap on Next to the new title: 1,120 to 1,285 ms (0.2.1, 5 taps).

The taps were simulated. The demo adds a network delay of 150 ms to each
request. Not measured yet: the start time of versions after 0.2.2, times with the real Spotify service, a start directly after a
reboot, and taps with a finger.

## Full screen

The full screen button of the N810 (F6) switches full screen on and off, and so
does the menu. The cover on Now playing is then 400 pixels wide instead of 300.
It is the same image file, scaled up, so nothing is downloaded again.

## Where the sign-in is

The browser of the N810 cannot show the sign-in page of today, so the computer
does the OAuth flow with PKCE, and then gives the refresh token to the tablet.
The token is not printed and not saved on the computer. There are two ways:

- **With a code.** The command shows 22 letters: its address in your network, a
  random secret of 58 bits and a check letter. Tocata connects to that address with TLS
  1.2 (ECDHE-PSK-CHACHA20-POLY1305). The secret takes the place of a
  certificate: a computer that does not know it cannot read the token or
  imitate one of the two sides. The code works once, for 10 minutes, and ends
  after 5 wrong tries. Do not show it to others while the command waits: a
  person on your network who types it first gets the control of your Spotify
  player. The command listens
  on port 8001 only during that time.
- **With SSH**, on the standard input: `node tools/sign-in.mjs --host <tablet
  address>`, with Tocata closed. This needs `n810-modern-ssh` and your key on
  the tablet.

On the tablet the token is in
`/home/user/.maemo-react/tocata/localStorage.json` with mode 0600. The file is
not encrypted. **Spotify account > Disconnect Spotify** deletes it.

The sign-in command asks for the client ID of your Spotify app. There is no
client secret. Add your account to the users of the app in the dashboard.
Spotify ends each sign-in after 180 days; then run the command again.

Do not commit your client ID or a token.

## Develop

The build needs maemo-react with runtime 0.11.1 or later in `../maemo-react`. Then
`npm install`, and `npm run deploy -- --host <tablet address>` to install your
build on the tablet. With maemo-react as it is now, your build needs runtime
0.12.0 on the tablet.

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
the style language of GTK 2. `src/demo.ts` imitates the Web API for
`--demo`.

The Web API cannot push changes, so Tocata asks every 10 seconds while music
plays, every 30 seconds when it does not, and never while another window is on
top. After HTTP 429 it waits as long as Spotify asks.

## Play song and Artist mix

**Play song** puts the song in the queue and skips to it, so your playlist goes
on after it. If you have other songs in the queue, it waits behind them. When
nothing plays, it plays only this song. **Artist mix** replaces what plays: the
song, and then up to 20 more of its artist, from the search. It is not Spotify's radio: the Web API has
no radio, and [new apps cannot get recommendations](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api).
Both switch off repeat on the device when it would play one song again and
again. What plays after the last song is a setting of Spotify: Autoplay.

## The Spotify logo

The logo is a trademark of Spotify AB. It is here because Spotify's design
rules ask for it beside its content. The other icons are our own drawings.
