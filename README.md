# Tocata

**A Spotify remote for the Nokia N810, a Linux tablet from 2007, written in React 19.**

<!-- The video goes here, in place of the picture. -->
![Tocata on a Nokia N810](docs/n810/n810-now.png)

<sub>Screenshot from a real N810, in demo mode: the music and the cover are invented.</sub>

- **No browser.** React runs in QuickJS and draws native GTK 2 widgets, through
  [maemo-react](https://github.com/mitoyarzun/maemo-react).
- **No relay server.** The tablet calls the Spotify Web API itself, over HTTPS.
- **Small.** On a 400 MHz ARM with 128 MB of RAM, it starts in about 2.4 s and
  peaks at 9 to 12 MB ([how we measured](docs/notes.md#measured-on-the-n810)).

It is a remote: the music plays on your phone, computer or speaker, not on the
N810. So far it has run only with demo data on the tablet.

## Try it

You need Node 22, Spotify Premium, maemo-react in `../maemo-react`, and its
runtime 0.8.0 on the tablet. In the [Spotify dashboard](https://developer.spotify.com/dashboard),
make a Web API app with the redirect address `http://127.0.0.1:8000/callback`.

```sh
npm install
npm run deploy -- --host <tablet address>
npm run sign-in -- --host <tablet address>   # with Tocata closed on the tablet
```

Sign-in, development and measurements: [docs/notes.md](docs/notes.md).

Not affiliated with Spotify or Nokia.
