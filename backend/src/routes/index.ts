import { Router } from 'express'
import { getHealth } from '../controllers/health.ts'

export const apiRouter = Router()

apiRouter.get('/health', getHealth)
