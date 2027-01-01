import { z } from 'zod'

export const ApiErrorCodeSchema = z.enum([
  'BAD_REQUEST',
  'VALIDATION_ERROR',
  'INVALID_JSON',
  'UNAUTHORIZED',
  'NOT_FOUND',
  'CONFLICT',
  'INTERNAL_ERROR',
])

export type ApiErrorCode = z.infer<typeof ApiErrorCodeSchema>

export const QuestionDifficultySchema = z.enum(['EASY', 'MEDIUM', 'HARD'])

export type QuestionDifficulty = z.infer<typeof QuestionDifficultySchema>

export const AnswerFormatSchema = z.enum(['MARKDOWN', 'PLAIN_TEXT'])

export type AnswerFormat = z.infer<typeof AnswerFormatSchema>

export const QuestionStatusSchema = z.enum(['ACTIVE', 'ARCHIVED'])

export type QuestionStatus = z.infer<typeof QuestionStatusSchema>

export const PracticeModeSchema = z.enum(['written', 'verbal'])

export type PracticeMode = z.infer<typeof PracticeModeSchema>
