import { z } from 'zod'

export const MongoObjectIdSchema = z
  .string()
  .regex(/^[0-9a-f]{24}$/i, 'Expected a 24-character hexadecimal ObjectId.')
  .transform((value) => value.toLowerCase())
  .brand<'MongoObjectId'>()

export type MongoObjectId = z.infer<typeof MongoObjectIdSchema>

export const IsoDateTimeSchema = z.iso.datetime()

export type IsoDateTime = z.infer<typeof IsoDateTimeSchema>

export function serializeDate(value: Date): IsoDateTime {
  return IsoDateTimeSchema.parse(value.toISOString())
}
