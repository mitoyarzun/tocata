# Tocata

**A Spotify remote for the Nokia N810, a Linux tablet from 2007, written in React 19.**

<!-- The video goes here, in place of the picture. -->
![Tocata on a Nokia N810](docs/n810/n810-now.png)

<sub>Screenshot from a real N810, in demo mode: the music and the cover are invented.</sub>

**[Open Tocata in your browser](https://n810.72.cl/?app=tocata)**, on an emulated
N810 with invented music. Nothing to install (28 MB).

- **No browser.** React runs in QuickJS and draws native GTK 2 widgets, through
  [maemo-react](https://github.com/mitoyarzun/maemo-react).
- **No relay server.** The tablet calls the Spotify Web API itself, over HTTPS.
  The N810's own TLS is too old for that, so
  [n810-modern](https://github.com/mitoyarzun/n810-modern) brings OpenSSL 3.5
  and curl.
- **Small.** On a 400 MHz ARM with 128 MB of RAM, it starts in about 3
  seconds and uses roughly 10 to 15 MB of memory ([how we measured](docs/notes.md#measured-on-the-n810)).

It is a remote: the music plays on your phone, computer or speaker, not on the
N810. It works on a real N810 with a real Spotify account.

## Try it

You need Spotify Premium, and Node 22 on your computer.

1. On the N810, [add the address](https://github.com/mitoyarzun/n810-modern#install)
   `http://maemo.72.cl` to the Application manager. Install `tocata`.
2. In the [Spotify dashboard](https://developer.spotify.com/dashboard), make a
   Web API app with the redirect address `http://127.0.0.1:8000/callback`.
3. On your computer, on the same Wi-Fi as the tablet, in a copy of this
   repository:

```sh
node tools/sign-in.mjs
```

4. Sign in with your browser. Then type the code from the terminal in Tocata.

Sign-in, development and measurements: [docs/notes.md](docs/notes.md).

Built with help from AI models, mainly Claude Opus.

Not affiliated with Spotify or Nokia.

MIT licensed. The Spotify logo is a trademark of Spotify and is not covered by
this license.
