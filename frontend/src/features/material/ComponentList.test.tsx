import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { catalog } from '../../mocks/data'
import { useSessionStore } from '../../state/sessionStore'
import { renderWithProviders } from '../../test/render'
import { ComponentList } from './ComponentList'

const session = () => useSessionStore.getState()
const types = () => session().material.components.map((c) => c.type)
const ids = () => session().material.components.map((c) => c.id)

function renderList() {
  const user = userEvent.setup()
  renderWithProviders(<ComponentList materials={catalog.materials} referenceAxis="x" />)
  return user
}

/** The parameter names shown on a component, by its 1-based position in the list. */
const parameterNames = (position: number) =>
  within(screen.getByRole('list', { name: `Component ${position} parameters` }))
    .getAllByRole('listitem')
    .map((item) => item.textContent)

async function addComponent(user: ReturnType<typeof userEvent.setup>, name: string) {
  await user.click(screen.getByRole('button', { name: 'Add component' }))
  await user.click(await screen.findByRole('menuitem', { name }))
}

describe('ComponentList', () => {
  beforeEach(() => session().reset())

  describe('adding', () => {
    it('offers every catalog model by its full name', async () => {
      const user = renderList()
      await user.click(screen.getByRole('button', { name: 'Add component' }))

      const items = await screen.findAllByRole('menuitem')
      expect(items.map((item) => item.textContent)).toEqual(catalog.materials.map((m) => m.name))
    })

    it('adds the chosen model to the end of the list', async () => {
      session().setComponents(['goh'])
      const user = renderList()
      await addComponent(user, 'Neo-Hookean')

      expect(types()).toEqual(['goh', 'nh'])
      expect(screen.getByText('Component 2: Neo-Hookean')).toBeInTheDocument()
    })

    it('allows the same model more than once, each with its own parameter names', async () => {
      const user = renderList()
      await addComponent(user, 'Neo-Hookean')
      await addComponent(user, 'Neo-Hookean')

      expect(types()).toEqual(['nh', 'nh'])
      expect(new Set(ids()).size).toBe(2)
      expect(parameterNames(1)).toEqual(['mu_0'])
      expect(parameterNames(2)).toEqual(['mu_1'])
    })
  })

  describe('parameter names', () => {
    it('suffixes each parameter with its component index, counting from 0', () => {
      session().setComponents(['goh', 'nh'])
      renderList()

      expect(parameterNames(1)).toEqual(['k1_0', 'k2_0', 'k3_0'])
      expect(parameterNames(2)).toEqual(['mu_1'])
    })
  })

  describe('removing', () => {
    it('removes a component and renumbers the ones after it', async () => {
      session().setComponents(['goh', 'nh'])
      const user = renderList()
      await user.click(screen.getByRole('button', { name: 'Remove component 1' }))

      expect(types()).toEqual(['nh'])
      expect(screen.getByText('Component 1: Neo-Hookean')).toBeInTheDocument()
      expect(parameterNames(1)).toEqual(['mu_0'])
    })

    it('shows the empty state once the last component is removed', async () => {
      session().setComponents(['nh'])
      const user = renderList()
      await user.click(screen.getByRole('button', { name: 'Remove component 1' }))

      expect(types()).toEqual([])
      expect(
        screen.getByText('No material components selected. Choose a preset above.'),
      ).toBeInTheDocument()
    })
  })

  describe('reordering', () => {
    it('moves components and updates their parameter suffixes', async () => {
      session().setComponents(['goh', 'nh'])
      const [goh, nh] = ids()
      const user = renderList()

      await user.click(screen.getByRole('button', { name: 'Move component 2 up' }))
      expect(ids()).toEqual([nh, goh])
      expect(screen.getByText('Component 1: Neo-Hookean')).toBeInTheDocument()
      expect(parameterNames(1)).toEqual(['mu_0'])
      expect(parameterNames(2)).toEqual(['k1_1', 'k2_1', 'k3_1'])

      await user.click(screen.getByRole('button', { name: 'Move component 1 down' }))
      expect(ids()).toEqual([goh, nh])
      expect(parameterNames(1)).toEqual(['k1_0', 'k2_0', 'k3_0'])
    })

    it('cannot move the first component up or the last one down', () => {
      session().setComponents(['goh', 'nh'])
      renderList()

      expect(screen.getByRole('button', { name: 'Move component 1 up' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Move component 1 down' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Move component 2 up' })).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Move component 2 down' })).toBeDisabled()
    })

    it('keeps fiber settings with the component that moves', async () => {
      session().setComponents(['nh', 'goh'])
      const goh = ids()[1]
      session().setFiber(goh, { mode: 'single', angleDeg: 30 })
      const user = renderList()

      await user.click(screen.getByRole('button', { name: 'Move component 2 up' }))
      expect(session().material.components[0]).toMatchObject({
        id: goh,
        fiber: { mode: 'single', angleDeg: 30 },
      })
      expect(screen.getByLabelText('Angle from x axis (degrees)')).toHaveValue('30')
    })
  })

  describe('changing the model', () => {
    it('shows the current model by its full name', () => {
      session().setComponents(['hgo'])
      renderList()

      expect(screen.getByRole('combobox', { name: 'Component 1 model' })).toHaveValue(
        'Holzapfel–Gasser–Ogden',
      )
    })

    it('changes the model from the catalog dropdown and clears its fiber settings', async () => {
      session().setComponents(['goh'])
      const [id] = ids()
      session().setFiber(id, { mode: 'symmetric', angleDeg: 30 })
      const user = renderList()

      await user.click(screen.getByRole('combobox', { name: 'Component 1 model' }))
      await user.click(await screen.findByRole('option', { name: 'Neo-Hookean' }))

      expect(session().material.components).toEqual([{ id, type: 'nh', fiber: null }])
      expect(parameterNames(1)).toEqual(['mu_0'])
      expect(screen.queryByText('Fiber direction')).not.toBeInTheDocument()
    })
  })
})
