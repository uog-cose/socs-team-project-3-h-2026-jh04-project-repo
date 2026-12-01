import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { simulate } from '../../mocks/simulate'
import { selectSessionConfig, useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { ExperimentPage } from './ExperimentPage'

const session = () => useSessionStore.getState()

async function chooseExperiment(name: string) {
  const user = userEvent.setup()
  renderWithProviders(<ExperimentPage />)
  await user.click(await screen.findByRole('button', { name: new RegExp(name) }))
  return user
}

describe('ExperimentPage', () => {
  beforeEach(() => session().reset())

  it('starts on uniaxial extension', async () => {
    renderWithProviders(<ExperimentPage />)
    expect(await screen.findByRole('button', { name: /Uniaxial extension/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('keeps measures the new experiment also has', async () => {
    await chooseExperiment('Planar biaxial extension')
    expect(session().experiment).toEqual({
      type: 'biaxial',
      inputMeasure: 'stretch',
      outputMeasure: 'cauchy',
    })
  })

  it('switches to the first measure when the old one does not apply', async () => {
    await chooseExperiment('Tube inflation')
    // Tubes can use stretch as input too, but have no Cauchy stress output.
    expect(session().experiment).toEqual({
      type: 'tube',
      inputMeasure: 'stretch',
      outputMeasure: 'pressure',
    })
    expect(screen.getByRole('combobox', { name: 'Output measure' })).toHaveValue('Pressure')
  })

  it('changes one measure at a time', async () => {
    const user = await chooseExperiment('Uniaxial extension')
    await user.click(screen.getByRole('combobox', { name: 'Output measure' }))
    await user.click(await screen.findByRole('option', { name: 'Force' }))
    expect(session().experiment.outputMeasure).toBe('force')
    expect(session().experiment.inputMeasure).toBe('stretch')
  })
})

describe('protocol generation', () => {
  beforeEach(() => session().reset())

  it('gives uniaxial one protocol axis and one input column', () => {
    const { protocol } = session()
    expect(protocol.axes).toHaveLength(1)

    const result = simulate({
      ...selectSessionConfig(session()),
      material: { components: [{ id: 'c1', type: 'nh', fiber: null }] },
    })
    expect(result.input).toHaveLength(protocol.axes[0].points)
    expect(result.input.every((row) => row.length === 1)).toBe(true)
  })

  it('gives biaxial two protocol axes, and so two input and output columns', async () => {
    await chooseExperiment('Planar biaxial extension')
    const { protocol } = session()
    expect(protocol.axes).toHaveLength(2)

    const result = simulate({
      ...selectSessionConfig(session()),
      material: { components: [{ id: 'c1', type: 'nh', fiber: null }] },
    })
    expect(result.input.every((row) => row.length === 2)).toBe(true)
    expect(result.output.every((row) => row.length === 2)).toBe(true)
  })

  it('uses the shorter axis when the two biaxial axes have different point counts', async () => {
    await chooseExperiment('Planar biaxial extension')
    session().updateProtocolAxis(0, { points: 5 })
    session().updateProtocolAxis(1, { start: 1, end: 1.2, points: 3 })

    const result = simulate({
      ...selectSessionConfig(session()),
      material: { components: [{ id: 'c1', type: 'nh', fiber: null }] },
    })
    expect(result.input).toHaveLength(3)
    expect(result.input[2][1]).toBeCloseTo(1.2)
  })

  it('goes back to one axis when leaving biaxial', async () => {
    const user = await chooseExperiment('Planar biaxial extension')
    await user.click(screen.getByRole('button', { name: /Tube inflation/ }))
    expect(session().protocol.axes).toHaveLength(1)
  })
})
