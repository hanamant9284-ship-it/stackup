import { describe, expect, it } from 'vitest'
import { TechnologyModel } from './technology.model.ts'

describe('TechnologyModel indexes', () => {
  it('enforces unique case-insensitive names and unique slugs', () => {
    const indexes = TechnologyModel.schema.indexes()

    expect(indexes).toContainEqual([
      { name: 1 },
      { unique: true, collation: { locale: 'en', strength: 2 } },
    ])
    expect(indexes).toContainEqual([{ slug: 1 }, { unique: true }])
  })
})
