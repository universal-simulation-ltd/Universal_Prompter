// The pairing code: six characters, drawn with crypto.getRandomValues from 32
// that can't be mistaken for each other when read aloud (no I, O, 0 or 1).
// 256 / 32 leaves no remainder, so every character is equally likely.
// Upper case, because the room accepts nothing else. The same scheme as
// Universal Beam's src/lib/code.ts.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const CODE_LENGTH = 6

export function mintCode(): string {
  let out = ''
  for (const b of crypto.getRandomValues(new Uint8Array(CODE_LENGTH))) out += ALPHABET[b % ALPHABET.length]
  return out
}

/** What somebody typed or pasted, as a code. A whole link gives its `c`, never letters out of the address. */
export function normaliseCode(raw: string): string {
  const input = raw.trim()
  return clean(/^https?:\/\//i.test(input) ? (/[?&]c=([A-Za-z0-9]+)/.exec(input)?.[1] ?? '') : input)
}

function clean(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8)
}

export function isValidCode(code: string): boolean {
  return /^[A-Z0-9]{4,8}$/.test(code)
}

/** What the phone opens: the remote, not a second prompter. */
export function remoteUrl(code: string, base: string): string {
  const url = new URL(base)
  url.search = new URLSearchParams({ c: code, remote: '1' }).toString()
  url.hash = ''
  return url.toString()
}
