import { create } from 'zustand'
import type { SessionConfig, SimulateResponse } from '../api/types'

/** A finished run, with the config it ran with so the results can be labelled correctly. */
export interface SimulationRun {
  config: SessionConfig
  response: SimulateResponse
}

interface SimulationState {
  running: boolean
  error: string | null
  /** The last successful run. Kept when a later run fails. */
  result: SimulationRun | null
  start: () => void
  succeed: (run: SimulationRun) => void
  fail: (message: string) => void
  dismissError: () => void
  reset: () => void
}

const initialState = { running: false, error: null, result: null }

/**
 * Kept outside the Simulate page, which unmounts when another section is open, so a run keeps
 * going and its results stay when the user switches sections.
 */
export const useSimulationStore = create<SimulationState>()((set) => ({
  ...initialState,
  start: () => set({ running: true, error: null }),
  succeed: (result) => set({ running: false, error: null, result }),
  fail: (error) => set({ running: false, error }),
  dismissError: () => set({ error: null }),
  reset: () => set(initialState),
}))
