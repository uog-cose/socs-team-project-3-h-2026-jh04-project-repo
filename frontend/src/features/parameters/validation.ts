import type { ParameterRow } from '../../api/types'

/** Returns what is wrong with a parameter row, or null if it is valid. */
export function parameterProblem(row: ParameterRow): string | null {
  if (row.lower > row.upper) return 'Lower bound is above the upper bound'
  if (row.value < row.lower || row.value > row.upper) {
    return `Must be between ${row.lower} and ${row.upper}`
  }
  return null
}

/** True when every row is valid, e.g. to decide whether a simulation can run. */
export function parametersAreValid(rows: ParameterRow[]): boolean {
  return rows.every((row) => parameterProblem(row) === null)
}
