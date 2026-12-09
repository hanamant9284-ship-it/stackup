import type { Server } from 'node:http'
import { createApp } from './app.ts'
import { env } from './config/env.ts'
import { connectToDatabase, disconnectFromDatabase } from './config/database.ts'

const app = createApp({
  corsOrigin: env.CORS_ORIGIN,
  nodeEnvironment: env.NODE_ENV,
})

let shutdownStarted = false

function closeHttpServer(server: Server): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error)
        return
      }
      resolve()
    })
  })
}

async function shutdown(server: Server, signal: NodeJS.Signals): Promise<void> {
  if (shutdownStarted) {
    return
  }
  shutdownStarted = true
  console.info(`Received ${signal}; shutting down gracefully.`)

  try {
    await closeHttpServer(server)
  } catch (error) {
    console.error('Failed to close the HTTP server cleanly.', error)
    process.exitCode = 1
  }

  try {
    await disconnectFromDatabase()
  } catch (error) {
    console.error('Failed to close the MongoDB connection cleanly.', error)
    process.exitCode = 1
  }
}

async function startServer(): Promise<void> {
  await connectToDatabase(env.MONGODB_URI)

  const server = app.listen(env.PORT)
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve)
    server.once('error', reject)
  })

  console.info(`Developer Prep API listening on port ${env.PORT}.`)

  const handleSignal = (signal: NodeJS.Signals) => {
    void shutdown(server, signal)
  }

  process.once('SIGINT', () => handleSignal('SIGINT'))
  process.once('SIGTERM', () => handleSignal('SIGTERM'))
}

void startServer().catch(async (error: unknown) => {
  console.error('API startup failed.', error)
  try {
    await disconnectFromDatabase()
  } catch (disconnectError) {
    console.error(
      'Failed to close MongoDB after startup failure.',
      disconnectError,
    )
  }
  process.exitCode = 1
})
