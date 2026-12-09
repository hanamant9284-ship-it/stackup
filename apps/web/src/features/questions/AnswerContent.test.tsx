import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { AnswerContent } from './AnswerContent'

describe('AnswerContent', () => {
  it('renders Markdown features and does not render raw HTML', () => {
    const markup = renderToStaticMarkup(
      <AnswerContent
        answer={{
          format: 'MARKDOWN',
          content: [
            '# Closures',
            '',
            'A **closure** captures `scope`.',
            '',
            '- lexical environment',
            '',
            '| Term | Meaning |',
            '| --- | --- |',
            '| Scope | Variable access |',
            '',
            '[Docs](https://example.com)',
            '',
            '```ts',
            'const answer = true',
            '```',
            '',
            '<script>alert(1)</script>',
          ].join('\n'),
        }}
      />,
    )

    expect(markup).toContain('<h1>Closures</h1>')
    expect(markup).toContain('<strong>closure</strong>')
    expect(markup).toContain('<code>scope</code>')
    expect(markup).toContain('<ul>')
    expect(markup).toContain('<table>')
    expect(markup).toContain('<a href="https://example.com">Docs</a>')
    expect(markup).toContain('<pre><code class="language-ts">')
    expect(markup).not.toContain('<script>')
  })

  it('preserves plain text and shows an empty state without answer content', () => {
    const plainText = renderToStaticMarkup(
      <AnswerContent
        answer={{ content: 'First line\nSecond line', format: 'PLAIN_TEXT' }}
      />,
    )
    const empty = renderToStaticMarkup(<AnswerContent />)

    expect(plainText).toContain('First line\nSecond line')
    expect(plainText).toContain('answer-plain-text')
    expect(empty).toContain('Answer not available')
  })
})
