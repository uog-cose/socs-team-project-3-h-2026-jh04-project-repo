import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import type { FiberConfig } from '../../api/types'
import { renderWithProviders } from '../../test/render'
import { FiberDirection } from './FiberDirection'

function renderFiber(fiber: FiberConfig | null) {
  const onChange = vi.fn()
  renderWithProviders(<FiberDirection fiber={fiber} referenceAxis="x" onChange={onChange} />)
  return onChange
}

describe('FiberDirection', () => {
  it('starts as a single fiber along the reference axis', () => {
    renderFiber(null)
    expect(screen.getByLabelText('Angle from x axis (degrees)')).toHaveValue('0')
    expect(screen.getByText('One fiber direction at 0°')).toBeInTheDocument()
    expect(
      screen.getByRole('img', { name: 'Fiber direction at 0 degrees from the x axis' }),
    ).toBeInTheDocument()
  })

  it('switches to a symmetric pair and keeps the angle', async () => {
    const onChange = renderFiber({ mode: 'single', angleDeg: 30 })
    await userEvent.setup().click(screen.getByText('Symmetric ± pair'))
    expect(onChange).toHaveBeenCalledWith({ mode: 'symmetric', angleDeg: 30 })
  })

  it('sends a new angle and keeps the mode', () => {
    const onChange = renderFiber({ mode: 'symmetric', angleDeg: 30 })
    fireEvent.change(screen.getByLabelText('Angle from x axis (degrees)'), {
      target: { value: '45' },
    })
    expect(onChange).toHaveBeenLastCalledWith({ mode: 'symmetric', angleDeg: 45 })
  })

  it('draws two lines and describes both angles for a symmetric pair', () => {
    renderFiber({ mode: 'symmetric', angleDeg: 40 })
    expect(screen.getByText('Two symmetric fiber directions at +40° and -40°')).toBeInTheDocument()
    // Two dashed/faint reference axes plus two fiber lines.
    expect(screen.getByRole('img').querySelectorAll('line')).toHaveLength(4)
  })
})
