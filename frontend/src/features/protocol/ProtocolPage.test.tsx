import { fireEvent, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { ProtocolPage } from './ProtocolPage'

const BIAXIAL = { type: 'biaxial' as const, inputMeasure: 'stretch', outputMeasure: 'cauchy' }
const session = () => useSessionStore.getState()

function setField(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

const previewRows = () =>
  within(screen.getByRole('table', { name: 'Generated input values' }))
    .getAllByRole('row')
    .slice(1)
    .map((row) =>
      within(row)
        .getAllByRole('cell')
        .slice(1)
        .map((cell) => cell.textContent),
    )

describe('ProtocolPage', () => {
  beforeEach(() => session().reset())

  describe('control', () => {
    it('labels the range with the input measure for displacement control', async () => {
      renderWithProviders(<ProtocolPage />)
      expect(await screen.findByRole('heading', { name: 'Stretch' })).toBeInTheDocument()
      expect(
        screen.getByText('You set: Stretch. pyMechT computes: Cauchy stress.'),
      ).toBeInTheDocument()
    })

    it('labels the range with the output measure and its unit for force control', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ProtocolPage />)
      await user.click(screen.getByText('Force-controlled'))

      expect(session().protocol.control).toBe('force')
      expect(await screen.findByRole('heading', { name: 'Cauchy stress (kPa)' })).toBeVisible()
    })

    it('follows a change of measures and units', async () => {
      session().setMeasures({ inputMeasure: 'deltal' })
      session().setUnits({ length: 'cm' })
      renderWithProviders(<ProtocolPage />)
      expect(await screen.findByRole('heading', { name: 'Change in length (cm)' })).toBeVisible()
    })

    it('clears imported points when the control changes', async () => {
      session().importProtocol([[1], [1.1]], { fileName: 'a.csv', columns: ['stretch'] })
      session().setControl('force')
      expect(session().protocol.values).toBeNull()
      expect(session().protocolSource).toBeNull()
    })

    it('saves the initial guess for force-controlled runs', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ProtocolPage />)

      await user.click(screen.getByText('Force-controlled'))
      await user.click(screen.getByRole('button', { name: 'Advanced' }))

      setField('Initial guess (Stretch)', '1.1')

      expect(session().protocol.initialGuess).toEqual([1.1])
    })
  })

  describe('ranges', () => {
    it('saves start, end and points', () => {
      renderWithProviders(<ProtocolPage />)
      setField('stretch start', '1.1')
      setField('stretch end', '1.5')
      setField('stretch points', '5')
      expect(session().protocol.axes).toEqual([{ start: 1.1, end: 1.5, points: 5 }])
    })

    it('shows an error for too few points and hides the preview', () => {
      renderWithProviders(<ProtocolPage />)
      setField('stretch points', '1')
      expect(screen.getByText('Points must be a whole number from 2 to 1000')).toBeInTheDocument()
      expect(screen.getByText('Fix the range above to see the input values.')).toBeInTheDocument()
    })

    it('disables the ranges while an imported protocol is in use', () => {
      session().importProtocol([[1], [1.1]], { fileName: 'a.csv', columns: ['stretch'] })
      renderWithProviders(<ProtocolPage />)
      expect(screen.getByLabelText('stretch start')).toBeDisabled()
      expect(screen.getByText(/these ranges are ignored/)).toBeInTheDocument()
      expect(previewRows()).toEqual([['1'], ['1.1']])
    })
  })

  describe('biaxial', () => {
    beforeEach(() => session().setExperiment(BIAXIAL))

    it('starts equibiaxial, with one range that sets both axes', () => {
      renderWithProviders(<ProtocolPage />)
      expect(screen.getByRole('switch', { name: /Equibiaxial/ })).toBeChecked()

      setField('Both axes end', '1.2')
      expect(session().protocol.axes.map((a) => a.end)).toEqual([1.2, 1.2])
    })

    it('gives one range per axis when equibiaxial is off', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ProtocolPage />)
      await user.click(screen.getByRole('switch', { name: /Equibiaxial/ }))

      setField('y-axis end', '1.1')
      setField('y-axis points', '20')
      expect(session().protocol.axes[0].end).toBe(1.3)
      expect(session().protocol.axes[1].end).toBe(1.1)
    })

    it('copies the x-axis range to y when equibiaxial is turned back on', async () => {
      const user = userEvent.setup()
      session().updateProtocolAxis(1, { end: 1.1 })
      renderWithProviders(<ProtocolPage />)
      const toggle = screen.getByRole('switch', { name: /Equibiaxial/ })
      expect(toggle).not.toBeChecked()

      await user.click(toggle)
      expect(session().protocol.axes[1]).toEqual(session().protocol.axes[0])
    })

    it('previews two columns and warns when the point counts differ', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ProtocolPage />)
      await user.click(screen.getByRole('switch', { name: /Equibiaxial/ }))
      setField('x-axis points', '3')
      setField('y-axis points', '2')

      expect(screen.getByRole('columnheader', { name: 'x-axis' })).toBeInTheDocument()
      expect(screen.getByRole('columnheader', { name: 'y-axis' })).toBeInTheDocument()
      expect(previewRows()).toEqual([
        ['1', '1'],
        ['1.15', '1.3'],
      ])
      expect(screen.getByText(/only the first 2 of each will be used/)).toBeInTheDocument()
    })

    it('saves an initial guess for each axis in force-controlled mode', async () => {
      const user = userEvent.setup()
      renderWithProviders(<ProtocolPage />)

      await user.click(screen.getByText('Force-controlled'))
      await user.click(screen.getByRole('button', { name: 'Advanced' }))

      setField('x-axis initial guess (Stretch)', '1.1')
      setField('y-axis initial guess (Stretch)', '1.2')

      expect(session().protocol.initialGuess).toEqual([1.1, 1.2])
    })
  })

  it('previews the generated input values', () => {
    session().updateProtocolAxis(0, { start: 1, end: 1.2, points: 3 })
    renderWithProviders(<ProtocolPage />)
    expect(screen.getByText('3 points.')).toBeInTheDocument()
    expect(previewRows()).toEqual([['1'], ['1.1'], ['1.2']])
  })
})
