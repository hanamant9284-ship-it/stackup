import { Router } from 'express'
import { sendSuccess } from '../../common/api-response.ts'

export const healthRouter = Router()

healthRouter.get('/health', (_request, response) => {
  sendSuccess(response, {
    status: 'ok',
    uptimeSeconds: Math.floor(process.uptime()),
  })
})
