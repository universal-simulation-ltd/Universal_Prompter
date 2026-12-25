// English (en-GB): the source, and the shape every other language follows.
// A key is `<namespace>.<key>` everywhere else. Placeholders are `{name}`; a
// plural is two keys sharing a stem (`words_one`, `words_other`).

const common = {
  close: 'Close',
  words_one: '{count} word',
  words_other: '{count} words',
  wpm: '{wpm} words a minute',
  seconds_one: '{count} second',
  seconds_other: '{count} seconds',
  off: 'Off',
}

const app = {
  personal_title: '{name}’s Prompter', // the bar's name for the app once signed in; {name} is the person's first name
  personal_title_mine: 'My Prompter', // signed in, no name known
  tagline: 'A teleprompter with your phone as the remote',
  footer_with_love: 'With {heart} from {link}',
  footer_love_sr: 'love', // read out in place of the heart
  github_aria: 'Universal Prompter on GitHub',
  github_title: 'View source on GitHub',
}

const scripts = {
  title: 'Your script',
  placeholder: 'Paste or type what you want to say',
  pause_tip: 'Put [pause] on a line of its own to stop for two seconds.', // [pause] is never translated: it is what people type
  running_time: '{time} to read',
  start: 'Start',
  use_phone: 'Use your phone',
  float: 'Floating window',
  small_window: 'Open in a small window',
  new: 'New script',
  list: 'Saved scripts',
  empty: 'What you type is saved here.',
  see_example: 'See an example',
  example: 'Example', // the chip on the built-in example
  untitled: 'Empty script',
  open_file: 'Open a text file',
  backup: 'Back up scripts',
  restore: 'Restore scripts',
  control_other: 'Control another screen',
  save_failed: 'This browser isn’t keeping your scripts. Copy your words somewhere safe before you close the page.',
  bad_file: 'That file couldn’t be read. Text (.txt) and Markdown (.md) files work.',
  bad_backup: 'That isn’t a Universal Prompter backup.',
  restored_one: '{count} script restored',
  restored_other: '{count} scripts restored',
  noun_one: 'script',
  noun_other: 'scripts',
  select: 'Select {title}',
  delete: 'Delete',
  delete_named: 'Delete {title}',
  duplicate: 'Copy',
  duplicate_named: 'Copy {title}',
  deleted: 'Script deleted',
  deleted_many_one: '{count} script deleted',
  deleted_many_other: '{count} scripts deleted',
  undo: 'Undo',
  privacy: 'Your script stays on this device. Button presses from your phone pass through our server.',
  example_text: `Hello, and thank you for watching.

This is Universal Prompter. The words roll up the screen at the speed you speak, and the arrows at the side show the line to read.

[pause]

That was a pause. The words waited for two seconds, then carried on.

Scan the code with your phone and it becomes the remote. Speed up, slow down or go back a paragraph without touching this screen.

When you’re ready, paste in your own words and press Start.`,
}

const pair = {
  title: 'Your phone is the remote',
  how: 'Scan this with your phone, or open {link} on it and type the code.',
  code: 'Code',
  qr_label: 'the remote',
  scan_title: 'Point your phone’s camera at this code',
  scan_hint: 'It opens the remote for this screen.',
  copy_link: 'Copy the link',
  copied: 'Link copied',
  connecting: 'Connecting',
  waiting: 'Waiting for your phone',
  paired: 'Phone connected',
  reconnecting: 'Reconnecting',
  lost: 'Can’t reach the internet. The keyboard, a pedal or a clicker still works.',
  replaced: 'This code is now in use on another screen or tab.',
  use_here: 'Use it here',
  disconnect: 'Disconnect',
}

const prompter = {
  label: 'Prompter',
  play: 'Play',
  pause: 'Pause',
  back: 'Back a paragraph',
  forward: 'Forward a paragraph',
  restart: 'Start again',
  speed: 'Speed',
  slower: 'Slower',
  faster: 'Faster',
  smaller: 'Smaller text',
  bigger: 'Bigger text',
  mirror: 'Mirror',
  blank: 'Blank screen',
  leave: 'Leave',
  place: 'Place in the script',
  left: '{time} left',
  end: 'The end',
  no_awake: 'This browser can’t keep the screen on. Set your screen not to sleep.',
}

const float = {
  open: 'Your script is in the floating window.',
  drag: 'Drag it to just under your camera.',
  not_on_top: 'This browser can’t keep it on top of other windows.',
  sharing: 'If you share your whole screen, other people see it too. Share one window or tab instead.',
  close: 'Close the window',
  blocked: 'Your browser blocked the window. Allow pop-ups for this page and try again.',
}

const remote = {
  title: 'Remote',
  enter: 'Type the code from the other screen',
  connect: 'Connect',
  connecting: 'Connecting',
  connected: 'Connected',
  waiting: 'Waiting for the other screen',
  waiting_long: 'Open Universal Prompter on the other screen and choose Use your phone, then scan the code again.',
  reconnecting: 'Reconnecting',
  lost: 'The connection is lost.',
  lost_help: 'Check this phone is online, then scan the code again.',
  try_again: 'Try again',
  replaced: 'Another device is the remote now.',
  use_this: 'Use this one',
  empty: 'There is no script on the other screen yet.',
  starting: 'Starting',
  other_code: 'Use another code',
  own_script: 'Use this device as the prompter',
}

const tune = {
  size: 'Text size',
  size_auto: 'To suit the screen',
  size_fit: 'Fit', // the same, short, for the wheel
  size_px: '{size} px',
  width: 'Text width',
  percent: '{n}%',
  colours: 'Colours',
  white_on_black: 'White on black',
  yellow_on_black: 'Yellow on black',
  black_on_white: 'Black on white',
  green_on_black: 'Green on black',
  countdown: 'Countdown before it starts',
  mirror_h: 'Mirror left to right',
  mirror_v: 'Turn upside down',
  keys: 'Keys, pedals and clickers',
  press: 'Press your pedal or a key',
  pressed: 'That was {key}. What should it do?',
  own_keys: 'Changed keys',
  no_job: 'Nothing',
  job_toggle: 'Play or pause',
  job_back: 'Back a paragraph',
  job_forward: 'Forward a paragraph',
  job_faster: 'Faster',
  job_slower: 'Slower',
  job_start: 'To the start',
  job_end: 'To the end',
  job_blank: 'Blank the screen',
  job_mirror: 'Mirror',
  job_leave: 'Leave',
}

export const en = { common, app, scripts, pair, prompter, float, remote, tune }

/** Every namespace and key, as text. */
export type Messages = { [N in keyof typeof en]: { [K in keyof (typeof en)[N]]: string } }

/** A language being translated: a key left out shows in English; a misspelt or stale one is a `tsc` error. */
export type Draft = { [N in keyof Messages]: Partial<Messages[N]> }
