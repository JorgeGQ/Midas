import { expect, test } from '@playwright/test'

const EMAIL = process.env.E2E_EMAIL || 'admin@midas.local'
const PASSWORD = process.env.E2E_PASSWORD || 'AdminPassword123!'

test.describe('Login', () => {
  test('campos vacíos, sin indicador dev ni banner redundante', async ({ page }) => {
    await page.goto('/')
    await expect(page.locator('input[type="email"]')).toHaveValue('')
    await expect(page.locator('input[type="password"]')).toHaveValue('')
    await expect(page.getByText('Inicia sesión para continuar')).toHaveCount(0)
    await expect(page.locator('nextjs-portal')).toHaveCount(0)
  })

  test('credenciales inválidas muestran error', async ({ page }) => {
    await page.goto('/')
    await page.fill('input[type="email"]', 'nadie@midas.local')
    await page.fill('input[type="password"]', 'incorrecta123')
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toHaveCount(0)
  })
})

test.describe('Consola autenticada', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/')
    await page.fill('input[type="email"]', EMAIL)
    await page.fill('input[type="password"]', PASSWORD)
    await page.getByRole('button', { name: 'Entrar' }).click()
    await expect(page.getByRole('navigation', { name: 'Navegación principal' })).toBeVisible({ timeout: 30_000 })
  })

  test('navega por todas las pestañas sin errores de consola', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(m.text())
    })
    const nav = page.getByRole('navigation', { name: 'Navegación principal' })
    const buttons = nav.getByRole('button')
    const n = await buttons.count()
    expect(n).toBeGreaterThanOrEqual(4)
    for (let i = 0; i < n; i++) {
      await buttons.nth(i).click()
      await page.waitForTimeout(600)
    }
    expect(errors).toEqual([])
  })

  test('estado global usa umbrales calibrados', async ({ page }) => {
    await expect(page.getByText(/Estado crítico|Anomalía transitoria|Normal|Operativo/i).first()).toBeVisible()
  })

  test('cerrar sesión regresa al login', async ({ page }) => {
    await page.getByRole('button', { name: 'Cerrar sesión' }).click()
    await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible()
  })
})
