import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from './client'
import { ApiError, unwrap } from './errors'
import { useLogStore } from '../state/logStore'
import type { ParametersRequest, SimulateRequest } from './types'

function unwrapWithLogging<T>(result: {
  data?: T
  error?: unknown
  response?: Response
}): T {
  try{
    return unwrap(result)
  } catch (error) {
    if(error instanceof ApiError){
      const append = useLogStore.getState().append
      error.log.forEach((message) => {
        append('info', message)
      })

      append('error', error.message)
    }

    throw error

  }
}

async function requestWithLogging<T>(
  request: Promise<{
    data?: T
    error?: unknown
    response?: Response
  }>,
): Promise<T> {
  try {
    return unwrapWithLogging(await request)
  } catch (error) {
    //Preserve API errors that have already been handled
    if(error instanceof ApiError){
      throw error
    }

    //Handle timeout errors
    if(error instanceof DOMException && error.name === 'TimeoutError'){
      const message = 'The request timed out. Please try again.'

      useLogStore.getState().append('error', message)
      throw new ApiError(message, 0)
    }

    //handle network connection failures
    if(error instanceof TypeError){
      const message =
        'Unable to connect to the server. Please check your connection and try again.'
      
        useLogStore.getState().append('error', message)
        throw new ApiError(message, 0)
    }

    throw error
  }
}



export const queryKeys = {
  catalog: ['catalog'] as const,
}

export function useCatalog() {
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: async () => requestWithLogging(api.GET('/catalog')),
    staleTime: Infinity,
  })
}

export function useBuildParameters() {
  return useMutation({
    mutationFn: async (body: ParametersRequest) => requestWithLogging(api.POST('/parameters', { body })),
  })
}

export function useSimulate() {
  return useMutation({
    mutationFn: async (body: SimulateRequest) => { 
      const result = await requestWithLogging(
        api.POST('/simulate', { body }),
      )

      const append = useLogStore.getState().append
      result.log.forEach((message) => {
        append('info', message)
      })

      result.warnings.forEach((message) => {
        append('warning', message)
      })

      return result

    },
  })
}


