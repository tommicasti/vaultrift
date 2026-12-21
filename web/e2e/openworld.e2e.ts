import { expect, test } from '@playwright/test'

interface Zone {
  zoneX: number
  zoneY: number
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Element.prototype.requestPointerLock = () => Promise.resolve()
    localStorage.setItem('vaultrift.liveView', '3d')
    localStorage.setItem('vaultrift.lowPowerDismissed', '1')
  })
  const request = page.request
  const name = `E2e${Date.now() % 1_000_000}`
  await request.post('/api/account/register', { data: { userName: name, password: 'segreto123' } })
  await request.post('/api/vault/heroes', { data: { classId: 'knight', name: 'Casti' } })
  await request.post('/api/vault/overworlds', { data: { seed: '42' } })
})

test('a hero enters the open world and the world map opens', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))

  await page.goto('/')
  await page.locator('.home-overworld').first().click()
  await page.locator('.home-world-row button.primary').first().click()

  await expect(page.locator('.live-overworld')).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('canvas').first()).toBeVisible()

  await page.keyboard.press('KeyM')
  await expect(page.locator('.overworld-world')).toBeVisible()
  await page.keyboard.press('KeyM')

  await page.keyboard.down('KeyW')
  await page.waitForTimeout(600)
  await page.keyboard.up('KeyW')

  expect(errors).toEqual([])
})

test('walking out of the start zone crosses into the next one and stays there', async ({ page }) => {
  const errors: string[] = []
  const zones: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('websocket', socket =>
    socket.on('framereceived', ({ payload }) => {
      for (const record of String(payload).split('\u001e')) {
        if (!record.trim()) continue
        let message: { type?: number; target?: string; result?: { overworld?: Zone }; arguments?: { newFloor?: { overworld?: Zone } }[] }
        try {
          message = JSON.parse(record)
        } catch {
          continue
        }
        const overworld = message.type === 3 ? message.result?.overworld : message.target === 'Snapshot' ? message.arguments?.[0]?.newFloor?.overworld : undefined
        if (!overworld) continue
        const zone = `${overworld.zoneX},${overworld.zoneY}`
        if (zones.at(-1) !== zone) zones.push(zone)
      }
    }),
  )

  await page.goto('/')
  await page.locator('.home-overworld').first().click()
  await page.locator('.home-world-row button.primary').first().click()
  await expect(page.locator('.live-overworld')).toBeVisible({ timeout: 30_000 })
  await expect.poll(() => zones.length, { timeout: 30_000 }).toBe(1)

  await expect
    .poll(
      async () => {
        await page.keyboard.down('KeyS')
        return zones.length
      },
      { timeout: 40_000, intervals: [1_000] },
    )
    .toBeGreaterThan(1)
  await page.waitForTimeout(2_500)
  await page.keyboard.up('KeyS')

  const [fromX, fromY] = zones[0].split(',').map(Number)
  const [toX, toY] = zones[1].split(',').map(Number)
  expect(Math.abs(toX - fromX) + Math.abs(toY - fromY)).toBe(1)
  expect(zones).toHaveLength(2)
  await expect(page.locator('.live-overworld')).toBeVisible()
  expect(errors).toEqual([])
})

test('the build palette opens and closes', async ({ page }) => {
  await page.goto('/')
  await page.locator('.home-overworld').first().click()
  await page.locator('.home-world-row button.primary').first().click()
  await expect(page.locator('.live-overworld')).toBeVisible({ timeout: 30_000 })

  await expect(page.locator('.overworld-goals')).toBeVisible({ timeout: 30_000 })
  await expect(async () => {
    if (!(await page.locator('.build-palette').isVisible())) await page.keyboard.press('KeyC')
    await expect(page.locator('.build-palette')).toBeVisible({ timeout: 1_000 })
  }).toPass({ timeout: 10_000 })
  await page.keyboard.press('Escape')
  await expect(page.locator('.build-palette')).toBeHidden()
})

test('a new hero is shaped, named and keeps the look', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: '+ New hero' }).click()
  await expect(page.locator('.look-editor')).toBeVisible()
  await page.getByRole('button', { name: 'Next Hair' }).click()
  await page.getByRole('radio', { name: 'Blond' }).click()
  await page.getByRole('button', { name: /Next: name and class/ }).click()
  await page.locator('.hero-name-field input').fill('Lumen')
  await page.getByRole('button', { name: 'Choose Mage' }).click()

  await expect(page.locator('.home-hero')).toContainText('Lumen')
  const vault = await (await page.request.get('/api/vault')).json()
  const hero = vault.heroes.find((candidate: { name: string }) => candidate.name === 'Lumen')
  expect(hero.look.split('.')[2]).toBe('4')
})

test('the survival goals and the hunger meter are on screen', async ({ page }) => {
  await page.goto('/')
  await page.locator('.home-overworld').first().click()
  await page.locator('.home-world-row button.primary').first().click()
  await expect(page.locator('.live-overworld')).toBeVisible({ timeout: 30_000 })

  await expect(page.locator('.overworld-hunger')).toBeVisible()
  await expect(page.locator('.overworld-goals')).toContainText('Gather wood')
})
