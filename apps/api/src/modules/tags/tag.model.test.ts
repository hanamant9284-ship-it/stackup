import { describe, expect, it } from 'vitest'
import { TagModel } from './tag.model.ts'

describe('TagModel indexes and timestamps', () => {
  it('uses a unique normalized-name index and only a createdAt timestamp', () => {
    expect(TagModel.schema.indexes()).toContainEqual([
      { normalizedName: 1 },
      { unique: true },
    ])
    expect(TagModel.schema.options.timestamps).toEqual({
      createdAt: true,
      updatedAt: false,
    })
    expect(TagModel.schema.options.versionKey).toBe(false)
  })
})
