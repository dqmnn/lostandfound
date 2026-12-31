import type { ErrorRequestHandler, RequestHandler } from 'express'
import { ZodError } from 'zod'
import { AppError } from '../errors.ts'

export const notFound: RequestHandler = () => {
  throw new AppError(404, 'NOT_FOUND')
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error

  if (error instanceof ZodError) {
    const fields = Object.fromEntries(error.issues.map((issue) => [issue.path.join('.'), issue.code]))
    return new AppError(400, 'VALIDATION', fields)
  }

  // Errors from Express itself, such as a broken or oversized body, carry their own 4xx status.
  if (error instanceof Error && 'status' in error && typeof error.status === 'number') {
    if (error.status === 413) return new AppError(413, 'PAYLOAD_TOO_LARGE')
    if (error.status >= 400 && error.status < 500) return new AppError(error.status, 'BAD_REQUEST')
  }

  console.error(error)
  return new AppError(500, 'INTERNAL')
}

export const errorHandler: ErrorRequestHandler = (error, _req, res, next) => {
  if (res.headersSent) {
    next(error)
    return
  }
  const { status, code, fields } = toAppError(error)
  res.status(status).json({ error: { code, fields } })
}
