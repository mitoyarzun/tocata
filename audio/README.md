# Sound test

This is the first step to play sound on the N810: does a steady stream over
Wi-Fi play for 10 minutes without a gap? It uses a generated sound and nothing
from Spotify. **It has not played sound on the tablet yet.** With `--null`, so
without sound, it ran on an N810 for 3 minutes, two times, with no dropout.

- `send-test.mjs` runs on a computer. It makes a quiet chord and sends it as
  16-bit, 44.1 kHz stereo over TCP (1.41 Mbit/s).
- `receiver.c` runs on the tablet. It keeps 2 seconds in memory and gives the
  sound to esd, the sound server of Maemo 4.1. Each second it prints the
  buffer, the dropouts, the CPU load and clock, and the memory.

```sh
# computer
node audio/send-test.mjs --minutes 10
# tablet; a CSV file with one line per second
./tocata-receiver <address of the computer> 5810 > sound-test.csv
```

The program ends with 0 when there was no dropout, and with 3 when there was
one. `--null` reads the stream at the right speed without sound: it measures
the network and the CPU load alone.

"Dropouts" counts an empty buffer in the receiver. A gap after that point, in
esd or in the sound chip, does not count, so also listen, or record the tablet
and look for gaps.

The tablet sets the speed: when the buffer is full, the receiver stops
reading, and TCP slows the sender. A live source cannot be slowed. It needs a
small speed correction, which is not written yet.

Build for the tablet in the maemo-react container, after `tools/env.sh` of
n810-modern: `$CC $CFLAGS $LDFLAGS -o tocata-receiver audio/receiver.c`.
