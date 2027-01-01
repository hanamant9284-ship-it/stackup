import 'dotenv/config'
import { z } from 'zod'

const environmentSchema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().min(1).max(65_535).default(4000),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1)
    .default('mongodb://127.0.0.1:27017/developer-prep'),
  CORS_ORIGIN: z
    .string()
    .trim()
    .min(1)
    .default('http://localhost:8081,http://localhost:5173'),
  PRIVATE_PASSWORD_HASH: z.string().trim().optional(),
})

const result = environmentSchema.safeParse(process.env)

if (!result.success) {
  const issues = result.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ')
  throw new Error(`Invalid API environment: ${issues}`)
}

export const env = result.data
