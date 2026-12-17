/** Tool description text remains readable Markdown without becoming page markup. */
import { expect, it } from 'vitest'
import { render } from './gen-tool-catalog.ts'

it('escapes raw markup in descriptions while retaining code spans and the exact JSON schema', () => {
  const text = render([{
    pkg: '@deepseek-ai/dsh-tool-example',
    sources: { example: 'packages/core/tool-example/src/index.ts' },
    requires: [], writes: [],
    schemas: [{
      name: 'example', description: 'Read <unsaved-section-draft> and `Promise<string>`.',
      parameters: { type: 'object', properties: { value: { type: 'string', description: '<literal>' } } },
    }],
  }])
  expect(text).toContain('Read &lt;unsaved-section-draft&gt; and `Promise<string>`.')
  expect(text).not.toContain('Read <unsaved-section-draft>')
  expect(text).toContain('"description": "<literal>"')
})
