import { describe, expect, it } from 'vitest'

import type { ParameterRow } from '../../api/types'
import { parameterProblem, parametersAreValid } from './validation'

const row: ParameterRow = {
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

describe('parameterProblem', () => {
  it('accepts a value inside its bounds, including the bounds themselves', () => {
    expect(parameterProblem(row)).toBeNull()
    expect(parameterProblem({ ...row, value: 0 })).toBeNull()
    expect(parameterProblem({ ...row, value: 10 })).toBeNull()
  })

  it('rejects a value outside its bounds', () => {
    expect(parameterProblem({ ...row, value: 11 })).toBe('Must be between 0 and 10')
    expect(parameterProblem({ ...row, value: -1 })).toBe('Must be between 0 and 10')
  })

  it('rejects a lower bound above the upper bound', () => {
    expect(parameterProblem({ ...row, lower: 20 })).toBe('Lower bound is above the upper bound')
  })
})

describe('parametersAreValid', () => {
  it('is true only when every row is valid', () => {
    expect(parametersAreValid([row, { ...row, key: 'mu_1' }])).toBe(true)
    expect(parametersAreValid([row, { ...row, key: 'mu_1', value: 99 }])).toBe(false)
    expect(parametersAreValid([])).toBe(true)
  })
})
