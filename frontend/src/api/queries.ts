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


export const queryKeys = {
  catalog: ['catalog'] as const,
}

export function useCatalog() {
  return useQuery({
    queryKey: queryKeys.catalog,
    queryFn: async () => unwrapWithLogging(await api.GET('/catalog')),
    staleTime: Infinity,
  })
}

export function useBuildParameters() {
  return useMutation({
    mutationFn: async (body: ParametersRequest) => unwrapWithLogging(await api.POST('/parameters', { body })),
  })
}

export function useSimulate() {
  return useMutation({
    mutationFn: async (body: SimulateRequest) => { 
      const result = unwrapWithLogging(
        await api.POST('/simulate', { body }),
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


