import { MongoObjectIdSchema } from '@developer-prep/shared'
import { describe, expect, it, vi } from 'vitest'
import { hasMongoReference } from '../../common/mongo-reference.ts'
import { topicRepository } from './topic.repository.ts'

vi.mock('../../common/mongo-reference.ts', () => ({
  hasMongoReference: vi.fn(),
}))

describe('topicRepository', () => {
  it('checks the singular question topicId reference', async () => {
    const topicId = MongoObjectIdSchema.parse('665000000000000000000002')
    vi.mocked(hasMongoReference).mockResolvedValue(true)

    await expect(topicRepository.hasQuestionReferences(topicId)).resolves.toBe(
      true,
    )
    expect(hasMongoReference).toHaveBeenCalledWith(
      'questions',
      'topicId',
      topicId,
    )
  })
})
