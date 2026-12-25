# What Universal Prompter does with your words

Every claim here names the file that makes it true, so you can check it.

The short version: **your script stays on your device. Button presses from your
phone pass through our server.** No account is needed.

## Your script

| | Where | The code |
|---|---|---|
| What you type or paste | this browser's own storage, on this device | [`src/lib/library.ts`](src/lib/library.ts), [`src/stores/scripts.ts`](src/stores/scripts.ts) |
| A text file you open | read by your browser | [`src/components/ScriptsPage.tsx`](src/components/ScriptsPage.tsx) |
| A backup | a file your browser saves for you | the same |
| Showing it on the screen | your browser | [`src/components/Stage.tsx`](src/components/Stage.tsx) |

None of that is sent anywhere. A script is kept until you delete it, or until you
clear this site's data in your browser. Anybody using the same browser on a shared
computer can open it, so delete it when you are done there.

Your settings are kept in the same place.

## The phone remote

Nothing connects until you press **Use your phone**. Then both devices join a
"room" on our server with the same six-character code, and it hands messages from
one to the other. These are the only messages there are
([`src/lib/protocol.ts`](src/lib/protocol.ts)):

- **From the phone:** play or pause, back, forward, start again, blank, mirror, and
  a speed.
- **From the screen:** whether it is playing, the speed, how many seconds in it
  is, how long the script takes to read, and whether it is blank or mirrored.

No word of the script is among them, and there is no message that could carry one.
A test reads everything both devices send and fails if a word from the script is in
it ([`e2e/remote.e2e.ts`](e2e/remote.e2e.ts)).

The room passes messages on and doesn't store them. It closes when both devices
have gone. Our server, and Cloudflare who run it for us, see the internet address
of each device while it is connected, as any website does.

Somebody who guessed your code while it was in use could move or stop your scroll.
They could not read it. Press **Disconnect** and the screen stops listening to that code.

## What else the page asks for

- **Itself:** its scripts, styles and pictures, from opensource.unisim.co.uk.
- **What's new,** and whether there is a newer version, from
  changelog.unisim.co.uk.
- **Your UNI·SIM sign-in, if you already have one in this browser.** Your language
  and colour choices come with you, and one line is recorded: that this account
  opened Universal Prompter. It says nothing about your scripts. Signed out,
  nothing is recorded (`UsageTracker` in [`src/main.tsx`](src/main.tsx)).

Beyond that one line there are no analytics. There are no adverts, and nothing
follows you to other sites. The app never asks for your
camera or microphone, and its policy forbids it to
([`public/_headers`](public/_headers)). That file also lists every address the
page may talk to.

## See it for yourself

Open your browser's Network tab, paste a script and press Start: nothing is sent.
Press **Use your phone**, choose the `room` line and look at **Messages**: every
button press is there, and your words are not.

Questions: <inbox@unisim.co.uk>
