import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import type { ParameterRow } from '../../api/types'
import { initialSession, useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { ParameterTable } from './ParameterTable'

const length: ParameterRow = {
  key: 'L0',
  base: 'L0',
  componentId: null,
  group: 'geometry',
  label: 'Initial length',
  value: 1,
  fixed: true,
  lower: 0.001,
  upper: 1000,
}

const mu: ParameterRow = {
  key: 'mu_0',
  base: 'mu',
  componentId: 'c1',
  group: 'material',
  label: 'Shear modulus',
  value: 1,
  fixed: false,
  lower: 0,
  upper: 10,
}

const muRow = () => useSessionStore.getState().parameters.find((p) => p.key === 'mu_0')!

describe('ParameterTable', () => {
  beforeEach(() => {
    useSessionStore.setState({
      ...initialSession,
      material: { components: [{ id: 'c1', type: 'nh', fiber: null }] },
      parameters: [length, mu],
    })
  })

  it('groups geometry and each material component under their own heading', async () => {
    renderWithProviders(<ParameterTable />)
    expect(screen.getByRole('heading', { name: 'Geometry' })).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Component 1: Neo-Hookean' }),
    ).toBeInTheDocument()
    expect(screen.getByText('L0')).toBeInTheDocument()
    expect(screen.getByText('mu_0')).toBeInTheDocument()
  })

  it('saves an edited value to the session', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ParameterTable />)
    const input = screen.getByLabelText('Shear modulus value')
    await user.clear(input)
    await user.type(input, '2.5')
    expect(muRow().value).toBe(2.5)
  })

  it('saves edited bounds to the session', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ParameterTable />)
    const upper = screen.getByLabelText('Shear modulus upper bound')
    await user.clear(upper)
    await user.type(upper, '50')
    expect(muRow().upper).toBe(50)
  })

  it('shows an error when a value is outside its bounds', () => {
    useSessionStore.setState({ parameters: [length, { ...mu, value: 99 }] })
    renderWithProviders(<ParameterTable />)
    expect(screen.getByText('Must be between 0 and 10')).toBeInTheDocument()
  })

  it('shows an error when the lower bound is above the upper bound', () => {
    useSessionStore.setState({ parameters: [length, { ...mu, lower: 20, upper: 10 }] })
    renderWithProviders(<ParameterTable />)
    expect(screen.getByText('Lower bound is above the upper bound')).toBeInTheDocument()
  })

  it('shows no error for a value on its bounds', () => {
    useSessionStore.setState({ parameters: [length, { ...mu, value: 10 }] })
    renderWithProviders(<ParameterTable />)
    expect(screen.queryByText(/Must be between/)).not.toBeInTheDocument()
  })

  it('shows the error as soon as an edit puts the value out of bounds', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ParameterTable />)
    const input = screen.getByLabelText('Shear modulus value')
    await user.clear(input)
    await user.type(input, '11')
    expect(screen.getByText('Must be between 0 and 10')).toBeInTheDocument()
  })

  it('toggles whether a parameter is fixed', async () => {
    const user = userEvent.setup()
    renderWithProviders(<ParameterTable />)
    await user.click(screen.getByLabelText('Shear modulus fixed'))
    expect(muRow().fixed).toBe(true)
  })

  it('asks for a material when there are no components', () => {
    useSessionStore.setState({ material: { components: [] }, parameters: [length] })
    renderWithProviders(<ParameterTable />)
    expect(
      screen.getByText('Add a material on the Material page to see its parameters.'),
    ).toBeInTheDocument()
  })
})
