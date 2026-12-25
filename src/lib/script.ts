// A script as typed, turned into the blocks the prompter scrolls through.
//
// Every line that has something on it is a paragraph. `[pause]` on a line of
// its own holds the scroll for two seconds. There is no other markup.

export const PAUSE_SECONDS = 2

export type Block =
  | { kind: 'text'; text: string; words: number }
  | { kind: 'pause'; seconds: number }

let segmenter: Intl.Segmenter | null | undefined

/**
 * Words as somebody reading aloud would count them. `Intl.Segmenter` knows
 * where words end in languages that don't put spaces between them (Chinese,
 * Japanese, Thai); an old browser without it counts by spaces.
 */
export function countWords(text: string): number {
  if (segmenter === undefined) {
    segmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter(undefined, { granularity: 'word' }) : null
  }
  if (!segmenter) return text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  let n = 0
  for (const part of segmenter.segment(text)) if (part.isWordLike) n++
  return n
}

export function parseScript(text: string): Block[] {
  const blocks: Block[] = []
  for (const raw of text.split(/\r\n|[\n\r\u2028\u2029]/)) {
    const line = raw.trim()
    if (!line) continue
    if (/^\[pause\]$/i.test(line)) blocks.push({ kind: 'pause', seconds: PAUSE_SECONDS })
    else blocks.push({ kind: 'text', text: line, words: countWords(line) })
  }
  return blocks
}

export function scriptWords(blocks: readonly Block[]): number {
  return blocks.reduce((n, b) => n + (b.kind === 'text' ? b.words : 0), 0)
}

/** What the list calls a script: its first words. */
export function scriptTitle(text: string, max = 60): string {
  const first = parseScript(text).find((b) => b.kind === 'text')
  if (!first || first.kind !== 'text') return ''
  const chars = [...first.text]
  return chars.length > max ? `${chars.slice(0, max).join('').trimEnd()}…` : first.text
}

/** Markdown read as a script: the marks that would be on screen, taken off. */
export function plainFromMarkdown(md: string): string {
  return md
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .split(/\r?\n/)
    .map((line) =>
      line
        .replace(/^\s{0,3}#{1,6}\s+/, '')
        .replace(/^\s*>\s?/, '')
        .replace(/^\s*[-*+]\s+/, '')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/(\*\*|__)(?=\S)(.+?)\1/g, '$2')
        .replace(/(^|[^\w*])\*(?=\S)([^*]+?)\*(?!\w)/g, '$1$2')
        .replace(/(^|\W)_(?=\S)([^_]+?)_(?!\w)/g, '$1$2')
        .replace(/`([^`]+)`/g, '$1'),
    )
    .filter((line) => !/^\s*(?:[-*_]\s*){3,}$/.test(line) && !/^\s*```/.test(line))
    .join('\n')
}
