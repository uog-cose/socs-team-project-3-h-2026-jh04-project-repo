import { describe, expect, it } from 'vitest'

import type { Protocol } from '../../api/types'
import { axisProblem, generatePoints, isEquibiaxial, linspace } from './generate'

const protocol = (patch: Partial<Protocol>): Protocol => ({
  control: 'displacement',
  axes: [{ start: 1, end: 1.2, points: 3 }],
  initialGuess: null,
  values: null,
  ...patch,
})

describe('linspace', () => {
  it('includes both ends, evenly spaced', () => {
    expect(linspace(1, 2, 5)).toEqual([1, 1.25, 1.5, 1.75, 2])
  })

  it('can go down', () => {
    expect(linspace(2, 1, 3)).toEqual([2, 1.5, 1])
  })
})

describe('generatePoints', () => {
  it('gives one column for one axis', () => {
    const { rows, truncatedTo } = generatePoints(protocol({}))
    expect(rows.map(([x]) => x)).toEqual([1, 1.1, 1.2].map((n) => expect.closeTo(n)))
    expect(truncatedTo).toBeNull()
  })

  it('gives one column per biaxial axis', () => {
    const { rows } = generatePoints(
      protocol({
        axes: [
          { start: 1, end: 1.2, points: 3 },
          { start: 1, end: 1.1, points: 3 },
        ],
      }),
    )
    expect(rows).toHaveLength(3)
    expect(rows[2]).toEqual([expect.closeTo(1.2), expect.closeTo(1.1)])
  })

  it('cuts to the shortest axis and says so, like the backend', () => {
    const { rows, truncatedTo } = generatePoints(
      protocol({
        axes: [
          { start: 1, end: 1.4, points: 5 },
          { start: 1, end: 1.2, points: 3 },
        ],
      }),
    )
    expect(rows).toHaveLength(3)
    expect(truncatedTo).toBe(3)
  })

  it('uses imported values instead of the ranges', () => {
    expect(generatePoints(protocol({ values: [[1], [1.5]] })).rows).toEqual([[1], [1.5]])
  })
})

describe('axisProblem', () => {
  it('accepts a normal range', () => {
    expect(axisProblem({ start: 1, end: 1.3, points: 20 })).toBeNull()
  })

  it('needs a start and end', () => {
    expect(axisProblem({ start: NaN, end: 1.3, points: 20 })).toBe('Enter a start and end')
  })

  it.each([1, 1001, 2.5, NaN])('rejects %s points', (points) => {
    expect(axisProblem({ start: 1, end: 1.3, points })).toMatch(/^Points must be/)
  })
})

describe('isEquibiaxial', () => {
  const axis = { start: 1, end: 1.3, points: 20 }

  it('is true only when both axes match', () => {
    expect(isEquibiaxial([axis, { ...axis }])).toBe(true)
    expect(isEquibiaxial([axis, { ...axis, end: 1.2 }])).toBe(false)
    expect(isEquibiaxial([axis])).toBe(false)
  })
})
