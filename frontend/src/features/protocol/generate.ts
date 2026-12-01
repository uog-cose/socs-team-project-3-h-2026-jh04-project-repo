import type { Protocol, ProtocolAxis } from '../../api/types'

import { MAX_PROTOCOL_POINTS } from './csv'

/** Evenly spaced values from start to end, like numpy.linspace. */
export function linspace(start: number, end: number, points: number): number[] {
  if (points < 2) return [start]
  return Array.from({ length: points }, (_, i) => start + ((end - start) * i) / (points - 1))
}

export interface GeneratedPoints {
  /** One row per point, with one value per axis. */
  rows: number[][]
  /** Set when the axes have different point counts and only the first rows of each are used. */
  truncatedTo: number | null
}

/**
 * The input points the backend will run, matching protocol_input in simulation.py:
 * imported values if there are any, otherwise each axis range, cut to the shortest axis.
 */
export function generatePoints(protocol: Protocol): GeneratedPoints {
  if (protocol.values) return { rows: protocol.values, truncatedTo: null }
  const ranges = protocol.axes.map((axis) => linspace(axis.start, axis.end, axis.points))
  const count = Math.min(...ranges.map((values) => values.length))
  return {
    rows: Array.from({ length: count }, (_, i) => ranges.map((values) => values[i])),
    truncatedTo: ranges.some((values) => values.length !== count) ? count : null,
  }
}

/** What is wrong with an axis range, or null if the backend will accept it. */
export function axisProblem(axis: ProtocolAxis): string | null {
  if (!Number.isFinite(axis.start) || !Number.isFinite(axis.end)) return 'Enter a start and end'
  if (!Number.isInteger(axis.points) || axis.points < 2 || axis.points > MAX_PROTOCOL_POINTS) {
    return `Points must be a whole number from 2 to ${MAX_PROTOCOL_POINTS}`
  }
  return null
}

/** True when both biaxial axes have the same range. */
export function isEquibiaxial(axes: ProtocolAxis[]): boolean {
  const [x, y] = axes
  return !!x && !!y && x.start === y.start && x.end === y.end && x.points === y.points
}
