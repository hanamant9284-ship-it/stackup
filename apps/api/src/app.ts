import cors from 'cors'
import express, { type Express } from 'express'
import helmet from 'helmet'
import morgan from 'morgan'
import { errorHandler } from './middleware/error-handler.ts'
import { notFoundHandler } from './middleware/not-found.ts'
import { healthRouter } from './modules/health/health.routes.ts'
import { technologyRouter } from './modules/technologies/technology.routes.ts'
import { topicRouter } from './modules/topics/topic.routes.ts'
import { tagRouter } from './modules/tags/tag.routes.ts'
import { questionRouter } from './modules/questions/question.routes.ts'
import { practiceSessionRouter } from './modules/practice-sessions/practice-session.routes.ts'

export type NodeEnvironment = 'development' | 'test' | 'production'

export interface AppOptions {
  corsOrigin: string
  nodeEnvironment: NodeEnvironment
}

export function createApp(options: AppOptions): Express {
  const app = express()

  app.disable('x-powered-by')
  morgan.token('path', (request) => request.url?.split('?')[0] ?? '/')
  app.use(
    morgan(':method :path :status :response-time ms', {
      skip: () => options.nodeEnvironment === 'test',
    }),
  )
  app.use(helmet())
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) {
          callback(null, true)
          return
        }

        const allowedOrigins = options.corsOrigin
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean)

        callback(
          null,
          allowedOrigins.includes(origin) || allowedOrigins.includes('*'),
        )
      },
    }),
  )
  app.use(express.json({ limit: '1mb' }))
  app.use('/api/v1', healthRouter)
  app.use('/api/v1/technologies', technologyRouter)
  app.use('/api/v1/topics', topicRouter)
  app.use('/api/v1/tags', tagRouter)
  app.use('/api/v1/questions', questionRouter)
  app.use('/api/v1/practice-sessions', practiceSessionRouter)
  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
