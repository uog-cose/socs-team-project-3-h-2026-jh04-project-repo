import { describe, expect, it } from 'vitest'

import type { ParameterRow, SessionConfig } from '../../api/types'
import { initialSession } from '../../state/sessionStore'
import type { SimulationRun } from '../../state/simulationStore'
import { isStale, resultColumns, resultSeries, runProblem } from './results'

const uniaxial: SessionConfig = {
  ...initialSession,
  material: { components: [{ id: 'a', type: 'nh', fiber: null }] },
}

const biaxial: SessionConfig = {
  ...uniaxial,
  experiment: { type: 'biaxial', inputMeasure: 'stretch', outputMeasure: 'cauchy' },
  protocol: { ...uniaxial.protocol, axes: [uniaxial.protocol.axes[0], uniaxial.protocol.axes[0]] },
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

const uniaxialRun: SimulationRun = {
  config: uniaxial,
  response: { input: [[1], [1.1]], output: [[0], [2.5]], log: [], warnings: [] },
}

const biaxialRun: SimulationRun = {
  config: biaxial,
  response: {
    input: [
      [1, 1],
      [1.1, 1.2],
    ],
    output: [
      [0, 0],
      [3, 4],
    ],
    log: [],
    warnings: [],
  },
}

const forceRun: SimulationRun = {
  config: { ...uniaxial, protocol: { ...uniaxial.protocol, control: 'force' } },
  // Force control: the API's input is the stress that was set, its output the computed stretch.
  response: { input: [[0], [5]], output: [[1], [1.2]], log: [], warnings: [] },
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

describe('isStale', () => {
  it('is false for the same settings, whatever the key order', () => {
    const reordered = { ...uniaxial, units: { stress: 'kPa', force: 'N', length: 'mm' } }
    expect(isStale(uniaxialRun, reordered)).toBe(false)
  })

  it('is true once a setting changes', () => {
    expect(isStale(uniaxialRun, { ...uniaxial, units: { ...uniaxial.units, stress: 'MPa' } })).toBe(
      true,
    )
    expect(isStale(uniaxialRun, { ...uniaxial, parameters: [row] })).toBe(true)
  })
})

describe('resultSeries', () => {
  it('draws one curve for a uniaxial run', () => {
    expect(resultSeries(uniaxialRun)).toEqual([
      { name: 'Simulation', x: [1, 1.1], y: [0, 2.5], mode: 'lines' },
    ])
  })

  it('draws one curve per axis for a biaxial run', () => {
    expect(resultSeries(biaxialRun)).toEqual([
      { name: 'x-axis', x: [1, 1.1], y: [0, 3], mode: 'lines' },
      { name: 'y-axis', x: [1, 1.2], y: [0, 4], mode: 'lines' },
    ])
  })

  it('keeps the input measure on x for a force-controlled run', () => {
    expect(resultColumns(forceRun)).toEqual({ input: [[1, 1.2]], output: [[0, 5]] })
    expect(resultSeries(forceRun)[0]).toMatchObject({ x: [1, 1.2], y: [0, 5] })
  })
})
