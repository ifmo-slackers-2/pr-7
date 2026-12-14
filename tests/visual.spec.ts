import { expect } from '@playwright/test'
import { openShop, test } from './shop'

for (const { id, route, heading, snapshot } of [
  { id: '22', route: 'login', heading: 'Login', snapshot: 'login.png' },
  { id: '23', route: 'register', heading: 'User Registration', snapshot: 'register.png' },
  { id: '24', route: 'forgot-password', heading: 'Forgot Password', snapshot: 'forgot-password.png' }
]) {
  test(`ACC-${id} · Внешний вид формы ${heading}`, { tag: '@visual' }, async ({ page }) => {
    await openShop(page, `/#/${route}`)
    const form = page.locator('main mat-card')
    await expect(form.getByRole('heading', { name: heading, exact: true })).toBeVisible()
    await expect(form).toHaveScreenshot(snapshot, { animations: 'disabled', timeout: 10000 })
  })
}
