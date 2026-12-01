import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { useLogStore } from '../../state/logStore'
import { initialSession, useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { ProtocolCsv } from './ProtocolCsv'

const BIAXIAL = { type: 'biaxial' as const, inputMeasure: 'stretch', outputMeasure: 'cauchy' }

function csvFile(text: string, name = 'protocol.csv') {
  const file = new File([text], name, { type: 'text/csv' })
  return Object.assign(file, { text: async () => text })
}

async function upload(text: string) {
  const user = userEvent.setup()
  const { container } = renderWithProviders(<ProtocolCsv />)
  await user.upload(container.querySelector('input[type="file"]')!, csvFile(text))
  return user
}

const protocol = () => useSessionStore.getState().protocol

describe('ProtocolCsv', () => {
  beforeEach(() => {
    useSessionStore.getState().reset()
    useLogStore.getState().clear()
  })

  it('imports the chosen column as the protocol', async () => {
    const user = await upload('time,stretch\n0,1.0\n1,1.1\n2,1.2\n')

    expect(await screen.findByText(/protocol.csv: 3 rows/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Use these columns' }))

    expect(protocol().values).toEqual([[1], [1.1], [1.2]])
    expect(screen.getByText(/3 points from protocol.csv \(stretch\)/)).toBeInTheDocument()
  })

  it('lets the user pick a different column', async () => {
    const user = await upload('stretch_a,stretch_b\n1.0,1.2\n1.1,1.3\n')

    await user.click(await screen.findByRole('combobox', { name: 'Stretch' }))
    await user.click(await screen.findByRole('option', { name: 'stretch_a' }))
    await user.click(screen.getByRole('button', { name: 'Use these columns' }))

    expect(protocol().values).toEqual([[1], [1.1]])
  })

  it('imports two columns for biaxial', async () => {
    useSessionStore.getState().setExperiment(BIAXIAL)
    const user = await upload('x,y\n1,1\n1.1,1.2\n')

    await user.click(await screen.findByRole('button', { name: 'Use these columns' }))

    expect(protocol().values).toEqual([
      [1, 1],
      [1.1, 1.2],
    ])
    expect(useSessionStore.getState().protocolSource?.columns).toEqual(['x', 'y'])
  })

  it('shows a clear error when a biaxial file has only one column', async () => {
    useSessionStore.getState().setExperiment(BIAXIAL)
    await upload('stretch\n1\n1.1\n')

    expect(await screen.findByText('Import failed')).toBeInTheDocument()
    expect(
      screen.getByText(/two columns of numbers, one per axis, but this file has 1/),
    ).toBeInTheDocument()
    expect(protocol().values).toBeNull()
    expect(useLogStore.getState().entries.at(-1)?.level).toBe('error')
  })

  it('does not offer a time column, even for biaxial', async () => {
    useSessionStore.getState().setExperiment(BIAXIAL)
    await upload('time,stretch\n0,1\n1,1.1\n')

    expect(await screen.findByText(/but this file has 1. "time" looks like/)).toBeInTheDocument()
    expect(protocol().values).toBeNull()
  })

  it('removes the imported protocol', async () => {
    const user = await upload('stretch\n1\n1.1\n')
    await user.click(await screen.findByRole('button', { name: 'Use these columns' }))

    await user.click(screen.getByRole('button', { name: 'Remove imported protocol' }))

    expect(protocol().values).toBeNull()
    expect(protocol().axes).toEqual(initialSession.protocol.axes)
  })

  it('drops imported points when the experiment changes', async () => {
    const user = await upload('stretch\n1\n1.1\n')
    await user.click(await screen.findByRole('button', { name: 'Use these columns' }))

    useSessionStore.getState().setExperiment(BIAXIAL)

    expect(protocol().values).toBeNull()
    expect(useSessionStore.getState().protocolSource).toBeNull()
  })
})
