# Universal Prompter

**A free teleprompter for the browser, with your phone as the remote.** Paste a
script, press Start, and read. Scan a code and your phone plays, pauses, goes
back a paragraph and changes the speed.

Part of the [UNI·SIM Universal Apps](https://opensource.unisim.co.uk): free, open
source, no account needed. Served at
[opensource.unisim.co.uk/prompter](https://opensource.unisim.co.uk/prompter/).

- **Speed in words a minute.** Large text doesn't run faster than small text.
- **`[pause]`** on a line of its own holds for two seconds.
- **Mirror** left to right, or upside down, for a glass rig.
- **Keyboard, Bluetooth pedal or presentation clicker**, with nothing to pair and
  no internet. Any key can be given another job in Tune this app.
- **A floating window** that stays on top of other windows, to sit under your
  camera (Chrome, Edge and newer Firefox on a computer; an ordinary small window
  elsewhere).
- **Inside Universal Recorder**: read from your script while the camera records.
  It is this app in a frame (`/prompter/?panel=1`), on the same address only.
- **Right-to-left scripts**, paragraph by paragraph.
- English (UK and US), French, Spanish, Italian, German, Portuguese (Brazil and
  Portugal) and Turkish.

Your script stays on your device. Button presses from the phone pass through our
server. [PRIVACY.md](PRIVACY.md) says exactly what goes where.

## Keys

| Key | Does |
|---|---|
| Space, Page Down, Down, Right, F5 | Play or pause |
| Page Up, Up, Left | Back a paragraph |
| + and - | Faster, slower |
| Home, End | To the start, to the end |
| B or full stop | Blank the screen |
| M | Mirror |
| Esc | Leave |

## What it doesn't do

- **The remote needs the internet**, on both devices, even on the same Wi-Fi.
  Keys and pedals don't.
- **A page can't place the floating window.** You drag it under the camera
  yourself. If you share your whole screen, other people see it.
- **Keys reach the window that is in front**, as in any program. A camera shutter
  that sends volume buttons can't be heard by a web page.
- **It doesn't listen to you** and doesn't follow your voice.

## How it works

| | |
|---|---|
| The place in the script, worked out from the clock and never stepped per frame | [`src/lib/scroll.ts`](src/lib/scroll.ts) |
| Drawing it | [`src/components/Stage.tsx`](src/components/Stage.tsx) |
| What every button, key and remote press does | [`src/stores/prompter.ts`](src/stores/prompter.ts) |
| The connection to the phone, and getting it back | [`src/lib/room.ts`](src/lib/room.ts) |
| The only messages the two ends understand | [`src/lib/protocol.ts`](src/lib/protocol.ts) |

## Develop

```
npm install
npm run dev          # http://localhost:5217
npm test             # unit tests
npm run i18n:check   # every language has every string
npm run build
npm run test:e2e     # the built app, in real browsers
```

The remote joins a pairing room at `/rtc/room` on the app's own address. In
development that is passed on to `ROOM_ORIGIN` (`http://localhost:8799` unless you
set it). Without a room everything else still works, and the remote's browser
tests are skipped.

## Licence

[AGPL-3.0-or-later](LICENSE), with an extra permission for app stores. See
[CONTRIBUTING.md](CONTRIBUTING.md) and
[THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
