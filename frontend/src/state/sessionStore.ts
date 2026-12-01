import { create } from 'zustand'
import type {
  ExperimentConfig,
  FiberConfig,
  ParameterRow,
  Protocol,
  ProtocolAxis,
  SessionConfig,
  UnitLabels,
} from '../api/types'

export interface SessionActions {
  addComponent: (type: string) => string
  removeComponent: (id: string) => void
  moveComponent: (from: number, to: number) => void
  setComponentType: (id: string, type: string) => void
  /** Replaces the whole component list, e.g. from a preset. */
  setComponents: (types: string[]) => void
  setFiber: (id: string, fiber: FiberConfig | null) => void
  setExperiment: (experiment: ExperimentConfig) => void
  setMeasures: (measures: Partial<Omit<ExperimentConfig, 'type'>>) => void
  setParameters: (rows: ParameterRow[]) => void
  updateParameter: (key: string, patch: Partial<Omit<ParameterRow, 'key'>>) => void
  setProtocol: (patch: Partial<Protocol>) => void
  /** Switches between displacement and force control, which changes what the ranges mean. */
  setControl: (control: Protocol['control']) => void
  updateProtocolAxis: (index: number, patch: Partial<ProtocolAxis>) => void
  /** Uses explicit protocol points, e.g. from a CSV, instead of the axis ranges. */
  importProtocol: (values: number[][], source: ProtocolSource) => void
  /** Goes back to the axis ranges. */
  clearImportedProtocol: () => void
  setUnits: (patch: Partial<UnitLabels>) => void
  reset: () => void
}

/** Where imported protocol points came from. Shown in the UI only, not sent to the API. */
export interface ProtocolSource {
  fileName: string
  columns: string[]
}

export type SessionState = SessionConfig & {
  protocolSource: ProtocolSource | null
} & SessionActions

const defaultAxis: ProtocolAxis = { start: 1, end: 1.3, points: 20 }

function getDefaultAxes(experimentType: ExperimentConfig['type'], measure: string): ProtocolAxis[] {
  if (experimentType === 'uniaxial') {
    switch (measure) {
      case 'stretch':
        return [{ start: 1, end: 1.3, points: 20 }]
      case 'strain':
        return [{ start: 0, end: 0.09, points: 20 }]
      case 'deltal':
        return [{ start: 0, end: 0.3, points: 20 }]
      case 'length':
        return [{ start: 1, end: 1.2, points: 20 }]
    }
  }

  if (experimentType === 'biaxial' && measure === 'stretch') {
    return [
      { start: 1, end: 1.1, points: 20 },
      { start: 1, end: 1.3, points: 20 },
    ]
  }

  if (experimentType === 'tube' && measure === 'radius') {
    return [{ start: 9, end: 12, points: 20 }]
  }

  return [defaultAxis]
}

export const initialSession: SessionConfig = {
  material: { components: [] },
  experiment: { type: 'uniaxial', inputMeasure: 'stretch', outputMeasure: 'cauchy' },
  parameters: [],
  protocol: { control: 'displacement', axes: [defaultAxis], initialGuess: null, values: null },
  units: { length: 'mm', force: 'N', stress: 'kPa' },
}

let nextId = 0
const createId = () => `c${Date.now().toString(36)}${(nextId++).toString(36)}`

/** Biaxial runs need one protocol range per axis; everything else needs one. 
function resizeAxes(axes: ProtocolAxis[], count: number): ProtocolAxis[] {
  if (axes.length === count) return axes
  return Array.from({ length: count }, (_, i) => axes[i] ?? axes[0] ?? defaultAxis)
}
*/

export const useSessionStore = create<SessionState>()((set) => ({
  ...initialSession,
  protocolSource: null,

  addComponent: (type) => {
    const id = createId()
    set((s) => ({
      material: { components: [...s.material.components, { id, type, fiber: null }] },
    }))
    return id
  },

  removeComponent: (id) =>
    set((s) => ({
      material: { components: s.material.components.filter((c) => c.id !== id) },
    })),

  moveComponent: (from, to) =>
    set((s) => {
      const components = [...s.material.components]
      if (from < 0 || from >= components.length || to < 0 || to >= components.length) return s
      const [moved] = components.splice(from, 1)
      components.splice(to, 0, moved)
      return { material: { components } }
    }),

  setComponentType: (id, type) =>
    set((s) => ({
      material: {
        components: s.material.components.map((c) =>
          c.id === id ? { ...c, type, fiber: null } : c,
        ),
      },
    })),

  setComponents: (types) =>
    set({ material: { components: types.map((type) => ({ id: createId(), type, fiber: null })) } }),

  setFiber: (id, fiber) =>
    set((s) => ({
      material: {
        components: s.material.components.map((c) => (c.id === id ? { ...c, fiber } : c)),
      },
    })),

  setExperiment: (experiment) =>
    set((s) => {
      const controlledMeasure =
        s.protocol.control === 'displacement' ? experiment.inputMeasure : experiment.outputMeasure

      return {
        experiment,
        protocol: {
          ...s.protocol,
          axes: getDefaultAxes(experiment.type, controlledMeasure),
          initialGuess: null,
          // Imported points belong to the old experiment's axes and measures.
          values: null,
        },
        protocolSource: null,
      }
    }),

  setMeasures: (measures) =>
    set((s) => {
      const experiment = { ...s.experiment, ...measures }

      const controlledMeasure =
        s.protocol.control === 'displacement' ? experiment.inputMeasure : experiment.outputMeasure

      const previousControlledMeasure =
        s.protocol.control === 'displacement'
          ? s.experiment.inputMeasure
          : s.experiment.outputMeasure

      const axes =
        controlledMeasure !== previousControlledMeasure
          ? getDefaultAxes(experiment.type, controlledMeasure)
          : s.protocol.axes

      return {
        experiment,
        protocol: {
          ...s.protocol,
          axes,
        },
      }
    }),

  setParameters: (parameters) => set({ parameters }),

  updateParameter: (key, patch) =>
    set((s) => ({
      parameters: s.parameters.map((p) => (p.key === key ? { ...p, ...patch } : p)),
    })),

  setProtocol: (patch) => set((s) => ({ protocol: { ...s.protocol, ...patch } })),

  setControl: (control) =>
    set((s) =>
      s.protocol.control === control
        ? s
        : {
            // Imported points and the initial guess were in the other control's measure.
            protocol: { ...s.protocol, control, initialGuess: null, values: null },
            protocolSource: null,
          },
    ),

  updateProtocolAxis: (index, patch) =>
    set((s) => ({
      protocol: {
        ...s.protocol,
        axes: s.protocol.axes.map((a, i) => (i === index ? { ...a, ...patch } : a)),
      },
    })),

  importProtocol: (values, source) =>
    set((s) => ({ protocol: { ...s.protocol, values }, protocolSource: source })),

  clearImportedProtocol: () =>
    set((s) => ({ protocol: { ...s.protocol, values: null }, protocolSource: null })),

  setUnits: (patch) => set((s) => ({ units: { ...s.units, ...patch } })),

  reset: () => set({ ...initialSession, protocolSource: null }),
}))

/** The plain session config, without the store's actions, e.g. for POST /simulate. */
export function selectSessionConfig(s: SessionState): SessionConfig {
  const { material, experiment, parameters, protocol, units } = s
  return { material, experiment, parameters, protocol, units }
}
