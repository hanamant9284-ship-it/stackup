import { z } from 'zod'
import { AnswerFormatSchema, QuestionDifficultySchema } from './enums.ts'
import { ResourceNameSchema } from './technology.ts'
import { QuestionTitleSchema } from './question.ts'

export const QuestionImportRecordSchema = z
  .object({
    title: QuestionTitleSchema,
    technology: ResourceNameSchema,
    topic: ResourceNameSchema,
    difficulty: QuestionDifficultySchema,
    tags: z.array(ResourceNameSchema).max(50).default([]),
    answer: z
      .object({
        content: z.string(),
        format: AnswerFormatSchema.default('MARKDOWN'),
      })
      .strict()
      .optional(),
  })
  .strict()

export type QuestionImportRecord = z.output<
  typeof QuestionImportRecordSchema
>

export const QuestionImportDocumentSchema = z
  .object({ questions: z.array(z.unknown()) })
  .strict()

export const QuestionImportFormatSchema = z.enum(['markdown', 'json'])
export type QuestionImportFormat = z.infer<typeof QuestionImportFormatSchema>
