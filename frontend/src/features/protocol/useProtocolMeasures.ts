import { useCatalog } from '../../api/queries'
import type { Measure } from '../../api/types'
import { axisLabel } from '../../components/Plot/axisLabel'
import { useSessionStore } from '../../state/sessionStore'

export interface ProtocolMeasures {
  /** What the user controls: the input measure for displacement control, the output for force. */
  controlled: Measure
  /** What pyMechT works out. */
  computed: Measure
  /** The controlled measure with its unit, e.g. "Cauchy stress (kPa)". */
  controlledLabel: string
  axes: number
}

/** Falls back to the raw id until the catalog has loaded. */
function findMeasure(measures: Measure[] | undefined, id: string): Measure {
  return measures?.find((m) => m.id === id) ?? { id, label: id, quantity: 'dimensionless' }
}

export function useProtocolMeasures(): ProtocolMeasures {
  const experiment = useSessionStore((state) => state.experiment)
  const control = useSessionStore((state) => state.protocol.control)
  const units = useSessionStore((state) => state.units)
  const { data: catalog } = useCatalog()

  const catalogExperiment = catalog?.experiments.find((e) => e.type === experiment.type)
  const input = findMeasure(catalogExperiment?.inputMeasures, experiment.inputMeasure)
  const output = findMeasure(catalogExperiment?.outputMeasures, experiment.outputMeasure)
  const [controlled, computed] = control === 'displacement' ? [input, output] : [output, input]

  return {
    controlled,
    computed,
    controlledLabel: axisLabel(controlled, units),
    axes: experiment.type === 'biaxial' ? 2 : 1,
  }
}
