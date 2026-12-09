import type { Tag, Technology, Topic } from '@developer-prep/shared'
import { useQuery } from '@tanstack/react-query'
import { listTags } from '@/features/tags/tag-api'
import { listTechnologies } from '@/features/technologies/technology-api'
import { listTopics } from '@/features/topics/topic-api'

export const questionLookupPageSize = 100

export async function loadAllPages<T>(
  loadPage: (
    page: number,
  ) => Promise<{ items: T[]; pagination: { totalPages: number } }>,
): Promise<T[]> {
  const firstPage = await loadPage(1)
  if (firstPage.pagination.totalPages <= 1) {
    return firstPage.items
  }

  const remainingPages = await Promise.all(
    Array.from({ length: firstPage.pagination.totalPages - 1 }, (_, index) =>
      loadPage(index + 2),
    ),
  )
  return [...firstPage.items, ...remainingPages.flatMap(({ items }) => items)]
}

export function useQuestionLookups(options: { includeTags?: boolean } = {}) {
  const technologiesQuery = useQuery({
    queryKey: ['technologies', 'question-filters'],
    queryFn: () =>
      loadAllPages<Technology>((page) =>
        listTechnologies({ page, pageSize: questionLookupPageSize }),
      ),
  })
  const topicsQuery = useQuery({
    queryKey: ['topics', 'question-filters'],
    queryFn: () =>
      loadAllPages<Topic>((page) =>
        listTopics({ page, pageSize: questionLookupPageSize }),
      ),
  })
  const tagsQuery = useQuery({
    queryKey: ['tags', 'question-filters'],
    queryFn: () =>
      loadAllPages<Tag>((page) =>
        listTags({ page, pageSize: questionLookupPageSize }),
      ),
    enabled: options.includeTags !== false,
  })

  return { technologiesQuery, topicsQuery, tagsQuery }
}
