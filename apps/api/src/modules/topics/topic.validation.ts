import {
  CreateTopicInputSchema,
  TopicIdParamsSchema,
  TopicListQuerySchema,
  UpdateTopicInputSchema,
} from '@developer-prep/shared'

export const listTopicRequestSchemas = {
  query: TopicListQuerySchema,
}

export const createTopicRequestSchemas = {
  body: CreateTopicInputSchema,
}

export const updateTopicRequestSchemas = {
  params: TopicIdParamsSchema,
  body: UpdateTopicInputSchema,
}

export const deleteTopicRequestSchemas = {
  params: TopicIdParamsSchema,
}
