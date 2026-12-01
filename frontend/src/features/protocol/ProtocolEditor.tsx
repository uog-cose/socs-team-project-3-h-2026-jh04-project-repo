import {
  Accordion,
  Alert,
  NumberInput,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Title,
} from '@mantine/core'
import { useEffect, useState } from 'react'

import type { Protocol, ProtocolAxis } from '../../api/types'
import { useSessionStore } from '../../state/sessionStore'
import { MAX_PROTOCOL_POINTS } from './csv'
import { axisProblem, isEquibiaxial } from './generate'
import { useProtocolMeasures } from './useProtocolMeasures'

const AXIS_NAMES = ['x-axis', 'y-axis']

/** NumberInput gives '' while the field is empty; NaN keeps it empty and shows an error. */
const toNumber = (value: number | string) => (value === '' ? NaN : Number(value))

interface AxisRangeProps {
  name: string
  axis: ProtocolAxis
  disabled: boolean
  onChange: (patch: Partial<ProtocolAxis>) => void
}

function AxisRange({ name, axis, disabled, onChange }: AxisRangeProps) {
  const problem = axisProblem(axis)
  const pointsProblem = problem?.startsWith('Points') ? problem : undefined
  const rangeProblem = problem && !pointsProblem ? problem : undefined

  return (
    <SimpleGrid cols={{ base: 1, xs: 3 }}>
      <NumberInput
        label="Start"
        aria-label={`${name} start`}
        value={Number.isNaN(axis.start) ? '' : axis.start}
        onChange={(value) => onChange({ start: toNumber(value) })}
        error={rangeProblem}
        disabled={disabled}
        decimalScale={6}
      />
      <NumberInput
        label="End"
        aria-label={`${name} end`}
        value={Number.isNaN(axis.end) ? '' : axis.end}
        onChange={(value) => onChange({ end: toNumber(value) })}
        error={rangeProblem ? ' ' : undefined}
        disabled={disabled}
        decimalScale={6}
      />
      <NumberInput
        label="Points"
        aria-label={`${name} points`}
        value={Number.isNaN(axis.points) ? '' : axis.points}
        onChange={(value) => onChange({ points: toNumber(value) })}
        error={pointsProblem}
        disabled={disabled}
        allowDecimal={false}
        allowNegative={false}
        min={2}
        max={MAX_PROTOCOL_POINTS}
      />
    </SimpleGrid>
  )
}

interface InitialGuessEditorProps {
  axes: number
  measureLabel: string
  initialGuess: number[] | null | undefined
  onChange: (value: number[] | null) => void
}

function InitialGuessEditor({
  axes,
  measureLabel,
  initialGuess,
  onChange,
}: InitialGuessEditorProps) {
  const [draft ,setDraft] = useState<(number | '')[]>(() => 
    Array.from({ length: axes }, (_, index) => initialGuess?.[index] ?? ''),
  )

  function handleChange(index: number, value: number | string) {
    const next = [...draft]
    next[index] = value === '' ? '' : Number(value)
    setDraft(next)

    const complete = next.every(
      (item) => typeof item === 'number' && Number.isFinite(item)
    )

    onChange(complete ? (next as number[]) : null)
  }

  return(
    <Stack gap="sm">
      <Text size="sm" c="dimmed">
        Enter an initial guess for the computed measure. Leave blank to let the solver choose its default.
      </Text>
      {draft.map((value, index) => (
        <NumberInput
          key={index}
          label={
            axes === 1
              ? `Initial guess (${measureLabel})`
              : `${AXIS_NAMES[index]} initial guess (${measureLabel})`
          }
          value={value}
          onChange={(nextValue) => handleChange(index, nextValue)}
          decimalScale={6}
        />
      ))}
    </Stack>
  )


}

export function ProtocolEditor() {
  const protocol = useSessionStore((state) => state.protocol)
  const setControl = useSessionStore((state) => state.setControl)
  const initialGuess = protocol.initialGuess
  const setProtocol = useSessionStore((state) => state.setProtocol)
  const updateProtocolAxis = useSessionStore((state) => state.updateProtocolAxis)
  const { controlled, computed, controlledLabel, axes } = useProtocolMeasures()

  // Start on when both axes already match, e.g. the defaults.
  const [equibiaxial, setEquibiaxial] = useState(() => isEquibiaxial(protocol.axes))
  useEffect(() => {
  setEquibiaxial(isEquibiaxial(protocol.axes))
  }, [protocol.axes])
  
  const linked = axes === 2 && equibiaxial
  const imported = protocol.values != null

  function handleEquibiaxial(on: boolean) {
    setEquibiaxial(on)
    if (on) setProtocol({ axes: [protocol.axes[0], protocol.axes[0]] })
  }

  function handleAxisChange(index: number, patch: Partial<ProtocolAxis>) {
    if (linked) {
      const axis = { ...protocol.axes[0], ...patch }
      setProtocol({ axes: [axis, axis] })
    } else {
      updateProtocolAxis(index, patch)
    }
  }

  return (
    <Stack gap="md">
      <Title order={3}>Loading</Title>

      <SegmentedControl
        aria-label="Loading control"
        value={protocol.control}
        onChange={(value) => setControl(value as Protocol['control'])}
        data={[
          { label: 'Displacement-controlled', value: 'displacement' },
          { label: 'Force-controlled', value: 'force' },
        ]}
      />
      <Text size="sm" c="dimmed">
        You set: {controlled.label}. pyMechT computes: {computed.label}.
      </Text>

      <Title order={4}>{controlledLabel}</Title>

      {imported && (
        <Alert color="blue">
          An imported protocol is in use, so these ranges are ignored until it is removed.
        </Alert>
      )}

      {axes === 2 && (
        <Switch
          label="Equibiaxial: use the same range on both axes"
          checked={equibiaxial}
          onChange={(event) => handleEquibiaxial(event.currentTarget.checked)}
          disabled={imported}
        />
      )}

      {axes === 1 || linked ? (
        <AxisRange
          name={linked ? 'Both axes' : controlled.label}
          axis={protocol.axes[0]}
          disabled={imported}
          onChange={(patch) => handleAxisChange(0, patch)}
        />
      ) : (
        protocol.axes.map((axis, index) => (
          <Stack key={index} gap={4}>
            <Text size="sm" fw={500}>
              {AXIS_NAMES[index]}
            </Text>
            <AxisRange
              name={AXIS_NAMES[index]}
              axis={axis}
              disabled={imported}
              onChange={(patch) => handleAxisChange(index, patch)}
            />
          </Stack>
        ))
      )}

      {protocol.control === 'force' && (
        <Accordion>
          <Accordion.Item value="advanced">
            <Accordion.Control>Advanced</Accordion.Control>
            <Accordion.Panel>
              <InitialGuessEditor
                axes={axes}
                measureLabel={computed.label}
                initialGuess={initialGuess}
                onChange={(value: number[] | null) =>
                  setProtocol({ initialGuess: value})
                }
              />
            </Accordion.Panel>
          </Accordion.Item>
        </Accordion>
      )}
    </Stack>
  )
}
