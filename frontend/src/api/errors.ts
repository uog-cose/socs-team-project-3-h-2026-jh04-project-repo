import type { ErrorResponse } from './types'

/** An API failure with a message that is safe to show to the user. */
export class ApiError extends Error {
  readonly status: number
  readonly log: string[]

  constructor(message: string, status: number, log: string[] = []) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.log = log
  }
}

function isErrorResponse(body: unknown): body is ErrorResponse {
  return (
    typeof body === 'object' &&
    body !== null &&
    typeof (body as { detail?: unknown }).detail === 'string'
  )
}

function isStackTrace(message: string): boolean {
  return(
    message.includes('Traceback (most recent call last)') || 
    /^\s*File ".+", line \d+/m.test(message)
  )
}

/** Returns `data`, or throws an ApiError built from the error body. */
export function unwrap<T>(result: { data?: T; error?: unknown; response?: Response }): T {
  if (result.data !== undefined) return result.data
  const { error, response } = result
  
  const status = response?.status ?? 0
  const statusText = response?.statusText ?? 'No response received'

  if(isErrorResponse(error)) {
    const message = isStackTrace(error.detail)
      ? `Request failed (${status} ${statusText})`
      : error.detail

    throw new ApiError(message, status, error.log ?? [])
  }

  throw new ApiError(
    `Request failed (${status} ${statusText})`,
    status,
  )
}
