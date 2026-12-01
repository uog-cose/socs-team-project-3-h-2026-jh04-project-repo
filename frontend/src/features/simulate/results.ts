import type { Catalog, Measure, SessionConfig } from '../../api/types'
import { axisLabel } from '../../components/Plot/axisLabel'
import type { PlotSeries } from '../../components/Plot/types'
import type { SimulationRun } from '../../state/simulationStore'
import { parametersAreValid } from '../parameters/validation'
import { axisProblem } from '../protocol/generate'

const AXIS_NAMES = ['x-axis', 'y-axis']

/** What stops the config from being run, or null if it can be sent to POST /simulate. */
export function runProblem(config: SessionConfig): string | null {
  if (config.material.components.length === 0) {
    return 'Add at least one material component on the Material page.'
  }
  if (!parametersAreValid(config.parameters)) {
    return 'Some parameters are outside their bounds. Fix them on the Parameters page.'
  }
  if (!config.protocol.values && config.protocol.axes.some((axis) => axisProblem(axis))) {
    return 'The loading range is incomplete. Fix it on the Protocol page.'
  }
  return null
}

/** Deep equality for plain JSON-like values, ignoring key order. */
function isEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false
  if (Array.isArray(a) !== Array.isArray(b)) return false
  const keysA = Object.keys(a)
  const keysB = Object.keys(b)
  return (
    keysA.length === keysB.length &&
    keysA.every((key) =>
      isEqual((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key]),
    )
  )
}

/** True when the settings have changed since the run, so its results are out of date. */
export function isStale(run: SimulationRun, current: SessionConfig): boolean {
  return !isEqual(run.config, current)
}

/** The experiment's input and output measures, falling back to the raw id if they're unknown. */
export function runMeasures(
  run: SimulationRun,
  catalog: Catalog | undefined,
): { input: Measure; output: Measure } {
  const { experiment } = run.config
  const entry = catalog?.experiments.find((e) => e.type === experiment.type)
  const find = (measures: Measure[] | undefined, id: string): Measure =>
    measures?.find((m) => m.id === id) ?? { id, label: id, quantity: 'dimensionless' }
  return {
    input: find(entry?.inputMeasures, experiment.inputMeasure),
    output: find(entry?.outputMeasures, experiment.outputMeasure),
  }
}

/** Turns N rows of one value per axis into one array of N values per axis. */
function byAxis(rows: number[][], axes: number): number[][] {
  return Array.from({ length: axes }, (_, axis) => rows.map((row) => row[axis]))
}

/**
 * The results per axis, as the experiment's input measure (e.g. stretch) and output measure
 * (e.g. stress). The API returns what was controlled as `input` and what pyMechT computed as
 * `output`, so the two swap for force-controlled runs.
 */
export function resultColumns(run: SimulationRun): { input: number[][]; output: number[][] } {
  const { config, response } = run
  const axes = config.experiment.type === 'biaxial' ? 2 : 1
  const controlled = byAxis(response.input, axes)
  const computed = byAxis(response.output, axes)
  return config.protocol.control === 'displacement'
    ? { input: controlled, output: computed }
    : { input: computed, output: controlled }
}

/** One curve per axis, with the input measure on x and the output measure on y. */
export function resultSeries(run: SimulationRun): PlotSeries[] {
  const { input, output } = resultColumns(run)
  return input.map((x, axis) => ({
    name: input.length > 1 ? AXIS_NAMES[axis] : 'Simulation',
    x,
    y: output[axis],
    mode: 'lines',
  }))
}

/** A column header such as "Stretch" or, for biaxial, "Cauchy stress x-axis (kPa)". */
function columnLabel(run: SimulationRun, measure: Measure, axis: number, axes: number): string {
  const label = axes > 1 ? `${measure.label} ${AXIS_NAMES[axis]}` : measure.label
  return axisLabel({ ...measure, label }, run.config.units)
}

function csvCell(text: string): string {
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

/** The results as CSV: the input measure for each axis, then the output measure for each axis. */
export function resultsToCsv(run: SimulationRun, measures: { input: Measure; output: Measure }) {
  const { input, output } = resultColumns(run)
  const axes = input.length
  const header = [
    ...input.map((_, axis) => columnLabel(run, measures.input, axis, axes)),
    ...output.map((_, axis) => columnLabel(run, measures.output, axis, axes)),
  ]
  const rows = run.response.input.map((_, i) => [
    ...input.map((values) => values[i]),
    ...output.map((values) => values[i]),
  ])
  const lines = [header.map(csvCell).join(','), ...rows.map((row) => row.map(String).join(','))]
  return `${lines.join('\n')}\n`
}
