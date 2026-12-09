import { describe, expect, it } from 'vitest'
import { parseQuestionSearchParams } from './question-search-params'

describe('question dashboard search parameters', () => {
  it('parses repeated tags and maps dashboard sorting to the API query', () => {
    const parsed = parseQuestionSearchParams(
      new URLSearchParams(
        'technologyId=665000000000000000000001&tagIds=665000000000000000000002&tagIds=665000000000000000000003&sort=oldest&page=3',
      ),
    )

    expect(parsed.success).toBe(true)
    if (!parsed.success) return
    expect(parsed.data).toMatchObject({
      technologyId: '665000000000000000000001',
      tagIds: ['665000000000000000000002', '665000000000000000000003'],
      sortBy: 'createdAt',
      sortOrder: 'asc',
      page: 3,
    })
  })

  it('reports invalid filter values instead of sending them to the API', () => {
    const parsed = parseQuestionSearchParams(
      new URLSearchParams('difficulty=EXPERT&sort=unknown'),
    )

    expect(parsed.success).toBe(false)
  })
})
