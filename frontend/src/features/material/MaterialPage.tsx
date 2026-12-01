import { Select, Stack, Text, Title } from '@mantine/core'

import { useCatalog } from '../../api/queries'
import { useSessionStore } from '../../state/sessionStore'
import { Equation } from '../../components/Equation'
import { ComponentList } from './ComponentList'

export function MaterialPage() {
  const { data: catalog, isPending, isError } = useCatalog()

  const components = useSessionStore((state) => state.material.components)
  const setComponents = useSessionStore((state) => state.setComponents)
  const experimentType = useSessionStore((state) => state.experiment.type)

  const selectedPreset = catalog?.presets.find(
    (preset) =>
      preset.components.length === components.length &&
      preset.components.every((type, index) => type === components[index]?.type),
  )

  const referenceAxis =
    catalog?.experiments.find((experiment) => experiment.type === experimentType)
      ?.fiberReferenceAxis ?? 'x'

  function handlePresetChange(presetId: string | null) {
    if (!presetId || !catalog) return

    const preset = catalog.presets.find((item) => item.id === presetId)

    if (preset) {
      setComponents(preset.components)
    }
  }

  return (
    <Stack gap="md">
      <Title order={2}>Material configuration</Title>

      <Text c="dimmed">
        Start from a preset, or add, remove and reorder the strain-energy components yourself.
      </Text>

      {isPending && <Text>Loading material presets...</Text>}

      {isError && <Text c="red">Could not load material presets. Please try again.</Text>}

      {catalog && (
        <Select
          label="Material preset"
          placeholder="Choose a preset"
          data={catalog.presets.map((preset) => ({
            value: preset.id,
            label: preset.name,
          }))}
          value={selectedPreset?.id ?? null}
          onChange={handlePresetChange}
          disabled={catalog.presets.length === 0}
        />
      )}

      <Title order={3}>Current components</Title>

      <ComponentList materials={catalog?.materials ?? []} referenceAxis={referenceAxis} />

      {components.length > 0 && (
        <>
          <Title order={3}>Total strain-energy function</Title>

          <Equation
            latex={`\\Psi_{\\mathrm{total}} = ${components
              .map((_, index) => `\\Psi_{${index + 1}}`)
              .join(' + ')}`}
          />
        </>
      )}
    </Stack>
  )
}
