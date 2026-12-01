import type { SessionConfig } from '../../api/types'
import { parametersAreValid } from '../parameters/validation'
import { axisProblem } from '../protocol/generate'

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
