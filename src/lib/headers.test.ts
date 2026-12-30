import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, it } from 'vitest'

const at = (rel: string) => fileURLToPath(new URL(`../../${rel}`, import.meta.url))
const read = (rel: string) => readFileSync(at(rel), 'utf8').replace(/\r\n/g, '\n')

it('the policy allows the inline script exactly as it is written', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(read('index.html'))![1]
  expect(read('public/_headers')).toContain(`'sha256-${createHash('sha256').update(script).digest('base64')}'`)
})

it('every public file has its rewrite, or it would be served the page instead', () => {
  const rules = read('public/_redirects')
  for (const f of readdirSync(at('public')).filter((f) => !f.startsWith('_') && !f.startsWith('.'))) expect(rules).toContain(`/prompter/${f}`)
})
