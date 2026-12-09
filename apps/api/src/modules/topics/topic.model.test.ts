import { describe, expect, it } from 'vitest'
import { TopicModel } from './topic.model.ts'

describe('TopicModel indexes', () => {
  it('enforces name and slug uniqueness within a technology', () => {
    const indexes = TopicModel.schema.indexes()

    expect(indexes).toContainEqual([
      { technologyId: 1, name: 1 },
      { unique: true, collation: { locale: 'en', strength: 2 } },
    ])
    expect(indexes).toContainEqual([
      { technologyId: 1, slug: 1 },
      { unique: true },
    ])
  })
})
