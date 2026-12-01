import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { API_URL } from '../../api/config'
import type { ErrorResponse, SimulateRequest, SimulateResponse } from '../../api/types'
import { server } from '../../mocks/server'
import { simulate } from '../../mocks/simulate'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { useSimulationStore } from '../../state/simulationStore'
import { renderWithProviders } from '../../test/render'
import { SimulatePage } from './SimulatePage'

const session = () => useSessionStore.getState()
const runButton = () => screen.getByRole('button', { name: 'Run simulation' })
const summary = 'Uniaxial extension, displacement-controlled, 20 points.'

/** Answers POST /simulate with the mock results once `wait` resolves, recording each request. */
function handleSimulate(wait: Promise<void> = Promise.resolve()) {
  const requests: SimulateRequest[] = []
  server.use(
    http.post(`${API_URL}/simulate`, async ({ request }) => {
      const body = (await request.json()) as SimulateRequest
      requests.push(body)
      await wait
      return HttpResponse.json<SimulateResponse>(simulate(body.config))
    }),
  )
  return requests
}

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => (resolve = r))
  return { promise, resolve }
}

async function renderAndRun() {
  const user = userEvent.setup()
  const view = renderWithProviders(<SimulatePage />)
  await user.click(runButton())
  return { user, ...view }
}

describe('SimulatePage', () => {
  beforeEach(() => {
    session().reset()
    session().setComponents(['nh'])
    useSimulationStore.getState().reset()
  })

  it('cannot run until there is a material component', () => {
    session().setComponents([])
    renderWithProviders(<SimulatePage />)

    expect(runButton()).toBeDisabled()
    expect(
      screen.getByText('Add at least one material component on the Material page.'),
    ).toBeInTheDocument()
  })

  it('sends the session config and shows a spinner until the results arrive', async () => {
    const response = deferred()
    const requests = handleSimulate(response.promise)
    await renderAndRun()

    expect(runButton()).toBeDisabled()
    expect(runButton()).toHaveAttribute('data-loading')
    expect(screen.getByRole('status')).toHaveTextContent('Running pyMechT…')
    await waitFor(() => expect(requests).toHaveLength(1))
    expect(requests[0].config).toEqual(selectSessionConfig(session()))

    response.resolve()
    expect(await screen.findByText(summary)).toBeInTheDocument()
    expect(runButton()).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows the error when the run fails and lets the user try again', async () => {
    server.use(
      http.post(`${API_URL}/simulate`, () =>
        HttpResponse.json<ErrorResponse>(
          { detail: 'pyMechT could not solve this protocol.' },
          { status: 422 },
        ),
      ),
    )
    await renderAndRun()

    expect(await screen.findByText('pyMechT could not solve this protocol.')).toBeInTheDocument()
    expect(screen.getByText('Simulation failed')).toBeInTheDocument()
    expect(runButton()).toBeEnabled()
  })

  it('keeps the results when the run finishes after the user has left the page', async () => {
    const response = deferred()
    const requests = handleSimulate(response.promise)
    const { unmount } = await renderAndRun()
    await waitFor(() => expect(requests).toHaveLength(1))

    unmount()
    response.resolve()
    await waitFor(() => expect(useSimulationStore.getState().running).toBe(false))
    expect(useSimulationStore.getState().result).not.toBeNull()

    renderWithProviders(<SimulatePage />)
    expect(await screen.findByText(summary)).toBeInTheDocument()
  })
})
