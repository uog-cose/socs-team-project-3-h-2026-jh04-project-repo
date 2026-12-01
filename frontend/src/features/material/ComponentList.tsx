import { ActionIcon, Button, Card, Code, Group, Menu, Select, Stack, Text } from '@mantine/core'
import { IconArrowDown, IconArrowUp, IconPlus, IconTrash } from '@tabler/icons-react'

import type { CatalogMaterial, MaterialComponent } from '../../api/types'
import { Equation } from '../../components/Equation'
import { useSessionStore } from '../../state/sessionStore'
import { FiberDirection } from './FiberDirection'

type ReferenceAxis = 'x' | 'circumferential'

/**
 * pyMechT's MatModel names material parameters <base>_<component index>, counting from 0,
 * so the names follow the component's position and change when it moves.
 */
function parameterNames(material: CatalogMaterial, index: number): string[] {
  return material.params.map((base) => `${base}_${index}`)
}

interface ComponentCardProps {
  component: MaterialComponent
  index: number
  count: number
  materials: CatalogMaterial[]
  referenceAxis: ReferenceAxis
}

function ComponentCard({ component, index, count, materials, referenceAxis }: ComponentCardProps) {
  const removeComponent = useSessionStore((state) => state.removeComponent)
  const moveComponent = useSessionStore((state) => state.moveComponent)
  const setComponentType = useSessionStore((state) => state.setComponentType)
  const setFiber = useSessionStore((state) => state.setFiber)

  const material = materials.find((item) => item.type === component.type)
  const position = index + 1

  return (
    <Card withBorder radius="md" padding="md">
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Text fw={500}>
            Component {position}: {material?.name ?? component.type}
          </Text>

          <Group gap={4} wrap="nowrap">
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Move component ${position} up`}
              disabled={index === 0}
              onClick={() => moveComponent(index, index - 1)}
            >
              <IconArrowUp size={16} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="gray"
              aria-label={`Move component ${position} down`}
              disabled={index === count - 1}
              onClick={() => moveComponent(index, index + 1)}
            >
              <IconArrowDown size={16} />
            </ActionIcon>
            <ActionIcon
              variant="subtle"
              color="red"
              aria-label={`Remove component ${position}`}
              onClick={() => removeComponent(component.id)}
            >
              <IconTrash size={16} />
            </ActionIcon>
          </Group>
        </Group>

        {materials.length > 0 && (
          <Select
            label="Model"
            aria-label={`Component ${position} model`}
            data={materials.map((item) => ({ value: item.type, label: item.name }))}
            value={component.type}
            allowDeselect={false}
            onChange={(type) => {
              // Changing the model clears its fiber settings, so only do it for a real change.
              if (type && type !== component.type) setComponentType(component.id, type)
            }}
          />
        )}

        {material && <Equation latex={material.equation} />}

        {material && (
          <Stack gap={4}>
            <Text size="sm" fw={500}>
              Parameters
            </Text>
            <Group gap={6} role="list" aria-label={`Component ${position} parameters`}>
              {parameterNames(material, index).map((name) => (
                <Code key={name} role="listitem">
                  {name}
                </Code>
              ))}
            </Group>
          </Stack>
        )}

        {material?.fiberBased && (
          <FiberDirection
            fiber={component.fiber ?? null}
            referenceAxis={referenceAxis}
            onChange={(fiber) => setFiber(component.id, fiber)}
          />
        )}
      </Stack>
    </Card>
  )
}

function AddComponentMenu({ materials }: { materials: CatalogMaterial[] }) {
  const addComponent = useSessionStore((state) => state.addComponent)

  return (
    <Menu position="bottom-start" width={300}>
      <Menu.Target>
        <Button
          variant="light"
          leftSection={<IconPlus size={16} />}
          disabled={materials.length === 0}
          w="fit-content"
        >
          Add component
        </Button>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>Material models</Menu.Label>
        {materials.map((item) => (
          <Menu.Item key={item.type} onClick={() => addComponent(item.type)}>
            {item.name}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  )
}

interface ComponentListProps {
  /** The catalog's material models. Empty while the catalog is loading or failed to load. */
  materials: CatalogMaterial[]
  referenceAxis: ReferenceAxis
}

/** The material's components, which can be added, removed, reordered and changed. */
export function ComponentList({ materials, referenceAxis }: ComponentListProps) {
  const components = useSessionStore((state) => state.material.components)

  return (
    <Stack gap="md">
      {components.length === 0 ? (
        <Text c="dimmed">No material components selected. Choose a preset above.</Text>
      ) : (
        <>
          <Text size="sm" c="dimmed">
            Parameter names end in the component&apos;s position, counting from 0, so they change
            when components are reordered.
          </Text>

          {components.map((component, index) => (
            <ComponentCard
              key={component.id}
              component={component}
              index={index}
              count={components.length}
              materials={materials}
              referenceAxis={referenceAxis}
            />
          ))}
        </>
      )}

      <AddComponentMenu materials={materials} />
    </Stack>
  )
}
