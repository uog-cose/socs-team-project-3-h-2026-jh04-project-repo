import { act, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import type { Layout, ScatterData } from 'plotly.js-dist-min'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { API_URL } from '../../api/config'
import type { ErrorResponse, SimulateRequest, SimulateResponse } from '../../api/types'
import { server } from '../../mocks/server'
import { simulate } from '../../mocks/simulate'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { useSimulationStore } from '../../state/simulationStore'
import { renderWithProviders } from '../../test/render'
import { SimulatePage } from './SimulatePage'

// Plotly needs a real browser, so swap it for a stub that records its props.
const plotly = vi.hoisted(() => ({
  lastProps: undefined as { data: Partial<ScatterData>[]; layout: Partial<Layout> } | undefined,
}))

vi.mock('plotly.js-dist-min', () => ({
  default: { Icons: { disk: {} }, downloadImage: vi.fn() },
}))

vi.mock('react-plotly.js/factory', () => ({
  default: () =>
    function PlotlyStub(props: NonNullable<typeof plotly.lastProps>) {
      plotly.lastProps = props
      return <div data-testid="plotly" />
    },
}))

const session = () => useSessionStore.getState()
const runButton = () => screen.getByRole('button', { name: 'Run simulation' })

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

/** jsdom's Blob has no text(), so read it with a FileReader. */
function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result as string)
    reader.onerror = () => reject(reader.error)
    reader.readAsText(blob)
  })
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
    plotly.lastProps = undefined
  })

  afterEach(() => vi.restoreAllMocks())

  it('cannot run until there is a material component', () => {
    session().setComponents([])
    renderWithProviders(<SimulatePage />)

    expect(runButton()).toBeDisabled()
    expect(
      screen.getByText('Add at least one material component on the Material page.'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download CSV' })).toBeDisabled()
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
    expect(await screen.findByTestId('plotly')).toBeInTheDocument()
    expect(runButton()).toBeEnabled()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('plots the output measure against the input measure, with units', async () => {
    handleSimulate()
    await renderAndRun()
    // The summary uses the catalog's experiment name, so the labels are loaded too.
    await screen.findByText('Uniaxial extension, displacement-controlled, 20 points.')

    await waitFor(() => {
      const { data, layout } = plotly.lastProps!
      expect(data.map((trace) => trace.name)).toEqual(['Simulation'])
      expect(data[0].x).toHaveLength(20)
      expect(layout.xaxis?.title).toMatchObject({ text: 'Stretch' })
      expect(layout.yaxis?.title).toMatchObject({ text: 'Cauchy stress (kPa)' })
    })
  })

  it('shows both axes for a biaxial run', async () => {
    session().setExperiment({ type: 'biaxial', inputMeasure: 'stretch', outputMeasure: 'cauchy' })
    handleSimulate()
    await renderAndRun()

    await waitFor(() =>
      expect(plotly.lastProps?.data.map((trace) => trace.name)).toEqual(['x-axis', 'y-axis']),
    )
  })

  it('downloads the results as CSV', async () => {
    handleSimulate()
    const createObjectURL = vi.fn<(blob: Blob) => string>(() => 'blob:results')
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() })
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    const { user } = await renderAndRun()
    await screen.findByTestId('plotly')
    await user.click(screen.getByRole('button', { name: 'Download CSV' }))

    expect(click).toHaveBeenCalledTimes(1)
    expect((click.mock.contexts[0] as HTMLAnchorElement).download).toBe('simulation-results.csv')
    const blob = createObjectURL.mock.calls[0][0]
    expect(blob.type).toBe('text/csv')
    const lines = (await readBlob(blob)).trim().split('\n')
    expect(lines[0]).toBe('Stretch,Cauchy stress (kPa)')
    expect(lines).toHaveLength(21)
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

  it('says when the settings have changed since the run', async () => {
    handleSimulate()
    await renderAndRun()
    await screen.findByTestId('plotly')
    expect(screen.queryByText(/settings have changed/)).not.toBeInTheDocument()

    act(() => session().setUnits({ stress: 'MPa' }))
    expect(await screen.findByText(/settings have changed since this run/)).toBeInTheDocument()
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
    expect(await screen.findByTestId('plotly')).toBeInTheDocument()
  })
})
