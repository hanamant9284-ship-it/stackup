import { describe, expect, it } from 'vitest'
import {
  ApiErrorResponseSchema,
  ApiErrorCodeSchema,
  CreateTechnologyInputSchema,
  IsoDateTimeSchema,
  MongoObjectIdSchema,
  PaginationMetadataSchema,
  PaginationRequestSchema,
  PracticeModeSchema,
  TechnologySchema,
  TopicListQuerySchema,
  TopicSchema,
  CreateTopicInputSchema,
  UpdateTopicInputSchema,
  CreateTagInputSchema,
  UpdateTagInputSchema,
  TagListQuerySchema,
  TagSchema,
  normalizeTagName,
  UpdateTechnologyInputSchema,
  apiSuccessResponseSchema,
  paginatedApiSuccessResponseSchema,
  serializeDate,
  slugifyName,
} from './index.ts'
import { z } from 'zod'

describe('shared API contracts', () => {
  it('validates success and error envelopes with the common error codes', () => {
    const successSchema = apiSuccessResponseSchema(
      z.object({ status: z.literal('ok') }),
    )
    expect(
      successSchema.parse({
        success: true,
        data: { status: 'ok' },
      }),
    ).toEqual({ success: true, data: { status: 'ok' } })
    expect(
      apiSuccessResponseSchema(z.unknown()).safeParse({ success: true })
        .success,
    ).toBe(false)

    expect(
      ApiErrorResponseSchema.safeParse({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Request validation failed.',
          details: [{ path: 'name', message: 'Required' }],
        },
      }).success,
    ).toBe(true)
    expect(ApiErrorCodeSchema.safeParse('UNKNOWN').success).toBe(false)
  })

  it('normalizes and validates pagination query values and metadata', () => {
    expect(
      PaginationRequestSchema.parse({ page: '3', pageSize: '50' }),
    ).toEqual({ page: 3, pageSize: 50 })
    expect(PaginationRequestSchema.parse({})).toEqual({
      page: 1,
      pageSize: 20,
    })
    expect(PaginationRequestSchema.safeParse({ page: '0' }).success).toBe(false)
    expect(PaginationRequestSchema.safeParse({ pageSize: '101' }).success).toBe(
      false,
    )
    expect(
      PaginationMetadataSchema.safeParse({
        page: 1,
        pageSize: 20,
        totalItems: 0,
        totalPages: 0,
      }).success,
    ).toBe(true)
  })

  it('validates paginated response envelopes', () => {
    const responseSchema = paginatedApiSuccessResponseSchema(
      z.object({ id: z.string() }),
    )
    expect(
      responseSchema.safeParse({
        success: true,
        data: {
          items: [{ id: 'item-1' }],
          pagination: {
            page: 1,
            pageSize: 20,
            totalItems: 1,
            totalPages: 1,
          },
        },
      }).success,
    ).toBe(true)
  })

  it('accepts only 24-character hexadecimal ObjectIds and normalizes case', () => {
    expect(MongoObjectIdSchema.parse('ABCDEF0123456789ABCDEF01')).toBe(
      'abcdef0123456789abcdef01',
    )
    expect(MongoObjectIdSchema.safeParse('1234').success).toBe(false)
    expect(
      MongoObjectIdSchema.safeParse('abcdefghijklmnopqrstuvwx').success,
    ).toBe(false)
  })

  it('defines planned practice mode values without accepting others', () => {
    expect(PracticeModeSchema.parse('written')).toBe('written')
    expect(PracticeModeSchema.parse('verbal')).toBe('verbal')
    expect(PracticeModeSchema.safeParse('audio').success).toBe(false)
  })

  it('serializes dates to ISO UTC strings and validates date strings', () => {
    const date = new Date('2026-12-09T12:34:56.789Z')
    expect(serializeDate(date)).toBe('2026-12-09T12:34:56.789Z')
    expect(IsoDateTimeSchema.safeParse(serializeDate(date)).success).toBe(true)
    expect(
      IsoDateTimeSchema.safeParse('2026-12-09T12:34:56+01:00').success,
    ).toBe(false)
  })

  it('normalizes technology names into stable slugs', () => {
    expect(slugifyName(' Node.js ')).toBe('node-js')
    expect(slugifyName('Express.js')).toBe('express-js')
    expect(slugifyName('Café au lait')).toBe('cafe-au-lait')
    expect(
      CreateTechnologyInputSchema.parse({
        name: '  TypeScript  ',
        description: ' Typed JavaScript ',
      }),
    ).toEqual({ name: 'TypeScript', description: 'Typed JavaScript' })
    expect(CreateTechnologyInputSchema.safeParse({ name: '🔥' }).success).toBe(
      false,
    )
  })

  it('validates technology updates and serialized records', () => {
    expect(UpdateTechnologyInputSchema.safeParse({}).success).toBe(false)
    expect(
      UpdateTechnologyInputSchema.safeParse({
        isActive: false,
        extra: true,
      }).success,
    ).toBe(false)
    expect(
      TechnologySchema.safeParse({
        id: '665000000000000000000001',
        name: 'TypeScript',
        slug: 'TypeScript',
        isActive: true,
        createdAt: '2026-12-09T12:00:00.000Z',
        updatedAt: '2026-12-09T12:00:00.000Z',
      }).success,
    ).toBe(false)
  })

  it('validates topic ownership, inputs, and technology-filtered pagination', () => {
    const technologyId = '665000000000000000000001'
    const topic = {
      id: '665000000000000000000002',
      technologyId,
      name: 'Event Loop',
      slug: 'event-loop',
      isActive: true,
      createdAt: '2026-12-09T12:00:00.000Z',
      updatedAt: '2026-12-09T12:00:00.000Z',
    }

    expect(TopicSchema.parse(topic)).toEqual(topic)
    expect(
      CreateTopicInputSchema.parse({
        technologyId: technologyId.toUpperCase(),
        name: ' Event Loop ',
        description: ' JavaScript task queues ',
      }),
    ).toEqual({
      technologyId,
      name: 'Event Loop',
      description: 'JavaScript task queues',
    })
    expect(UpdateTopicInputSchema.safeParse({}).success).toBe(false)
    expect(
      TopicListQuerySchema.parse({
        technologyId: technologyId.toUpperCase(),
        page: '2',
      }),
    ).toEqual({ page: 2, pageSize: 20, technologyId })
    expect(
      TopicListQuerySchema.safeParse({ unexpected: 'value' }).success,
    ).toBe(false)
    expect(
      CreateTopicInputSchema.safeParse({
        technologyId: 'not-an-object-id',
        name: 'Closures',
      }).success,
    ).toBe(false)
  })

  it('normalizes tag names to lowercase Unicode kebab-case', () => {
    expect(normalizeTagName(' Senior Level ')).toBe('senior-level')
    expect(normalizeTagName('PRODUCTION_debugging')).toBe(
      'production-debugging',
    )
    expect(normalizeTagName('Café Internals')).toBe('cafe-internals')
    expect(CreateTagInputSchema.parse({ name: ' Architecture ' })).toEqual({
      name: 'Architecture',
    })
    expect(CreateTagInputSchema.safeParse({ name: '!!!' }).success).toBe(false)
    expect(UpdateTagInputSchema.safeParse({}).success).toBe(false)
    expect(
      TagListQuerySchema.parse({ search: ' Production Debugging ' }),
    ).toEqual({ page: 1, pageSize: 20, search: 'Production Debugging' })
    expect(TagListQuerySchema.safeParse({ unknown: 'value' }).success).toBe(
      false,
    )
    expect(
      TagSchema.safeParse({
        id: '665000000000000000000001',
        name: 'Senior Level',
        normalizedName: 'Senior Level',
        createdAt: '2026-12-09T12:00:00.000Z',
      }).success,
    ).toBe(false)
    expect(
      TagSchema.safeParse({
        id: '665000000000000000000001',
        name: 'Senior Level',
        normalizedName: 'Senior-Level',
        createdAt: '2026-12-09T12:00:00.000Z',
      }).success,
    ).toBe(false)
    expect(TagListQuerySchema.parse({ search: '!!!' })).toEqual({
      page: 1,
      pageSize: 20,
      search: '!!!',
    })
  })
})
