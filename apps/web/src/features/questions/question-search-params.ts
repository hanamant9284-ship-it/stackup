import { QuestionListQuerySchema } from '@developer-prep/shared'
import { z } from 'zod'

const QuestionDashboardSearchSchema = QuestionListQuerySchema.omit({
  sortBy: true,
  sortOrder: true,
})
  .extend({
    sort: z.enum(['newest', 'oldest', 'difficulty']).default('newest'),
  })
  .transform(({ sort, ...query }) => ({
    ...query,
    sortBy:
      sort === 'difficulty' ? ('difficulty' as const) : ('createdAt' as const),
    sortOrder: sort === 'oldest' ? ('asc' as const) : ('desc' as const),
  }))

export function parseQuestionSearchParams(params: URLSearchParams) {
  const tagIds = params
    .getAll('tagIds')
    .flatMap((value) => value.split(','))
    .filter(Boolean)

  return QuestionDashboardSearchSchema.safeParse({
    ...(params.has('technologyId')
      ? { technologyId: params.get('technologyId') }
      : {}),
    ...(params.has('topicId') ? { topicId: params.get('topicId') } : {}),
    ...(params.has('difficulty')
      ? { difficulty: params.get('difficulty') }
      : {}),
    tagIds,
    ...(params.has('answerStatus')
      ? { answerStatus: params.get('answerStatus') }
      : {}),
    ...(params.has('search') ? { search: params.get('search') } : {}),
    ...(params.has('page') ? { page: params.get('page') } : {}),
    ...(params.has('limit') ? { limit: params.get('limit') } : {}),
    ...(params.has('sort') ? { sort: params.get('sort') } : {}),
  })
}
