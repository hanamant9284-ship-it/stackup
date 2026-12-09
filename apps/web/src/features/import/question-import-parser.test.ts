import { describe, expect, it } from 'vitest'
import { parseQuestionImport } from './question-import-parser'

describe('question import parser', () => {
  it('parses multiple Markdown question boundaries and preserves answer sections', () => {
    const parsed = parseQuestionImport(
      [
        '## Question: What is a closure?',
        'Technology: JavaScript',
        'Topic: Closures',
        'Difficulty: MEDIUM',
        'Tags: internals, architecture',
        '',
        '### Hint',
        'Think about lexical scope.',
        '',
        '### Short Answer',
        'A closure retains access to its lexical environment.',
        '',
        '### Explanation',
        'It can access variables from the outer function.',
        '',
        '## Question: What is a promise?',
        'Technology: JavaScript',
        'Topic: Promises',
        'Difficulty: EASY',
      ].join('\n'),
      'markdown',
    )

    expect(parsed.fatalError).toBeUndefined()
    expect(parsed.records).toHaveLength(2)
    expect(parsed.records[0]).toMatchObject({
      record: {
        title: 'What is a closure?',
        tags: ['internals', 'architecture'],
        answer: {
          format: 'MARKDOWN',
          content:
            '### Hint\n\nThink about lexical scope.\n\n### Short Answer\n\nA closure retains access to its lexical environment.\n\n### Explanation\n\nIt can access variables from the outer function.',
        },
      },
      errors: [],
    })
    expect(parsed.records[1]).toMatchObject({
      record: {
        title: 'What is a promise?',
        difficulty: 'EASY',
      },
      errors: [],
    })
    expect(
      parsed.records[1]?.record
        ? Object.hasOwn(parsed.records[1].record, 'answer')
        : false,
    ).toBe(false)
  })

  it('reports malformed documents and retains invalid JSON records', () => {
    expect(parseQuestionImport('{bad json', 'json').fatalError).toContain(
      'Malformed JSON',
    )
    expect(
      parseQuestionImport('No boundary here', 'markdown').fatalError,
    ).toContain('No question boundaries')

    const parsed = parseQuestionImport(
      JSON.stringify({
        questions: [
          {
            title: 'A valid title',
            technology: 'JavaScript',
            topic: 'Closures',
            difficulty: 'MEDIUM',
          },
          { title: 'Missing required data' },
        ],
      }),
      'json',
    )
    expect(parsed.records).toHaveLength(2)
    expect(parsed.records[0]?.errors).toEqual([])
    expect(parsed.records[1]?.errors.length).toBeGreaterThan(0)
    expect(parsed.records[1]?.record).toBeUndefined()
  })

  it('rejects unsupported Markdown metadata instead of silently dropping it', () => {
    const parsed = parseQuestionImport(
      [
        '## Question: Explain event loop',
        'Technology: JavaScript',
        'Topic: Event Loop',
        'Difficulty: MEDIUM',
        'Unexpected: value',
      ].join('\n'),
      'markdown',
    )

    expect(parsed.records[0]?.errors).toContain(
      'Unsupported metadata line: "Unexpected: value"',
    )
    expect(parsed.records[0]?.record).toBeUndefined()
  })
})
