import { describe, expect, it } from 'vitest'

import type { ParameterRow, SessionConfig } from '../../api/types'
import { initialSession } from '../../state/sessionStore'
import { runProblem } from './results'

const uniaxial: SessionConfig = {
  ...initialSession,
  material: { components: [{ id: 'a', type: 'nh', fiber: null }] },
}

const row: ParameterRow = {
  key: 'mu_0',
  base: 'mu',
  componentId: 'a',
  group: 'material',
  label: 'Shear modulus',
  value: 1,
  lower: 0,
  upper: 10,
  fixed: false,
}

describe('runProblem', () => {
  it('accepts a complete config', () => {
    expect(runProblem(uniaxial)).toBeNull()
  })

  it('needs at least one material component', () => {
    expect(runProblem(initialSession)).toBe(
      'Add at least one material component on the Material page.',
    )
  })

  it('rejects parameters outside their bounds', () => {
    expect(runProblem({ ...uniaxial, parameters: [{ ...row, value: 20 }] })).toBe(
      'Some parameters are outside their bounds. Fix them on the Parameters page.',
    )
  })

  it('rejects an incomplete loading range', () => {
    const protocol = { ...uniaxial.protocol, axes: [{ start: 1, end: NaN, points: 10 }] }
    expect(runProblem({ ...uniaxial, protocol })).toBe(
      'The loading range is incomplete. Fix it on the Protocol page.',
    )
  })

  it('ignores the range when an imported protocol is in use', () => {
    const protocol = {
      ...uniaxial.protocol,
      axes: [{ start: 1, end: NaN, points: 10 }],
      values: [[1], [1.1]],
    }
    expect(runProblem({ ...uniaxial, protocol })).toBeNull()
  })
})
