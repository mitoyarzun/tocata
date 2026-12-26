# Tocata

**A Spotify remote for the Nokia N810, a Linux tablet from 2007, written in React 19.**

<!-- The video goes here, in place of the picture. -->
![Tocata on a Nokia N810](docs/n810/n810-now.png)

<sub>Screenshot from a real N810, in demo mode: the music and the cover are invented.</sub>

- **No browser.** React runs in QuickJS and draws native GTK 2 widgets, through
  [maemo-react](https://github.com/mitoyarzun/maemo-react).
- **No relay server.** The tablet calls the Spotify Web API itself, over HTTPS.
  The N810's own TLS is too old for that, so
  [n810-modern](https://github.com/mitoyarzun/n810-modern) brings OpenSSL 3.5
  and curl.
- **Small.** On a 400 MHz ARM with 128 MB of RAM, it starts in about 2.4 s and
  peaks at 9 to 12 MB ([how we measured](docs/notes.md#measured-on-the-n810)).

It is a remote: the music plays on your phone, computer or speaker, not on the
N810. It works on a real N810 with a real Spotify account.

## Try it

On the tablet you need `n810-modern-tls` and `n810-modern-ssh`, then the
maemo-react runtime 0.10.0. On your computer: Node 22 and maemo-react in
`../maemo-react`. You also need Spotify Premium. In the [Spotify dashboard](https://developer.spotify.com/dashboard),
make a Web API app with the redirect address `http://127.0.0.1:8000/callback`.

```sh
npm install
npm run deploy -- --host <tablet address>
npm run sign-in -- --host <tablet address>   # with Tocata closed on the tablet
```

Sign-in, development and measurements: [docs/notes.md](docs/notes.md).

Not affiliated with Spotify or Nokia.

MIT licensed. The Spotify logo is a trademark of Spotify and is not covered by
this license.
