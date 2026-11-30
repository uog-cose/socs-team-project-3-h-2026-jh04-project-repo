import { act, waitFor } from '@testing-library/react'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { API_URL } from '../../api/config'
import { server } from '../../mocks/server'
import { useLogStore } from '../../state/logStore'
import { initialSession, useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { useParameterSync } from './useParameterSync'

function SyncParameters() {
  useParameterSync()
  return null
}

const keys = () => useSessionStore.getState().parameters.map((p) => p.key)

describe('useParameterSync', () => {
  beforeEach(() => {
    useSessionStore.setState(initialSession)
    useLogStore.getState().clear()
  })

  it('builds the table for the current material and experiment', async () => {
    useSessionStore.getState().setComponents(['goh', 'nh'])
    renderWithProviders(<SyncParameters />)
    await waitFor(() => expect(keys()).toEqual(['L0', 'A0', 'k1_0', 'k2_0', 'k3_0', 'mu_1']))
  })

  it('rebuilds the table when the experiment changes', async () => {
    useSessionStore.getState().setComponents(['nh'])
    renderWithProviders(<SyncParameters />)
    await waitFor(() => expect(keys()).toContain('A0'))

    act(() => {
      useSessionStore
        .getState()
        .setExperiment({ type: 'biaxial', inputMeasure: 'stretch', outputMeasure: 'cauchy' })
    })
    await waitFor(() => expect(keys()).toEqual(['L10', 'L20', 'thick', 'mu_0']))
  })

  it('keeps an edited value when components are reordered', async () => {
    useSessionStore.getState().setComponents(['goh', 'nh'])
    renderWithProviders(<SyncParameters />)
    await waitFor(() => expect(keys()).toContain('mu_1'))

    act(() => {
      useSessionStore.getState().updateParameter('mu_1', { value: 42 })
      useSessionStore.getState().moveComponent(1, 0)
    })
    await waitFor(() => {
      const mu = useSessionStore.getState().parameters.find((p) => p.base === 'mu')
      expect(mu).toMatchObject({ key: 'mu_0', value: 42 })
    })
  })

  it('logs an error when the table cannot be built', async () => {
    server.use(
      http.post(`${API_URL}/parameters`, () =>
        HttpResponse.json({ detail: 'Unknown material model "bogus"' }, { status: 422 }),
      ),
    )
    renderWithProviders(<SyncParameters />)
    await waitFor(() =>
      expect(useLogStore.getState().entries.at(-1)?.message).toBe(
        'Could not update the parameter table: Unknown material model "bogus"',
      ),
    )
  })
})
