import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { beforeEach, describe, expect, it } from 'vitest'

import { API_URL } from '../../api/config'
import { server } from '../../mocks/server'
import { useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { MaterialPage } from './MaterialPage'

const components = () => useSessionStore.getState().material.components

async function choosePreset(name: string) {
  const user = userEvent.setup()
  renderWithProviders(<MaterialPage />)
  await user.click(await screen.findByRole('combobox', { name: 'Material preset' }))
  await user.click(await screen.findByRole('option', { name }))
  return user
}

describe('MaterialPage', () => {
  beforeEach(() => useSessionStore.getState().reset())

  it('asks for a preset when there are no components', async () => {
    renderWithProviders(<MaterialPage />)
    expect(
      screen.getByText('No material components selected. Choose a preset above.'),
    ).toBeInTheDocument()
    expect(await screen.findByRole('combobox', { name: 'Material preset' })).toHaveValue('')
  })

  it('builds the material from a preset', async () => {
    await choosePreset('GOH + neo-Hookean')

    expect(components().map((c) => c.type)).toEqual(['goh', 'nh'])
    expect(screen.getByText('Component 1: Gasser–Ogden–Holzapfel')).toBeInTheDocument()
    expect(screen.getByText('Component 2: Neo-Hookean')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Total strain-energy function' }),
    ).toBeInTheDocument()
  })

  it('shows the preset that matches the current components', async () => {
    useSessionStore.getState().setComponents(['hgo', 'nh'])
    renderWithProviders(<MaterialPage />)
    expect(await screen.findByRole('combobox', { name: 'Material preset' })).toHaveValue(
      'HGO + neo-Hookean',
    )
  })

  it('replaces the components when another preset is chosen', async () => {
    useSessionStore.getState().setComponents(['goh', 'nh'])
    await choosePreset('Neo-Hookean')
    expect(components().map((c) => c.type)).toEqual(['nh'])
  })

  it('shows fiber controls only for fiber-based components', async () => {
    await choosePreset('GOH + neo-Hookean')
    // GOH has fibers, neo-Hookean doesn't, so there is one set of controls.
    expect(screen.getAllByText('Fiber direction')).toHaveLength(1)
    expect(screen.getByLabelText('Angle from x axis (degrees)')).toBeInTheDocument()
  })

  it('saves fiber settings on the right component', async () => {
    const user = await choosePreset('GOH + neo-Hookean')
    await user.click(screen.getByText('Symmetric ± pair'))

    const [goh, nh] = components()
    expect(goh.fiber).toEqual({ mode: 'symmetric', angleDeg: 0 })
    expect(nh.fiber).toBeNull()
  })

  it('measures tube fiber angles from the circumferential axis', async () => {
    useSessionStore.getState().setExperiment({
      type: 'tube',
      inputMeasure: 'radius',
      outputMeasure: 'pressure',
    })
    useSessionStore.getState().setComponents(['hgo'])
    renderWithProviders(<MaterialPage />)
    expect(await screen.findByLabelText('Angle from circumferential axis (degrees)')).toBeVisible()
  })

  it('shows an error when the catalog cannot be loaded', async () => {
    server.use(http.get(`${API_URL}/catalog`, () => HttpResponse.json({}, { status: 500 })))
    renderWithProviders(<MaterialPage />)
    expect(
      await screen.findByText('Could not load material presets. Please try again.'),
    ).toBeInTheDocument()
  })
})
